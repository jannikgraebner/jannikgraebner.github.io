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

### On a phone

- In the browser pane of the Claude app, or in Chrome's or Safari's developer tools, a phone-sized view
  shows the layout (not real touch or Safari's quirks).
- On a real phone: stop `npm run dev` and run `npm run dev:phone`, which also serves the site on the local
  network and prints a "Network" address such as `http://10.0.0.5:4321`. Open that on the phone, which must
  be on the same network as the Mac. University Wi-Fi often blocks connections between devices; the
  phone's personal hotspot, with the Mac connected to it, works. Anyone on that network can open the
  address while the server runs, so stop it afterwards (`npx astro dev stop`) and use `npm run dev` again.
- In the iOS Simulator (Xcode, after installing an iOS platform under Xcode > Settings > Components),
  Safari reaches the site at http://localhost:4321.

## Where things live

- `src/content/about.md`: the about text on the home page.
- `src/data/site.ts`: name, title line, research interests, and the profile and email links of the header.
- `src/data/publications.json`: written by `npm run sync:cv`, never by hand.
- `src/data/papers.ts` and `public/papers/`: the full texts of the papers that the site serves itself (see
  [Paper PDFs](#paper-pdfs)).
- `src/data/projects.json`: the GitHub repositories on the projects page. The description comes from GitHub
  unless `description` is set here.
- `src/assets/portrait-cutout.webp` and `portrait-cutout.json`: the portrait of the home page, the person cut out of
  an edited picture (in front of a flat circle, with the hair above it) and where that circle was. The page draws
  the circle again behind the person, in `--portrait-circle`. To use a new edited picture:

  ```bash
  node scripts/images/portrait.mjs <picture>
  ```

- `src/styles/global.css`: the one stylesheet, colour tokens at the top (light and dark, plus
  the `--manifold-*` colours and `--backdrop-alpha`, the strength of the background drawing). A soft
  orange (`--color-accent`, a deeper one on the light page and a brighter one on the dark page, also the
  backdrop's unstable manifolds) is for links and controls; one teal (`--color-highlight`, the same on both
  pages, also the circle behind the portrait and the backdrop's stable manifolds) marks small things: the bars
  under titles and headings, dots and bullets, labels, the current menu item, the award line, and the play bars
  of the figures. That teal is too dark to read as text on the dark page, so the text of the small labels
  (counts, the tag, the award line, "Papers") uses `--color-highlight-text`, a brighter teal there.
- `src/lib/theme.ts`: the light/dark button. The site follows the system until a visitor picks one;
  the choice is kept in `localStorage`, and the head script in `src/layouts/Base.astro` applies it
  before the first paint.
- `src/lib/manifolds/` and `src/lib/backdrop.ts`: the background, invariant manifolds of the Earth–Moon
  system computed in the browser (planar CR3BP, tested in `manifolds.test.mjs`): the `wideRibbon` of the
  group's [slides template](https://github.com/beeson-group/slides), the unstable tube of an L1 Lyapunov
  orbit toward the Earth with its stable mirror, after Amlan Sinha's figures. It frames the text column,
  with the L1 orbit in the right margin, and is held down behind the text by a CSS mask
  (`--backdrop-under`). The Earth and the Moon are NASA's pictures (public domain, credited in `LICENSE`),
  the Moon larger than to scale, the Earth smaller, and the drawing moves left by a few pixels where the right
  edge would cut the Moon. Each picture is stored at 1, 2, and 3 times its size (`public/images/earth-*.webp`,
  `moon-*.webp`) and drawn pixel for pixel at the screen's density, so it stays sharp. The same script writes
  the pictures of the bodies in the research figures and their stills (below). After a change to a size in
  `BODIES` of `src/lib/backdrop.ts`, or to the `bodies` of a scene's spec or a still, write them again (the
  tests `backdrop.test.mjs` and `bodies.test.mjs` check them):

  ```bash
  node scripts/images/bodies.mjs
  ``` It is traced over 42 s on the first page of
  a visit and on every reload, and still on pages reached by a link; visitors who prefer reduced motion
  always see it still.
- `src/components/Social.astro`: the profile and email icons in the header, for the `links` of
  `src/data/site.ts` (each label needs an icon there).
- `public/brand/`: the logo of the Beeson Group, from `brand/` of the group's slides template, as the
  browser-tab icons and next to the group's name on the home page. It is a mark of Princeton University and
  the group, not covered by this repository's license (see `LICENSE`).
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
`build/cv-web/cv-web.pdf` to `public/files/CV.pdf`. Run `bash scripts/check.sh` in the CV repository first so
the PDF is current. `CV_REPO=...` points to the CV repository elsewhere. Commit both files afterwards; CI never
runs the sync.

The published CV shows no phone number, since the site is public and search engines read the PDF: `cv-web.tex`
in the CV repository is the academic CV without it (`\cvset{phone}{}`). The sync refuses a PDF in which it finds
a phone number (`scripts/cv-phone.mjs`, which needs `pdftotext`: `brew install poppler`), and `npm test` checks
the committed `CV.pdf` the same way. `CV_VARIANT=<wrapper>` publishes another variant, once that wrapper leaves
the number out as well.

## Paper PDFs

The publication list links a paper's full text when the site has one: `public/papers/<key>.pdf`, named by the
paper's key in `publications.bib`, at https://jannikgraebner.github.io/papers/<key>.pdf. To add one, put the file
there and list it in `src/data/papers.ts` with its version:

```ts
export const papers: Record<string, Version> = {
  graebner2025globaljas: 'accepted',
};
```

- `preprint`, the manuscript as submitted, shows as "PDF (preprint)"; `accepted`, the accepted manuscript (after
  peer review, before the publisher's copyediting and typesetting), as "PDF (accepted manuscript)"; `published`,
  the publisher's version, as "PDF". The link comes before DOI and arXiv, on the publications page and the home
  page. On the research page a paper's title links its DOI or arXiv page, and its PDF only when it has neither.
- Which version may be posted on a personal website, and from when, is up to the publisher: see its
  self-archiving policy ([Sherpa Romeo](https://v2.sherpa.ac.uk/romeo/) collects them). Some ask for a statement
  on the first page of an accepted manuscript that points to the published version: `scripts/papers/add-cover.sh`
  puts such a statement, typeset from a LaTeX file, on a cover page before the paper and keeps the paper's links
  (as for `graebner2025globaljas`, with `scripts/papers/graebner2025globaljas-cover.tex`). The repository is public
  and keeps every file in its history, so commit a PDF only once it may be posted.
- The build and `npm test` stop when the list and the folder disagree: a listed paper without its file, or
  without its key in `src/data/publications.json` (a key renamed in `publications.bib` needs `npm run sync:cv`),
  or a file in `public/papers/` that is not listed, which the site would serve all the same, unlinked.
- When a paper moves on (accepted, published), replace its file with the newer version if that may be posted,
  and change its `version`.

## Research page

`src/pages/research.astro` lists the projects of `src/data/research.ts`: title, text, the papers (by their keys
in `publications.bib`), and a TyCHO scene (`src/components/TychoFigure.astro`), the same interactive scene as in the
talk deck. The scenes come from the deck, `Research/Presentations/talk-ml-trajectory-generation/`: the reverse
diffusion and the homotopy from the pages of `scenes/build/`, the guidance from the slide "Comparison to Baselines:
at an early stage, L2" of `index.html` (the viewer named `method-comparison-l2-0005`).
`scripts/research/export-scenes.mjs` copies each one's scene document and data container out of its page into
`public/research/<id>.tys` and `<id>.tyd`. For the guidance figure it also writes `src/data/guidance.json`: the
switching function of the flight and of the nominal plan, the queries of the network, the outage, and how each
method ends (its distance to the target orbit, the fuel it adds), read from the cache the scene was made from
(`Auto_GNC/data/animations/method_comparison_heo_l2_halo_0005/`, a NumPy file that `scripts/research/npz.mjs`
reads), with the scene's clock and toggles:

```bash
node scripts/research/export-scenes.mjs
```

(`RESEARCH=...` points elsewhere than `~/Documents/PhD_Princeton/Research`.) Commit the files; CI never runs the
export. The scenes are format 0.4, which the runtime in `public/vendor/tycho/` reads: the deck's
`theme/vendor/tycho/tycho.js` (TyCHO 0.3.0 with the WebGL context pool of beeson-group/tycho#45), Apache-2.0, with
its NOTICE and AUTHORS. The released TyCHO 0.3.x reads format 0.5 only, so a scene written again with a released
pytycho needs that release's runtime there too.

At its top, the page lists its projects as links to their sections. The home page has a teaser per project: a
still of its figure, its title, and its `teaser` sentence of `src/data/research.ts`, all one link to the project on
the research page. A still (`src/assets/research/<scene>-light.webp` and `-dark.webp`, for the two pages) is one
panel of the scene at one moment, without its texts; `src/lib/tycho/stills.ts` says which panel, when, and which
part of it. The viewer itself draws the stills, in a headless Google Chrome on the running dev server:

```bash
node scripts/research/stills.mjs
```

Run it with `npm run dev` running after a scene, a still, or a color of the site that a scene takes changes
(`CHROME=...` names another Chrome or Chromium), and commit the pictures; the test `stills.test.mjs` checks that
every project has both.

The dev server serves a picture of `src/assets` under an address that does not change with the file, and would let
the browser keep it for a year. A small plugin in `astro.config.mjs` therefore has the browser ask again on every
load (dev only), so a still that is drawn again shows after a normal reload.

A figure is as wide as the text, without a frame: the page's background behind it fades out into the backdrop.
It loads the runtime, its scene, and its data when it nears the view, and plays while it is in view (a visitor
who prefers reduced motion starts it with the play button). `src/lib/tycho/scenes.ts` adapts each scene to its
figure: it scales the scene's markers and lines, which are in pixels for a slide, with the figure's width, and
its texts too, but not below 10 px; it moves legends that would then collide (`wide` and `narrow` per scene);
below 640 px it stacks the panels; it gives bodies fixed sizes
where a scene asks for it (the reverse diffusion, whose Moon would otherwise shrink to a gray dot); and it swaps
colors that do not read on the dark page.

A spec's `tune` changes a scene at any width. The reverse diffusion's shows a smaller part of the synodic frame
than the scene's own window (which holds every noisy trajectory and leaves the drawing small), names what its
counter counts ("Diffusion step n ="), and drops the numbers of the ticks of the PCA box, whose values say little.
The titles of its panels are smaller and in the muted gray, and labels at the GTO spiral, the halo orbit, the
stable manifold, and the sampled trajectory fade in and out one by one while the scene plays (`NOTES`: a text, a
point, and its seconds on the clock; the Earth and the Moon have none).

A scene can also take its colors from the site (`tokens` in its spec: a color of the scene and the CSS custom
property of `global.css` it becomes). The reverse diffusion draws the stable manifold in the teal and the halo
orbit in the orange of the manifolds behind the page, and its GTO spiral in the muted gray, dimmed. The figure
reads these colors from the page (`palette.ts`), so they follow the theme and any later change of the palette;
one that is too close to the page for a thin line (less than 4.5:1, the teal on the dark page) is lightened or
darkened in its hue until it reads (`colors.ts`). Colors the site does not have, as the red of the spacecraft,
are set per theme in the spec.

The guidance figure has parts of the page's own around its scene, which shows one engine outage flown by several
guidance methods. Of the slide's scene the page keeps the flights: it leaves out the plot of the distance to the
target orbit and the network without refinement (`LEFT_OUT` in `guidance.ts`), and calls the network with
refinement "Guidance network".

- `GuidanceLegend.astro`, over the figure: a tick box per method and the legend of the scene's other lines. The
  scene has a toggle per method; the viewer keeps a checkbox for each in its (hidden) header, and a tick is handed
  to that checkbox. The figure sends `tycho:load` on its box each time it loads the scene anew (another width or
  theme), and the ticks are handed over again.
- `GuidanceStrip.astro`, over the parts of the stage that the scene leaves empty (`strip` in its spec is the share
  of the stage's height under the flights, `BESIDE` the share of a wide stage's width beside them):
  - the fuel that each method that arrives adds, as a bar that appears when the method arrives: its fuel from the
    end of the outage on, less what the nominal plan had left to burn then, in percent of the nominal plan's fuel
    (as on the slide and in the paper's comparison tables);
  - a sketch of the network, which lights up for 0.4 s at each query of the guidance network;
  - the switching function of the guidance network's flight, drawn as the flight goes, over the one of the nominal
    plan.

  `strip.ts` reads the viewer's clock on every frame while the figure is in view, so all of it follows play, pause,
  and scrubbing. The calculations are in `guidance.ts`, with tests.
- Both draw with the scene's colors: the figure sets them on its `<figure>` as `--scene-<name>` (`swatches` in
  the spec).

The guidance network takes the page's teal. The three colors of the baselines are not the site's; they were chosen
with the teal, per page, so that all pairs pass the checks of the dataviz palette validator (color vision
deficiencies, normal vision, contrast). Check again if the teal changes.

The viewer draws the picture of a body without smoothing, so a picture of another size than the body comes out
coarse. For the bodies a spec gives a size, the figure therefore swaps the pictures the scene was written with
for ones of exactly the pixels they are drawn at (`bodies.ts` puts them into the scene's data, `container.ts`):
`public/images/earth-*.webp` and `moon-*.webp` at 1 and 2 pixels per CSS px (the viewer draws at no more than
2), or, at another zoom, the larger one scaled down by the browser.

The transfer-learning figure has a slider in place of a clock. Its spec's `slider` says how the page presents it
(`slider.ts`): the names of the slider's two ends stand beside it ("Jupiter–Europa" and "Saturn–Titan"; the
scene's own label, "Homotopy parameter h", stays its name for a screen reader), and when the figure comes into
view the page steps through the slider once, so that a visitor sees that the figure changes and what changes it.
The pass waits while the figure is out of view, ends for good at the first press or key on the figure, and does
not start for a visitor who prefers reduced motion. The spec's `tune` also rewords the scene for the page: the
axes in words, one term ("Example transfer") in both panels, and a legend without the one line that needs none.

The moon at the center of that figure is a picture of Europa that turns into one of Titan as the slider moves.
The scene only draws a dot there; `tune` puts two bodies with pictures in its place, Europa and over it Titan,
which fades in along the scene's clock. The scene has no use for its clock, so the page gives it one second and
holds it where the slider is (`clock` in the spec's `slider`, `clockFollows` in `slider.ts`). The pictures are
NASA's (credits in `LICENSE`): `scripts/images/cutout.mjs <name> <frame> [left|right]` cuts a moon out of a NASA
frame into `scripts/images/sources/`, and `scripts/images/bodies.mjs` scales it down to the sizes the spec and
the still give it, as it does the Earth and the Moon.

`src/lib/tycho/figure.ts` hides the viewer's title and panel headers,
draws the playback bar and sliders in the site's teal highlight, lets a vertical swipe or the mouse wheel scroll the page
over a figure (a sideways drag still turns or pans the view, and a pinch or Ctrl or Cmd with the wheel zooms it),
and loads the scene again when the theme, the width, or the screen's pixel ratio changes enough. A new scene needs an entry in `specs`
there, its source in the export script, and a project in `src/data/research.ts`.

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
