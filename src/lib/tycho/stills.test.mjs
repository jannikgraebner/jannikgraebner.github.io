import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import { projects } from '../../data/research.ts';
import { colorsOf, specs } from './scenes.ts';
import { picture, STILL, stills, stillScene, stillTokens, THEMES } from './stills.ts';

const scene = (id) => JSON.parse(readFileSync(new URL(`../../../public/research/${id}.tys`, import.meta.url), 'utf8'));
const TEXTS = ['label', 'text', 'legend', 'axes'];

test('a still is one panel of its scene, without texts, where the still says', () => {
  for (const [id, still] of Object.entries(stills)) {
    const source = scene(id);
    assert.ok(source.initial.panels[still.panel], `${id}: the scene has no panel ${still.panel}`);
    if (still.at !== undefined) {
      // the clock of the still's scene, which the page may have given its seconds (the homotopy's)
      const { seconds, keys } = JSON.parse(stillScene(id, source, 'light')).clock;
      assert.ok(still.at >= 0 && still.at <= (seconds ?? keys.at(-1)[0]), `${id}: ${still.at} s is not on the clock`);
    }
    for (const variable of Object.keys(still.variables ?? {})) {
      assert.ok(source.variables?.[variable], `${id}: the scene has no variable ${variable}`);
    }

    for (const theme of THEMES) {
      const made = JSON.parse(stillScene(id, source, theme));
      assert.deepEqual(made.initial.layout, { kind: 'panel', id: still.panel });
      assert.deepEqual(Object.keys(made.initial.panels), [still.panel]);
      assert.deepEqual(made.overlays, []);
      const view = made.views[made.initial.panels[still.panel].view];
      assert.ok(view.layers.length > 0);
      assert.ok(view.layers.every((layer) => !TEXTS.includes(layer.kind)), `${id}: a text is left in the still`);
      for (const [variable, value] of Object.entries(still.variables ?? {})) {
        assert.equal(made.initial.variables[variable], value);
      }
    }
    // the scene itself is left as it was
    assert.deepEqual(source, scene(id));
  }
});

// node scripts/research/stills.mjs writes them, at the size the home page lays them out for
test('every project of the research page has its still for the light and the dark page', async () => {
  for (const project of projects) {
    assert.ok(stills[project.scene], `no still for the scene ${project.scene}`);
    for (const theme of THEMES) {
      const file = new URL(`../../assets/research/${picture(project.scene, theme)}`, import.meta.url);
      const meta = await sharp(file.pathname).metadata();
      assert.equal(meta.width, STILL.width * STILL.density, `${file.pathname} has another width`);
      assert.equal(meta.height, STILL.height * STILL.density, `${file.pathname} has another height`);
    }
  }
});

test('the still of the guidance shows the two methods that arrive, the re-solve in the page\'s orange', () => {
  const still = stills.guidance;
  assert.deepEqual(still.variables, { pd: false, resolve: true });
  const page = { '--color-bg': '#fbfaf7', '--color-muted': '#6e727c', '--manifold-stable': '#0e6b6f', '--color-accent': '#936149' };
  for (const token of stillTokens('guidance')) assert.ok(page[token], `the test's page lacks ${token}`);
  const made = JSON.parse(stillScene('guidance', scene('guidance'), 'light', page));
  assert.equal(made.initial.variables.resolve, true);
  assert.equal(made.initial.variables.pd, false);
  const layers = made.views.flights.layers;
  const line = (method) => layers.find((layer) => layer.kind === 'track' && layer.line !== false && layer.visible?.var === method);
  assert.equal(line('resolve').color, page['--color-accent']);
  assert.equal(line('refined').color, page['--manifold-stable']);
  // in the figure itself, the re-solve keeps the color that tells it from the other methods
  assert.notEqual(colorsOf('guidance', 'light', page)['#2e9e44'], page['--color-accent']);
  assert.equal(specs.guidance.colors.light['#2e9e44'], colorsOf('guidance', 'light', page)['#2e9e44']);
  // no star marks an arrival
  assert.ok(layers.every((layer) => layer.marker?.shape !== 'star'));
  // a still without colors of its own asks for those of its scene
  assert.deepEqual(stillTokens('reverse-diffusion'), stillTokens('reverse-diffusion').filter((token) => token.startsWith('--')));
});
