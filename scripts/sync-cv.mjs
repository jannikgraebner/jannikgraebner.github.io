// copies the CV repository's facts into the site: publications.bib becomes src/data/publications.json,
// and the built CV becomes public/files/CV.pdf. run it after a change in the CV repository, check the
// site with `npm run dev`, and commit both files. the CV repository is not on GitHub, hence CI builds
// from the committed copies and never runs this script
//
//   CV_REPO     path of the CV repository, default ../Bewerbung/CV_overleaf beside this repository
//   CV_VARIANT  which built CV to publish, default cv-academic (also: main, cv-industry, cv-brief)
import { copyFile, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPublications } from './bib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cvRepo = path.resolve(root, process.env.CV_REPO ?? '../Bewerbung/CV_overleaf');
const variant = process.env.CV_VARIANT ?? 'cv-academic';

const bibPath = path.join(cvRepo, 'publications.bib');
const publications = readPublications(await readFile(bibPath, 'utf8'));
const jsonPath = path.join(root, 'src/data/publications.json');
const json = `${JSON.stringify(publications, null, 2)}\n`;
const previous = await readFile(jsonPath, 'utf8').catch(() => '');
if (json !== previous) await writeFile(jsonPath, json);
const count = (kind) => publications.filter((pub) => pub.kind === kind).length;
console.log(
  `sync-cv: ${publications.length} entries (${count('journal')} journal, ${count('review')} submitted, ${count('conference')} conference), ` +
    `publications.json ${json === previous ? 'unchanged' : 'updated'}`,
);

// check.sh in the CV repository writes build/<wrapper>/<wrapper>.pdf
const pdf = path.join(cvRepo, 'build', variant, `${variant}.pdf`);
try {
  const { mtime } = await stat(pdf);
  await copyFile(pdf, path.join(root, 'public/files/CV.pdf'));
  console.log(`sync-cv: copied ${path.relative(cvRepo, pdf)} (built ${mtime.toLocaleString('en-GB')}) to public/files/CV.pdf`);
} catch {
  console.warn(`sync-cv: ${pdf} not found, run "bash scripts/check.sh" in the CV repository first; CV.pdf left as it is`);
  process.exitCode = 1;
}
