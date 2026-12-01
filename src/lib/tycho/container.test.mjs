import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bytesOf, parse, withBytes } from './container.ts';

const data = (id) => new Uint8Array(readFileSync(new URL(`../../../public/research/${id}.tyd`, import.meta.url)));

test('a container is read as its header and its payload', () => {
  const { version, header, payload } = parse(data('reverse-diffusion'));
  assert.equal(version, 1);
  assert.equal(header.format, 'tycho-data');
  const view = header.views['bodies/earth/image'];
  assert.equal(view.encoding, 'raw');
  assert.ok(view.offset + view.length <= payload.length);
  // the picture the scene was written with is a PNG file
  assert.deepEqual([...bytesOf(data('reverse-diffusion'), 'bodies/earth/image').subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('replaced bytes are read back, and every other view stays where it was', () => {
  const source = data('reverse-diffusion');
  const before = source.slice();
  const earth = Uint8Array.from({ length: 1001 }, (_, i) => i % 251);
  const moon = Uint8Array.from({ length: 13 }, (_, i) => 255 - i);
  const made = withBytes(source, { 'bodies/earth/image': earth, 'bodies/moon/image': moon });
  assert.deepEqual(source, before, 'the source was changed');

  assert.deepEqual(bytesOf(made, 'bodies/earth/image'), earth);
  assert.deepEqual(bytesOf(made, 'bodies/moon/image'), moon);
  const old = parse(source);
  const next = parse(made);
  assert.equal(next.version, old.version);
  assert.deepEqual(next.payload.subarray(0, old.payload.length), old.payload);
  for (const [name, view] of Object.entries(old.header.views)) {
    if (name.startsWith('bodies/')) continue;
    assert.deepEqual(next.header.views[name], view, name);
  }
  // the viewer wants a raw view to start at a multiple of 8 bytes and to lie within the payload
  for (const name of ['bodies/earth/image', 'bodies/moon/image']) {
    const view = next.header.views[name];
    assert.equal(view.offset % 8, 0);
    assert.deepEqual(view.shape, [view.length]);
    assert.ok(view.offset >= old.payload.length && view.offset + view.length <= next.payload.length);
  }
  // and the payload itself to start at a multiple of 8 bytes
  assert.equal((made.length - next.payload.length) % 8, 0);
});

test('a view the container lacks is added, and only a view of raw bytes is replaced', () => {
  // the homotopy's scene has no bodies: the page gives it the pictures of its two moons
  const source = data('homotopy');
  const europa = Uint8Array.from({ length: 77 }, (_, i) => i);
  const made = withBytes(source, { 'bodies/europa/image': europa });
  assert.deepEqual(bytesOf(made, 'bodies/europa/image'), europa);
  assert.equal(parse(made).header.views['bodies/europa/image'].offset % 8, 0);
  assert.deepEqual(parse(made).payload.subarray(0, parse(source).payload.length), parse(source).payload);
  assert.throws(() => bytesOf(source, 'bodies/europa/image'), /no view/);
  assert.throws(() => withBytes(data('reverse-diffusion'), { 'gto/positions': new Uint8Array(1) }), /not raw bytes/);
  assert.throws(() => parse(new Uint8Array(16)), /TYCD/);
});
