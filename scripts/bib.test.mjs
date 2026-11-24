import test from 'node:test';
import assert from 'node:assert/strict';
import { formatName, latexToText, parseBib, readPublications } from './bib.mjs';

const sample = `
% a comment with an @article{fake, in it
@article{a2025,
  author    = {Graebner, Jannik and Beeson, Ryne},
  author+an = {1=me},
  title     = {Using {Markov} Chain {Monte} {Carlo}},
  journal   = {The Journal of the Astronautical Sciences},
  volume    = {72},
  eid       = {62},
  year      = {2025},
  doi       = {10.1007/s40295-025-00535-1},
  keywords  = {journal, selected},
}

@unpublished{r2026,
  author    = {Palomo, M. and Jo, S. G. and Graebner, Jannik},
  author+an = {3=me},
  title     = {Assessment of {Earth-Moon} Transfers},
  note      = {Submitted to Aerospace Science and Technology},
  year      = {2026},
  keywords  = {review},
}

@inproceedings{c2027,
  author    = {Graebner, Jannik and Beeson, Ryne},
  author+an = {1=me},
  title     = {Neural Costate Guidance},
  booktitle = {AAS/AIAA Space Flight Mechanics Meeting},
  venue     = {Kaua'i, HI},
  year      = {2027},
  month     = {1},
  note      = {Paper AAS~27-656},
  pubstate  = {accepted},
  eprint    = {2501.07005},
  eprinttype = {arxiv},
  addendum  = {\\textbf{John V. Breakwell Best Student Paper Award}},
  keywords  = {conference},
}
`;

test('parseBib reads every entry and skips comments', () => {
  const entries = parseBib(sample);
  assert.deepEqual(
    entries.map((e) => e.key),
    ['a2025', 'r2026', 'c2027'],
  );
  assert.equal(entries[0].fields['author+an'], '1=me');
  assert.equal(entries[2].fields.addendum, '\\textbf{John V. Breakwell Best Student Paper Award}');
});

test('latexToText drops protective braces and reads the macros of the file', () => {
  assert.equal(latexToText('Using {Markov} Chain {Monte} {Carlo}'), 'Using Markov Chain Monte Carlo');
  assert.equal(latexToText('Paper AAS~27-656'), 'Paper AAS 27-656');
  assert.equal(latexToText('Baden-W\\"urttemberg 2021--2024'), 'Baden-Württemberg 2021–2024');
  assert.equal(latexToText('\\textbf{Best Paper}'), 'Best Paper');
});

test('formatName puts the first name first', () => {
  assert.equal(formatName('Graebner, Jannik'), 'Jannik Graebner');
  assert.equal(formatName('Jo, S. G.'), 'S. G. Jo');
});

test('readPublications groups by kind, marks Jannik, and builds the links', () => {
  const [journal, review, conference] = readPublications(sample);
  assert.equal(journal.kind, 'journal');
  assert.equal(journal.selected, true);
  assert.equal(journal.venue, 'The Journal of the Astronautical Sciences, vol. 72, art. 62');
  assert.deepEqual(journal.links, [{ label: 'DOI', url: 'https://doi.org/10.1007/s40295-025-00535-1' }]);
  assert.deepEqual(
    review.authors.map((a) => [a.name, a.me]),
    [
      ['M. Palomo', false],
      ['S. G. Jo', false],
      ['Jannik Graebner', true],
    ],
  );
  assert.equal(review.venue, 'Submitted to Aerospace Science and Technology');
  assert.equal(review.status, 'submitted');
  assert.equal(conference.venue, "AAS/AIAA Space Flight Mechanics Meeting, Kaua'i, HI");
  assert.equal(conference.status, 'accepted');
  assert.equal(conference.award, 'John V. Breakwell Best Student Paper Award');
  assert.equal(conference.date, '2027-01-01');
  assert.deepEqual(conference.links, [{ label: 'arXiv', url: 'https://arxiv.org/abs/2501.07005' }]);
});
