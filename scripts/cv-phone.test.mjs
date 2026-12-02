import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { phonesIn, textOf } from './cv-phone.mjs';

// the numbers here are made up (555-01xx is set aside for examples)
test('a phone number is found in the ways a CV writes one', () => {
  assert.deepEqual(phonesIn('a@b.edu | +1 555 010 0199 | ORCID 0009-0003-2497-124X'), ['+1 555 010 0199']);
  assert.deepEqual(phonesIn('Tel. +49 (0)711 555 0100, Stuttgart'), ['+49 (0)711 555 0100']);
  assert.deepEqual(phonesIn('call (555) 010-0199'), ['(555) 010-0199']);
  assert.deepEqual(phonesIn('call 555-010-0199 or 555.010.0199'), ['555-010-0199', '555.010.0199']);
});

test('what a CV holds besides is not taken for a phone number', () => {
  for (const text of [
    'ORCID 0009-0003-2497-124X | Princeton, NJ',
    'doi:10.1007/s40295-025-00535-1, doi:10.2514/6.2026-1075, arXiv:2410.02976',
    'Sep 2024 - present, 2019-2022, vol. 72, art. 62, pp. 1075-1090',
    'Grade 1.0/1.0, ranked 1st of 84 students; C/C++, 3+ years',
    'AAS 25-656, Paper 27-656, 34 percent',
  ]) {
    assert.deepEqual(phonesIn(text), [], text);
  }
});

test('the CV the site publishes shows no phone number', (t) => {
  const text = textOf(fileURLToPath(new URL('../public/files/CV.pdf', import.meta.url)));
  if (text === null) return t.skip('pdftotext is not installed');
  assert.ok(text.includes('Jannik Graebner'));
  assert.deepEqual(phonesIn(text), []);
});
