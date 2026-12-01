// reads the arrays of a NumPy .npz file (a zip of .npy files, as np.savez and np.savez_compressed write it): enough of
// both formats for the caches of the research scenes, i.e. little-endian float, integer, and boolean arrays in C order
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';

const TYPES = {
  '<f8': (b) => new Float64Array(b.buffer, b.byteOffset, b.byteLength / 8),
  '<f4': (b) => new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4),
  '<i8': (b) => Float64Array.from(new BigInt64Array(b.buffer, b.byteOffset, b.byteLength / 8), Number),
  '<i4': (b) => new Int32Array(b.buffer, b.byteOffset, b.byteLength / 4),
  '|b1': (b) => Uint8Array.from(b),
};

// one .npy file as { shape, data }, data a flat typed array in row order
export function npy(bytes) {
  if (bytes[0] !== 0x93 || bytes.toString('latin1', 1, 6) !== 'NUMPY') throw new Error('npz: not a .npy file');
  const wide = bytes[6] >= 2;
  const length = wide ? bytes.readUInt32LE(8) : bytes.readUInt16LE(8);
  const start = (wide ? 12 : 10) + length;
  const header = bytes.toString('latin1', wide ? 12 : 10, start);
  const descr = /'descr':\s*'([^']+)'/.exec(header)?.[1];
  const shape = /'shape':\s*\(([^)]*)\)/.exec(header)?.[1];
  if (!descr || shape === undefined) throw new Error(`npz: cannot read the header ${header}`);
  if (/'fortran_order':\s*True/.test(header)) throw new Error('npz: an array in Fortran order');
  if (!TYPES[descr]) throw new Error(`npz: arrays of type ${descr} are not read`);
  // a copy, so that the typed array starts at a multiple of its item size
  const body = Buffer.from(bytes.subarray(start));
  return { shape: shape.split(',').map((s) => s.trim()).filter(Boolean).map(Number), data: TYPES[descr](body) };
}

// every array of the file, by its name
export async function npz(file) {
  const zip = await readFile(file);
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error(`npz: ${file} is not a zip file`);
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const arrays = {};
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error(`npz: ${file} has a broken directory`);
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    if (packed === 0xffffffff || local === 0xffffffff) throw new Error(`npz: ${name} in ${file} needs zip64`);
    const data = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const stored = zip.subarray(data, data + packed);
    arrays[name.replace(/\.npy$/, '')] = npy(method === 0 ? stored : inflateRawSync(stored));
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return arrays;
}

// the rows of a two-dimensional array as arrays
export function rows({ shape, data }) {
  const [n, m] = shape;
  return Array.from({ length: n }, (_, i) => Array.from(data.subarray(i * m, (i + 1) * m)));
}
