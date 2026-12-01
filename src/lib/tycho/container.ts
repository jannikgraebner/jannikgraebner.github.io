// the data container of a TyCHO scene (public/research/<id>.tyd; spec/tycho-data.md of TyCHO, version 1): 12 bytes
// of preamble (the magic "TYCD", then the version and the length of the header as little-endian uint32), the header
// as JSON, zeros up to a multiple of 8 bytes, and the payload. the header's `views` name the arrays of the payload;
// a raw view gives its offset in the payload (a multiple of 8) and its length in bytes

const MAGIC = [0x54, 0x59, 0x43, 0x44];
const PREAMBLE = 12;
const align = (n: number) => n + ((8 - (n % 8)) % 8);

interface View {
  dtype: string;
  shape: number[];
  encoding: string;
  offset?: number;
  length?: number;
}

interface Header {
  views: Record<string, View>;
  [key: string]: unknown;
}

export interface Parsed {
  version: number;
  header: Header;
  // the payload, a view onto the container's bytes
  payload: Uint8Array;
}

export function parse(container: Uint8Array): Parsed {
  if (container.length < PREAMBLE || MAGIC.some((byte, i) => container[i] !== byte)) {
    throw new Error('container: the bytes do not start with the magic "TYCD"');
  }
  const preamble = new DataView(container.buffer, container.byteOffset, PREAMBLE);
  const version = preamble.getUint32(4, true);
  const length = preamble.getUint32(8, true);
  if (PREAMBLE + length > container.length) throw new Error('container: the header runs past the end of the bytes');
  const header = JSON.parse(new TextDecoder().decode(container.subarray(PREAMBLE, PREAMBLE + length))) as Header;
  return { version, header, payload: container.subarray(Math.min(container.length, align(PREAMBLE + length))) };
}

// the bytes of a raw view of uint8, e.g. the file of a body's picture
export function bytesOf(container: Uint8Array, name: string): Uint8Array {
  const { header, payload } = parse(container);
  const view = rawBytes(header, name);
  return payload.subarray(view.offset, view.offset + view.length);
}

// a copy of the container in which the listed views hold these bytes, as raw views of uint8: a view it has (which
// must be one of raw bytes) holds them in place of its own, another is new. the bytes are added at the end of the
// payload, and the ones they replace stay where they were, unused
export function withBytes(container: Uint8Array, views: Record<string, Uint8Array>): Uint8Array {
  const { version, header, payload } = parse(container);
  const next: Header = { ...header, views: { ...header.views } };
  const added: { offset: number; bytes: Uint8Array }[] = [];
  let end = payload.length;
  for (const [name, bytes] of Object.entries(views)) {
    if (header.views[name]) rawBytes(header, name);
    const offset = align(end);
    next.views[name] = { dtype: 'uint8', shape: [bytes.length], encoding: 'raw', offset, length: bytes.length };
    added.push({ offset, bytes });
    end = offset + bytes.length;
  }

  const json = new TextEncoder().encode(JSON.stringify(next));
  const start = align(PREAMBLE + json.length);
  const out = new Uint8Array(start + end);
  out.set(MAGIC);
  const preamble = new DataView(out.buffer, 0, PREAMBLE);
  preamble.setUint32(4, version, true);
  preamble.setUint32(8, json.length, true);
  out.set(json, PREAMBLE);
  out.set(payload, start);
  for (const { offset, bytes } of added) out.set(bytes, start + offset);
  return out;
}

function rawBytes(header: Header, name: string): View & { offset: number; length: number } {
  const view = header.views[name];
  if (!view) throw new Error(`container: no view ${name}`);
  if (view.dtype !== 'uint8' || view.encoding !== 'raw' || view.offset === undefined || view.length === undefined) {
    throw new Error(`container: the view ${name} is not raw bytes`);
  }
  return view as View & { offset: number; length: number };
}
