// the pictures of the Earth and the Moon in a scene. the viewer draws a body's picture on a square of the layer's size
// and takes, for each pixel of the screen, the nearest pixel of the picture, without smoothing: a picture of another
// size than the square comes out coarse. hence the page swaps the pictures a scene was written with for ones of exactly
// the pixels its bodies are drawn at: those in public/images/ (scripts/images/bodies.mjs writes them for the ratios of
// RATIOS, scaled down from NASA's pictures), or, at another ratio, the largest of them scaled down by the browser
import { picture } from '../backdrop.ts';
import { withBytes } from './container.ts';
import { imageOf, type Scene } from './scenes.ts';

// the viewer draws at the screen's pixels per CSS px, up to 2
export const RATIOS = [1, 2] as const;
const LARGEST = RATIOS[RATIOS.length - 1];

export const drawRatio = () => Math.min(window.devicePixelRatio || 1, LARGEST);

// the file of the picture of a body that is drawn `size` CSS px across at `ratio` pixels per CSS px
export async function bodyPicture(name: string, size: number, ratio: number): Promise<Uint8Array> {
  const exact = RATIOS.find((r) => Math.abs(r - ratio) < 0.01);
  const response = await fetch(picture(name, size * (exact ?? LARGEST)));
  if (!response.ok) throw new Error(`${response.status} ${response.url}`);
  if (exact) return new Uint8Array(await response.arrayBuffer());

  const px = Math.max(1, Math.round(size * ratio));
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d canvas for the picture of a body');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, px, px);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('the picture of a body could not be stored');
  return new Uint8Array(await blob.arrayBuffer());
}

// the scene's data in which the pictures of the bodies of `sizes` (their diameters in CSS px) are the ones for the
// ratio: in place of the picture the scene was written with, or, for a body the scene does not have, as imageOf's view
export async function withBodyPictures(
  data: Uint8Array,
  scene: Scene,
  sizes: Record<string, number>,
  ratio = drawRatio(),
): Promise<Uint8Array> {
  const views: Record<string, Uint8Array> = {};
  await Promise.all(
    Object.entries(sizes).map(async ([name, size]) => {
      const view = scene.bodies?.[name]?.image ?? imageOf(name);
      views[view] = await bodyPicture(name, size, ratio);
    }),
  );
  return Object.keys(views).length > 0 ? withBytes(data, views) : data;
}
