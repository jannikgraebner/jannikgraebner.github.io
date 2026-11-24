# jannikgraebner.github.io

Personal website of Jannik Gräbner, served at https://jannikgraebner.github.io. A static site built with
[Astro](https://astro.build), deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

The code started from the site of [Claudio Vestini](https://github.com/ClouD-161803/ClouD-161803.github.io)
(MIT, see `LICENSE`): the Astro setup, the deploy workflow, and the projects and talks pages with their
GitHub fetch scripts. The design, the about page, and the publication pipeline are new.

## Running

Node 22.23.4 or newer (`nvm use 22`).

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm test
```

`npm run dev` serves the site at http://localhost:4321 (Astro 7 runs it in the background; stop it with
`npx astro dev stop`). `npm run build` writes `dist/`, after `scripts/fetch-github.mjs` and
`scripts/fetch-talks.mjs` refresh `src/data/github-cache.json` and `src/data/talks.json`.

## Where things live

- `src/content/about.md`: the about text on the home page.
- `src/data/site.ts`: name, title line, research interests, and the contact links (email, ORCID, GitHub;
  add Google Scholar and LinkedIn there).
- `src/data/publications.json`: written by `npm run sync:cv`, never by hand.
- `src/data/projects.json`: the GitHub repositories on the projects page. The description comes from GitHub
  unless `description` is set here.
- `src/assets/portrait.jpg`: optional. If the file exists, the home page shows it (`.png`/`.webp` work too).
- `src/styles/global.css`: the one stylesheet, colour tokens at the top (light and dark, plus
  `--backdrop-alpha`, the strength of the background animation).
- `src/lib/theme.ts`: the light/dark button. The site follows the system until a visitor picks one;
  the choice is kept in `localStorage`, and the head script in `src/layouts/Base.astro` applies it
  before the first paint.
- `src/lib/spirals.ts` and `src/lib/backdrop.ts`: the background, low-thrust spirals about a central
  body (two-body dynamics with a small tangential thrust, tested in `spirals.test.mjs`). Visitors who
  prefer reduced motion get a still frame; the drawing pauses in background tabs.
- `src/components/Mark.astro` and `public/favicon.svg`: the spiral mark.
- The site spells the name "Gräbner" (`src/data/site.ts`), also in the author lists of the
  publications; the bib, CV, and paper bylines keep "Graebner", which the page metadata lists as the
  alternate name.

## Updating from the CV

The CV repository (`../Bewerbung/CV_overleaf`) is the source of truth for publications and the CV PDF.

```bash
npm run sync:cv
```

It reads `publications.bib` into `src/data/publications.json` (journal / review / conference from the
`keywords`, `selected` entries on the home page, `author+an = {N=me}` in bold) and copies
`build/cv-academic/cv-academic.pdf` to `public/files/CV.pdf`. Run `bash scripts/check.sh` in the CV
repository first so the PDF is current. `CV_VARIANT=main npm run sync:cv` publishes another variant (the full master),
and `CV_REPO=...` points to the CV repository elsewhere. Commit both files afterwards; CI never runs the sync.

## Research page

`src/pages/research.astro` lists the projects of `src/data/research.ts`: title, text, the papers (by their keys
in `publications.bib`), and an animation drawn by the site itself (`src/lib/viz/`, mounted by
`src/components/Viz.astro`). The animations are made from the TyCHO scenes of the talk deck
`Research/Presentations/talk-ml-trajectory-generation` and of `Research/Auto_GNC_project/Auto_GNC/results/tycho`;
`scripts/research/export.py` reads those scenes with pytycho, thins their data, and writes the compact packs
`public/research/*.bin`, which a figure loads when it scrolls into view:

```bash
python3 scripts/research/export.py
```

It needs numpy, scipy, and the tycho checkout at `Research/tycho` (`RESEARCH=...` points elsewhere than
`~/Documents/PhD_Princeton/Research`). Commit the packs; CI never runs the export. A figure plays only while it
is in view, has a pause button, and shows a still frame to visitors who prefer reduced motion.

## Talks

A public repository of `jannikgraebner` with the topic `talk` and a GitHub Pages site (e.g. a deck from the
Beeson group's `slides` template) is listed on the talks page, and the menu shows "Talks" once there is one.
The deck's `<title>` is the talk title; date and venue come from two meta tags in its head:

```html
<meta name="talk-date" content="2026-11-09">
<meta name="talk-venue" content="Beeson group meeting">
```

## Publishing (first time)

1. Create the public repository `jannikgraebner/jannikgraebner.github.io` on GitHub and push `main`.
2. Repository Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. The workflow builds and deploys; the site appears at https://jannikgraebner.github.io.

For a custom domain later: add `public/CNAME` with the domain, change `site` in `astro.config.mjs` and the
sitemap line in `public/robots.txt`, and set the domain under Settings → Pages.
