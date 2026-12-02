// copies the CV repository's facts into the site: publications.bib becomes src/data/publications.json,
// and the built CV becomes public/files/CV.pdf. run it after a change in the CV repository, check the
// site with `npm run dev`, and commit both files. the CV repository is not on GitHub, hence CI builds
// from the committed copies and never runs this script
//
//   CV_REPO     path of the CV repository, default ../Bewerbung/CV_overleaf beside this repository
//   CV_VARIANT  which built CV to publish, default cv-web: the academic CV without the phone number
//
// a CV that shows a phone number is not published: the site is public, and the wrapper cv-web.tex of the CV
// repository leaves the number out for that reason. to publish another variant, give it such a wrapper
// (\cvset{phone}{} after \input{preamble})
import { copyFile, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPublications } from './bib.mjs';
import { phonesIn, textOf } from './cv-phone.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cvRepo = path.resolve(root, process.env.CV_REPO ?? '../Bewerbung/CV_overleaf');
const variant = process.env.CV_VARIANT ?? 'cv-web';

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
const built = await stat(pdf).catch(() => null);
const text = built && textOf(pdf);
if (!built) {
  console.warn(`sync-cv: ${pdf} not found, run "bash scripts/check.sh" in the CV repository first; CV.pdf left as it is`);
  process.exitCode = 1;
} else if (text === null) {
  console.warn('sync-cv: pdftotext is not installed (brew install poppler), so the CV cannot be checked for a phone number; CV.pdf left as it is');
  process.exitCode = 1;
} else if (phonesIn(text).length > 0) {
  console.warn(`sync-cv: ${path.relative(cvRepo, pdf)} shows a phone number (${phonesIn(text).join(', ')}), which the site does not publish; CV.pdf left as it is`);
  process.exitCode = 1;
} else {
  await copyFile(pdf, path.join(root, 'public/files/CV.pdf'));
  console.log(`sync-cv: copied ${path.relative(cvRepo, pdf)} (built ${built.mtime.toLocaleString('en-GB')}, no phone number) to public/files/CV.pdf`);
}
