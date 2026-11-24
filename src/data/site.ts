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
  // the research interests line of the CV (content/sections/interests.tex)
  interests: ['Astrodynamics', 'Spacecraft trajectory optimization', 'Optimal control', 'Machine learning'],
};

// the contact row on the about page and the profiles in the page metadata
export const links = [
  { label: 'Email', href: 'mailto:jg3607@princeton.edu' },
  { label: 'ORCID', href: 'https://orcid.org/0009-0003-2497-124X' },
  { label: 'GitHub', href: 'https://github.com/jannikgraebner' },
  // add once the addresses are known:
  // { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=...' },
  // { label: 'LinkedIn', href: 'https://www.linkedin.com/in/...' },
];

export const cvHref = '/files/CV.pdf';
