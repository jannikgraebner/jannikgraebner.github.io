// colors as #rrggbb: their contrast (WCAG 2), and a color made to read on a background. a color of the site may be
// too close to the page for the thin lines of a scene (the teal of the manifolds on the dark page): `readable` moves
// its lightness away from the background's, in OKLab, so that its hue stays

type Triple = [number, number, number];

const channels = (hex: string): Triple => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) throw new Error(`colors: ${hex} is not #rrggbb`);
  return [parseInt(match[1], 16) / 255, parseInt(match[2], 16) / 255, parseInt(match[3], 16) / 255];
};
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const encoded = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// from 1 (the same lightness) to 21 (black on white)
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function oklab(hex: string): Triple {
  const [r, g, b] = channels(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// the color of the sRGB gamut nearest to the OKLab color, by giving up colorfulness
function fromOklab(L: number, a: number, b: number): string {
  for (let chroma = 1; ; chroma *= 0.95) {
    const l = (L + 0.3963377774 * a * chroma + 0.2158037573 * b * chroma) ** 3;
    const m = (L - 0.1055613458 * a * chroma - 0.0638541728 * b * chroma) ** 3;
    const s = (L - 0.0894841775 * a * chroma - 1.291485548 * b * chroma) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (rgb.every((c) => c >= -0.001 && c <= 1.001) || chroma < 0.01) {
      return `#${rgb
        .map((c) =>
          Math.round(255 * Math.min(1, Math.max(0, encoded(Math.min(1, Math.max(0, c))))))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`;
    }
  }
}

// the color itself if its contrast to the background is at least `min`; else the color of its hue that is as much
// lighter (on a dark background) or darker (on a light one) as it takes
export function readable(color: string, background: string, min: number): string {
  if (contrast(color, background) >= min) return color.toLowerCase();
  const [L, a, b] = oklab(color);
  const step = luminance(background) < 0.18 ? 0.01 : -0.01;
  for (let lightness = L + step; lightness >= 0 && lightness <= 1; lightness += step) {
    const moved = fromOklab(lightness, a, b);
    if (contrast(moved, background) >= min) return moved;
  }
  return color.toLowerCase();
}
