// writes the still pictures of the home page's research teasers, src/assets/research/<scene>-<theme>.webp: one panel of
// each project's TyCHO scene at one moment, without its texts (src/lib/tycho/stills.ts says which and when), for the
// light and the dark page. the viewer itself draws them: a headless Chrome opens the research page of the running dev
// server, loads each still's scene into a viewer of the still's size, with the page's colors and with pictures of the
// bodies at the size they are drawn (as the figures do), and takes its picture. run after a scene, a still, or a color
// of the site changes, with `npm run dev` running:
//   node scripts/research/stills.mjs            (one or more scene ids to write only those)
// SITE=<address> is the dev server if it is not http://localhost:4321, CHROME=<program> another Chrome or Chromium
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { picture, STILL, stills, THEMES } from '../../src/lib/tycho/stills.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'src/assets/research');
const site = process.env.SITE ?? 'http://localhost:4321';
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const ids = process.argv.slice(2);
for (const id of ids) if (!stills[id]) throw new Error(`stills: no still for the scene ${id}`);
const wanted = ids.length ? ids : Object.keys(stills);

// runs in the page: puts a viewer of the still's size over its top left corner, showing the still's scene at its
// moment on a page of the given theme, and returns the page's background there
async function show({ id, theme, at, width, height }) {
  const { stills, stillScene } = await import('/src/lib/tycho/stills.ts');
  const { tokensOf } = await import('/src/lib/tycho/scenes.ts');
  const { sitePalette } = await import('/src/lib/tycho/palette.ts');
  const { withBodyPictures } = await import('/src/lib/tycho/bodies.ts');
  if (!customElements.get('tycho-viewer')) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/tycho/tycho.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('could not load the TyCHO runtime'));
      document.head.append(script);
    });
    await customElements.whenDefined('tycho-viewer');
  }
  document.documentElement.dataset.theme = theme;
  const get = (url) => fetch(url).then((r) => (r.ok ? r : Promise.reject(new Error(`${r.status} ${url}`))));
  const [source, bytes] = await Promise.all([
    get(`/research/${id}.tys`).then((r) => r.json()),
    get(`/research/${id}.tyd`).then((r) => r.arrayBuffer()),
  ]);

  document.getElementById('still')?.remove();
  // a .tycho-box, so that the viewer takes the page's colors and font as the figures do (global.css)
  const box = document.createElement('div');
  box.id = 'still';
  box.className = 'tycho-box';
  box.style.cssText = `position: fixed; left: 0; top: 0; z-index: 10; width: ${width}px; height: ${height}px`;
  document.body.append(box);
  const viewer = document.createElement('tycho-viewer');
  viewer.setAttribute('lean', '');
  viewer.setAttribute('theme', theme);
  // the viewer is otherwise at least 240 px high
  viewer.style.minHeight = '0';
  box.append(viewer);
  const palette = sitePalette(box, tokensOf(id));
  const data = await withBodyPictures(new Uint8Array(bytes), source, stills[id].bodies ?? {});
  await viewer.load(stillScene(id, source, theme, palette), data);
  // only the panel: no title, panel header, statistics, or playback bar
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    '.root { grid-template-rows: 1fr !important; } .root > header, .phead, .stats, footer { display: none !important; }',
  );
  viewer.shadowRoot.adoptedStyleSheets = [...viewer.shadowRoot.adoptedStyleSheets, sheet];
  viewer.pause();
  if (at !== undefined) viewer.seek(at);

  // until the viewer has laid its panel out at the full size and drawn it
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const canvas = () => viewer.shadowRoot.querySelector('.stage canvas');
  for (let i = 0; i < 300 && canvas()?.clientHeight !== height; i++) await frame();
  if (canvas()?.clientHeight !== height) throw new Error(`the panel of ${id} is not ${height} px high`);
  await new Promise((resolve) => setTimeout(resolve, 700));
  await frame();
  return getComputedStyle(document.documentElement).backgroundColor;
}

// a headless Chrome with a fresh profile, driven over its DevTools protocol
const profile = await mkdtemp(path.join(os.tmpdir(), 'stills-'));
const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    `--force-device-scale-factor=${STILL.density}`,
    '--window-size=1000,800',
    '--hide-scrollbars',
    '--no-first-run',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);

try {
  const port = await new Promise((resolve, reject) => {
    let log = '';
    browser.stderr.on('data', (chunk) => {
      log += chunk;
      const match = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) resolve(Number(match[1]));
    });
    browser.on('error', () => reject(new Error(`stills: could not start ${chrome} (set CHROME=<program>)`)));
    browser.on('exit', () => reject(new Error(`stills: Chrome stopped before it was ready\n${log}`)));
    setTimeout(() => reject(new Error(`stills: Chrome was not ready after 20 s\n${log}`)), 20000);
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('stills: no connection to Chrome')), { once: true });
  });

  let sent = 0;
  const replies = new Map();
  const events = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) replies.get(message.id)?.(message);
    else events.get(message.method)?.(message.params);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sent;
      replies.set(id, ({ result, error }) => {
        replies.delete(id);
        if (error) reject(new Error(`stills: ${method}: ${error.message}`));
        else resolve(result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const once = (method) => new Promise((resolve) => events.set(method, resolve));

  await send('Page.enable');
  const loaded = once('Page.loadEventFired');
  const { errorText } = await send('Page.navigate', { url: `${site}/research/` });
  if (errorText) throw new Error(`stills: ${site} does not answer (${errorText}); start the dev server with npm run dev`);
  await loaded;

  // the pictures are written only once all are taken: a new file under src/ makes the dev server load the page again
  const taken = [];
  const { width, height, density } = STILL;
  for (const id of wanted) {
    for (const theme of THEMES) {
      const args = { id, theme, at: stills[id].at, width, height };
      const shown = await send('Runtime.evaluate', {
        expression: `(${show})(${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (shown.exceptionDetails) {
        const { exception, text } = shown.exceptionDetails;
        throw new Error(`stills: ${id}, ${theme}: ${exception?.description ?? text}`);
      }
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } });
      const image = sharp(Buffer.from(shot.data, 'base64')).removeAlpha();
      const meta = await image.metadata();
      if (meta.width !== width * density || meta.height !== height * density) {
        throw new Error(`stills: ${id}, ${theme}: the picture is ${meta.width} x ${meta.height} px`);
      }
      // the corner of a still is the page's background, which the teaser's edges fade into
      const corner = await image.clone().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
      const background = shown.result.value.match(/\d+/g).map(Number);
      if (background.some((value, i) => Math.abs(value - corner[i]) > 2)) {
        throw new Error(`stills: ${id}, ${theme}: the corner is rgb(${[...corner]}), the page ${shown.result.value}`);
      }
      taken.push({ file: path.join(out, picture(id, theme)), webp: await image.webp({ lossless: true }).toBuffer() });
    }
  }
  socket.close();

  await mkdir(out, { recursive: true });
  for (const { file, webp } of taken) {
    await writeFile(file, webp);
    console.log(`${path.relative(root, file)}  ${width * density} x ${height * density} px, ${(webp.length / 1024).toFixed(0)} KB`);
  }
} finally {
  browser.kill();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await rm(profile, { recursive: true, force: true });
}
