// the CV that the site publishes shows no phone number: the site is public and search engines read the PDF. the CV
// repository builds a wrapper without it (cv-web.tex), and this is the check that nothing else gets published: what
// in a text looks like a phone number, and the text of a PDF (by pdftotext of poppler, `brew install poppler`)
import { execFileSync } from 'node:child_process';

// an international number (+1 555 010 0199, +49 (0)711 555 0100) or a North American one with its separators
// ((555) 010-0199, 555-010-0199). years, page ranges, DOIs, and ORCID iDs are none of these
const PHONE = /\+\d[\d\s().-]{6,}\d|\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g;

// the parts of a text that look like a phone number
export function phonesIn(text) {
  return text.match(PHONE) ?? [];
}

// the text of a PDF, or null where pdftotext is not installed
export function textOf(pdf) {
  try {
    return execFileSync('pdftotext', [pdf, '-'], { encoding: 'utf8' });
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
