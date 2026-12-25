/* Phone-fit measurement for /emulator/.
 *
 * Renders the working tree's public/ at iPhone-class viewports plus desktop
 * controls, prints the numbers that decide whether the calculator fits one
 * screen, and writes a viewport screenshot per device into reference/renders/.
 *
 * Usage:  node tools/emulator_mobile_fit.mjs [baseUrl]
 *         With no argument it serves public/ itself on an ephemeral port, so
 *         there is no external server to reap or wedge between runs.
 *
 * The desktop entries are regression controls: the phone patch must be inert
 * above 640px, so the compact 20px key face, the hidden-by-default keypad and the
 * integer-2x canvas are what "untouched" looks like.
 *
 * Re-run this after any wasm bundle update: the shadow-root patch it exercises
 * (/assets/numos-mobile-fit.css) is written against a specific bundle hash.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PLAYWRIGHT = '/home/fih/.npm/_npx/e41f203b7505f1fb/node_modules/playwright';
const { chromium } = require(PLAYWRIGHT);

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(here, '../public');
const outDir = resolve(here, '../reference/renders');
mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

function startStaticServer() {
  const server = createServer(async (request, response) => {
    try {
      let pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      let file = join(publicDir, normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
      let info = await stat(file).catch(() => null);
      if (info && info.isDirectory()) {
        file = join(file, 'index.html');
        info = await stat(file).catch(() => null);
      }
      if (!info) {
        response.writeHead(404, { 'Content-Type': 'text/plain' });
        response.end('not found');
        return;
      }
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': MIME[extname(file)] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      response.end(body);
    } catch (error) {
      response.writeHead(500, { 'Content-Type': 'text/plain' });
      response.end('server error: ' + error.message);
    }
  });
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done(server));
  });
}

let base = process.argv[2];
let ownServer = null;
if (!base) {
  ownServer = await startStaticServer();
  base = `http://127.0.0.1:${ownServer.address().port}`;
  console.log('static server:', base, '->', publicDir);
}

const DEVICES = [
  { name: 'iphone15', width: 393, height: 852, dpr: 3, mobile: true },
  { name: 'small-360', width: 360, height: 640, dpr: 3, mobile: true },
  { name: 'desktop-1920', width: 1920, height: 1080, dpr: 1, mobile: false },
];

const MEASURE = `(() => {
  const el = document.querySelector('numos-emulator');
  const sr = el && el.shadowRoot;
  const q = (s) => (sr ? sr.querySelector(s) : null);
  const box = (n) => {
    if (!n) return null;
    const b = n.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const keys = sr ? [...sr.querySelectorAll('.key')] : [];
  const rects = keys.map((k) => k.getBoundingClientRect());
  const heights = rects.map((r) => Math.round(r.height));
  const widths = rects.map((r) => Math.round(r.width));
  const rows = new Set(rects.map((r) => Math.round(r.top))).size;
  const canvas = q('canvas');
  const shell = q('.shell');
  const cs = shell ? getComputedStyle(shell) : null;
  const widget = el ? el.getBoundingClientRect() : null;
  return JSON.stringify({
    viewport: { w: innerWidth, h: innerHeight },
    pageScrollHeight: document.documentElement.scrollHeight,
    patchApplied: !!(sr && sr.querySelector('style[data-numos-mobile-fit]')),
    state: el ? el.state : null,
    nav: box(document.querySelector('#nav')),
    heading: box(document.querySelector('.emulator-header')),
    widget: box(el),
    widgetBottom: widget ? Math.round(widget.bottom) : null,
    fitsViewport: widget ? widget.bottom <= innerHeight + 1 : null,
    shellCss: cs ? { maxHeight: cs.maxHeight, display: cs.display, overflow: cs.overflow } : null,
    stage: box(q('.display-stage')),
    canvas: box(canvas),
    canvasBacking: canvas ? [canvas.width, canvas.height] : null,
    canvasScaleCss: canvas ? +(canvas.getBoundingClientRect().width / (canvas.width || 320)).toFixed(3) : null,
    topbar: box(q('.topbar')),
    contextStrip: box(q('.context-strip')),
    appTip: box(q('.app-tip')),
    statusRow: box(q('.status-row')),
    controls: box(q('.controls')),
    matScrolled: (() => {
      const c = q('.controls');
      if (!c) return null;
      return { scrollHeight: c.scrollHeight, clientHeight: c.clientHeight, hiddenBy: Math.max(0, c.scrollHeight - c.clientHeight) };
    })(),
    keypad: box(q('.key-grid')),
    keyCount: keys.length,
    keyRows: rows,
    keyHeight: { min: Math.min(...heights), max: Math.max(...heights) },
    keyWidth: { min: Math.min(...widths), max: Math.max(...widths) },
    keyMinHeightCss: keys.length ? getComputedStyle(keys[0]).minHeight : null,
    legendVisible: q('.key-legend') ? getComputedStyle(q('.key-legend')).display : null,
    legendText: q('.key-legend') ? q('.key-legend').textContent : null,
    fullscreenControl: (() => {
      const b = q('[data-action="fullscreen"]');
      if (!b) return 'absent';
      return b.offsetParent === null ? 'hidden' : 'visible';
    })(),
    themeButtonEnabled: (() => {
      const b = document.getElementById('calc-theme-btn');
      return b ? !b.disabled : null;
    })(),
  });
})()`;

const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

for (const device of DEVICES) {
  const context = await browser.newContext({
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: device.dpr,
    isMobile: device.mobile,
    hasTouch: device.mobile,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text().slice(0, 200)); });

  await page.goto(base + '/emulator/', { waitUntil: 'domcontentloaded' });
  let state = null;
  for (let i = 0; i < 45; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    state = await page.evaluate("(() => { const e = document.querySelector('numos-emulator'); return e ? e.state : null; })()");
    if (state === 'ready') break;
    if (i % 5 === 0) console.log(`  [${device.name}] waiting for wasm boot, state=${state} (${i * 2}s)`);
    // eslint-disable-next-line no-await-in-loop
    await page.waitForTimeout(2000);
  }
  await page.waitForTimeout(1200);
  const metrics = JSON.parse(await page.evaluate(MEASURE));
  const shot = resolve(outDir, `emulator-${device.name}.png`);
  await page.screenshot({ path: shot });
  console.log(`\n=== ${device.name} ${device.width}x${device.height} dpr${device.dpr} (state=${state}) ===`);
  console.log(JSON.stringify(metrics, null, 2));
  if (errors.length) console.log('page errors:', errors.slice(0, 6));
  console.log('screenshot:', shot);
  await context.close();
}

await browser.close();
if (ownServer) ownServer.close();
