// reads a data pack of public/research/, written by scripts/research/export.py: the magic "JGV1", the length of a
// JSON header (uint32, little-endian), the header, and int16 arrays, each stored as round(value * scale)

export type Points = Float32Array;

export interface Pack {
  meta: Record<string, any>;
  // the values of an array, flattened, and its shape
  get(name: string): Float32Array;
  shape(name: string): number[];
}

export async function loadPack(url: string): Promise<Pack> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== 'JGV1') throw new Error(`${url}: not a data pack`);
  const length = new DataView(buffer).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length)));
  const base = 8 + length;
  const cache = new Map<string, Float32Array>();
  const info = (name: string) => {
    const entry = header.arrays[name];
    if (!entry) throw new Error(`${url}: no array ${name}`);
    return entry as { shape: number[]; scale: number; offset: number };
  };
  return {
    meta: header.meta,
    shape: (name) => info(name).shape,
    get(name) {
      const hit = cache.get(name);
      if (hit) return hit;
      const { shape, scale, offset } = info(name);
      const count = shape.reduce((a, b) => a * b, 1);
      const raw = new Int16Array(buffer, base + offset, count);
      const values = new Float32Array(count);
      for (let i = 0; i < count; i += 1) values[i] = raw[i] / scale;
      cache.set(name, values);
      return values;
    },
  };
}
