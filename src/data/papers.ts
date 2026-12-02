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

// the arXiv versions: 2611.29100v1 (the manuscript submitted to JGCD), 2512.08705v1, 2510.02527v1 (the
// extended version of AAS 25-634, under the conference paper's title), and 2410.02976v2. the accepted
// manuscript of the 2025 JAS article is arXiv 2501.07005v2 behind a cover page with Springer Nature's
// statement (scripts/papers/add-cover.sh with scripts/papers/graebner2025globaljas-cover.tex). that of the
// 2026 JAS article is arXiv 2605.09125v2, the same way (graebner2026transfer-cover.tex): the text submitted to
// the journal, which Jannik says was accepted as it is (v2 only adds the publication details)
export const papers: Record<string, Version> = {
  graebner2026transfer: 'accepted',
  graebner2025globaljas: 'accepted',
  graebner2026jgcd: 'preprint',
  graebner2026gradient: 'preprint',
  graebner2025selfsupervised: 'preprint',
  graebner2024learning: 'preprint',
};
