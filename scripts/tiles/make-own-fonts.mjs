// Makes Para's own map fonts (scripts/tiles/fonts/, its README) with font-maker: its live page's
// own worker (maplibre.org/font-maker/worker.js and its WASM) in a headless Chromium, fed each
// stack's faces the way the page's UI feeds them. Nothing is uploaded: the page converts in the
// browser. Run by hand when a font or a range changes; the monthly tiles build only copies the
// results.
// Usage: node scripts/tiles/make-own-fonts.mjs <dir holding the six TTFs the README names>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const PAGE = 'https://maplibre.org/font-maker/';
const OUT = fileURLToPath(new URL('./fonts/', import.meta.url));
const RANGES = ['0-255', '256-511', '8192-8447'];
// Livvic first: font-maker draws each character from the first face that has it.
const STACKS = [
  { folder: 'Livvic Medium', faces: ['Livvic-Medium.ttf', 'NotoSans-Regular.ttf'] },
  { folder: 'Livvic SemiBold', faces: ['Livvic-SemiBold.ttf', 'NotoSans-Bold.ttf'] },
  { folder: 'Livvic Medium Italic', faces: ['Livvic-MediumItalic.ttf', 'NotoSans-Italic.ttf'] },
];
// The worker posts every one of the 256 ranges, in order, for each stack it is given.
const ALL_RANGES = 256;

const [fontsDir] = process.argv.slice(2);
if (!fontsDir) throw new Error('usage: make-own-fonts.mjs <fonts dir>');

const browser = await chromium.launch();
const page = await browser.newPage();
// The page's map preview keeps loading tiles, so it never goes quiet: the load event is enough.
await page.goto(PAGE, { waitUntil: 'load' });

for (const { folder, faces } of STACKS) {
  const fonts = faces.map((face) => readFileSync(join(fontsDir, face)).toString('base64'));
  const kept = await page.evaluate(
    async ({ fonts, ranges, total }) => {
      const worker = new Worker('worker.js');
      // Its WASM loads after the script starts and the worker has no ready message; the page's UI
      // only posts once a person has picked a file.
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const buffers = fonts.map((b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
      const result = {};
      await new Promise((resolve, reject) => {
        let count = 0;
        worker.onerror = (event) => reject(new Error(event.message));
        worker.onmessage = ({ data }) => {
          const range = data.glyph.name.replace('.pbf', '');
          if (ranges.includes(range)) {
            let binary = '';
            for (const byte of data.glyph.buffer) binary += String.fromCharCode(byte);
            result[range] = btoa(binary);
          }
          count += 1;
          if (count === total) resolve();
        };
        worker.postMessage({ stackId: 'para', buffers }, buffers);
      });
      worker.terminate();
      return result;
    },
    { fonts, ranges: RANGES, total: ALL_RANGES },
  );
  mkdirSync(join(OUT, folder), { recursive: true });
  for (const range of RANGES) {
    writeFileSync(join(OUT, folder, `${range}.pbf`), Buffer.from(kept[range], 'base64'));
  }
  console.log(`${folder}: ${RANGES.length} ranges from ${faces.join(' + ')}`);
}
await browser.close();
