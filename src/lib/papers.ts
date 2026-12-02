// the PDF links of the papers in src/data/papers.ts, and the checks that keep that list, the files under
// public/papers/, and the keys of publications.bib in step
import { readdirSync } from 'node:fs';
import path from 'node:path';

export type Version = 'preprint' | 'accepted' | 'published';

export interface PdfLink {
  label: string;
  url: string;
  // which version the file is, shown after the label; the published version needs no note
  note: string | null;
}

const notes: Record<Version, string | null> = {
  preprint: 'preprint',
  accepted: 'accepted manuscript',
  published: null,
};

export const pdfLink = (key: string, version: Version): PdfLink => ({
  label: 'PDF',
  url: `/papers/${key}.pdf`,
  note: notes[version],
});

// what is wrong between the list, the keys of the publications, and the names of the files in public/papers/
export function paperProblems(listed: Record<string, string>, keys: string[], files: string[]): string[] {
  const problems: string[] = [];
  const known = new Set(keys);
  const present = new Set(files);
  for (const [key, version] of Object.entries(listed)) {
    if (!known.has(key)) problems.push(`${key} is not a key of publications.bib (renamed there? run npm run sync:cv)`);
    if (!(version in notes)) problems.push(`${key} has the version "${version}", not one of ${Object.keys(notes).join(', ')}`);
    if (!present.has(`${key}.pdf`)) problems.push(`public/papers/${key}.pdf is missing`);
  }
  for (const file of files) {
    if (file.startsWith('.')) continue;
    if (!file.endsWith('.pdf') || !Object.hasOwn(listed, file.slice(0, -4))) {
      problems.push(`public/papers/${file} is not in src/data/papers.ts, but the site would serve it to anyone`);
    }
  }
  return problems;
}

// the PDF link of each listed paper, after checking the folder; the build stops on any problem
export function readPdfs(
  listed: Record<string, Version>,
  keys: string[],
  dir = path.join(process.cwd(), 'public', 'papers'),
): Map<string, PdfLink> {
  let files: string[] = [];
  try {
    files = readdirSync(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const problems = paperProblems(listed, keys, files);
  if (problems.length > 0) throw new Error(`papers: ${problems.join('; ')}`);
  return new Map(Object.entries(listed).map(([key, version]) => [key, pdfLink(key, version)]));
}
