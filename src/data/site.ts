// the facts the layout and the about page share. keep them in step with content/sections/header.tex
// of the CV repository
export const site = {
  // the site spells the name with the umlaut; the CV, ORCID, and the paper bylines use "Graebner",
  // which the page metadata keeps as the alternate name so that a search for either finds the site
  name: 'Jannik Gräbner',
  alternateName: 'Jannik Graebner',
  role: 'PhD Candidate, Mechanical and Aerospace Engineering',
  affiliation: 'Princeton University',
  group: { name: 'Beeson Group', url: 'https://beeson.princeton.edu/' },
  description:
    'Jannik Gräbner, PhD candidate in Mechanical and Aerospace Engineering at Princeton University: spacecraft trajectory optimization, optimal control, and generative machine learning.',
  // the research interests. the CV's line (content/sections/interests.tex) has four of them, in another order and
  // with "spacecraft trajectory optimization"; "Spacecraft guidance" is on the site only
  interests: ['Astrodynamics', 'Optimal control', 'Trajectory optimization', 'Spacecraft guidance', 'Machine learning'],
};

// the icons in the header (src/components/Social.astro, which has an icon for each label) and the profiles
// in the page metadata. the GitHub profile is left out (Jannik, Dec 2026): it has little to show, and the projects
// page links the group's repositories. Social.astro keeps its icon for the day it comes back
export const links = [
  { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=hnNIxEYAAAAJ' },
  { label: 'ORCID', href: 'https://orcid.org/0009-0003-2497-124X' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jannik-gr%C3%A4bner-18858b232/' },
  { label: 'Email', href: 'mailto:jg3607@princeton.edu' },
];

export const cvHref = '/files/CV.pdf';
