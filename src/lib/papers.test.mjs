import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { papers } from '../data/papers.ts';
import { paperProblems, pdfLink, readPdfs } from './papers.ts';

const keys = ['a2025', 'b2026'];

test('a PDF is linked at a stable address, and says which version it is unless it is the published one', () => {
  assert.deepEqual(pdfLink('a2025', 'accepted'), { label: 'PDF', url: '/papers/a2025.pdf', note: 'accepted manuscript' });
  assert.equal(pdfLink('a2025', 'preprint').note, 'preprint');
  assert.equal(pdfLink('a2025', 'published').note, null);
});

test('the list, the files, and the publications agree', () => {
  assert.deepEqual(paperProblems({ a2025: 'accepted' }, keys, ['a2025.pdf', '.DS_Store']), []);
  assert.deepEqual(paperProblems({}, keys, []), []);
});

test('a file that is not on the list is a problem, since the site would serve it anyway', () => {
  assert.match(paperProblems({}, keys, ['a2025.pdf']).join(), /a2025\.pdf is not in src\/data\/papers\.ts/);
  assert.match(paperProblems({ a2025: 'accepted' }, keys, ['a2025.pdf', 'draft.docx']).join(), /draft\.docx/);
});

test('an entry needs its file, a paper of publications.bib, and a known version', () => {
  assert.match(paperProblems({ a2025: 'accepted' }, keys, []).join(), /a2025\.pdf is missing/);
  assert.match(paperProblems({ gone2024: 'preprint' }, keys, ['gone2024.pdf']).join(), /gone2024 is not a key/);
  assert.match(paperProblems({ a2025: 'final' }, keys, ['a2025.pdf']).join(), /"final"/);
});

test('readPdfs stops on a problem and reads a missing folder as an empty one', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'papers-'));
  writeFileSync(path.join(dir, 'a2025.pdf'), '%PDF-1.4\n');
  assert.equal(readPdfs({ a2025: 'preprint' }, keys, dir).get('a2025').url, '/papers/a2025.pdf');
  assert.throws(() => readPdfs({}, keys, dir), /^Error: papers: public\/papers\/a2025\.pdf/);
  assert.equal(readPdfs({}, keys, path.join(dir, 'nothing')).size, 0);
});

test('the papers of the site are in step with public/papers/ and publications.json', () => {
  const root = new URL('../../', import.meta.url);
  const publications = JSON.parse(readFileSync(new URL('src/data/publications.json', root), 'utf8'));
  const dir = fileURLToPath(new URL('public/papers', root));
  assert.doesNotThrow(() => readPdfs(papers, publications.map((pub) => pub.key), dir));
});
