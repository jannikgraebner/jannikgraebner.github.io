// the full texts that the site serves itself: one PDF per paper, public/papers/<key>.pdf, named by the paper's
// key in publications.bib. the publication list links it as "PDF", before the DOI and arXiv links, and says
// which version it is unless it is the published one:
//
//   preprint    the manuscript as submitted, before peer review
//   accepted    the accepted manuscript: after peer review, before the publisher's copyediting and typesetting
//   published   the publisher's version of record
//
// a file goes up only once its publisher allows that version on a personal website (see the README). every
// file under public/papers/ is public, and stays in the repository's history after it is removed, so the
// build fails on a file that is missing here, and on an entry without its file or its paper
import type { Version } from '../lib/papers';

export const papers: Record<string, Version> = {};
