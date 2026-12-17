// The RouteCard's glow, Figma's Blob (route-card-blob-primary.svg and -inverse.svg), drawn once by
// Chrome into a WebP beside each SVG, for the cards to show in its place.
//
//   node scripts/assets/make-card-blobs.mjs      writes src/features/routes/cards/route-card-blob-*.webp
//
// Why: an SVG in an <img> is drawn afresh, filters and all, for every strip of the page the
// browser rasters, and each Blob blurs its shape 64 px. A strip of the route list scrolling into
// sight redrew that blur once per card in it: 96% of the raster work of a scroll on a slow phone
// (scripts/research/card-scroll.mjs). A picture is decoded once and drawn as it is.
//
// Each WebP is the SVG as Chrome draws it, at SCALE of its size: the glow has nothing finer than
// its 64 px blur, so the card scaling it back up shows the same light. The inverse Blob's own 2 px
// CSS blur (CARD_BLOB's before) is drawn into its file. Each file is checked as it is written, and
// the run says by how much, out of 255, a channel differs anywhere between:
//   encoded   the WebP decoded, and the canvas it was made from
//   on screen the WebP scaled up to a 3× phone's pixels, and the SVG drawn there itself
// It runs Chromium: run it where a browser may.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

/** The picture's size against the SVG's 795.076 × 525.538. */
const SCALE = 0.5;
/** WebP's quality; its alpha, the glow itself, is stored losslessly at any quality. */
const QUALITY = 0.9;
/** A phone's pixels per CSS pixel, for the check against the SVG drawn on screen. */
const SCREEN_SCALE = 3;
const CARDS = new URL('../../src/features/routes/cards/', import.meta.url);
/** Each Blob, and the CSS blur its card put on it, in px. */
const BLOBS = [
  { name: 'route-card-blob-primary', blurPx: 0 },
  { name: 'route-card-blob-inverse', blurPx: 2 },
];

/** In the page: the Blob drawn, encoded, and both checks. */
async function drawBlob({ src, scale, quality, screenScale, blurPx }) {
  const load = async (url) => {
    const img = document.createElement('img');
    img.src = url;
    await img.decode();
    return img;
  };
  const draw = (img, s, blur) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(795.076 * s);
    canvas.height = Math.round(525.538 * s);
    const ctx = canvas.getContext('2d');
    if (blur > 0) ctx.filter = `blur(${blur * s}px)`;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  const maxDiff = (a, b) => {
    const [x, y] = [a, b].map((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data);
    let most = 0;
    // Premultiplied, as the screen shows it: a colour under no alpha is no difference.
    for (let i = 0; i < x.length; i += 4)
      for (let k = 0; k < 4; k++) {
        const pa = k === 3 ? x[i + 3] : (x[i + k] * x[i + 3]) / 255;
        const pb = k === 3 ? y[i + 3] : (y[i + k] * y[i + 3]) / 255;
        most = Math.max(most, Math.abs(pa - pb));
      }
    return Math.round(most * 10) / 10;
  };
  const svg = await load(src);
  const made = draw(svg, scale, blurPx);
  const webp = made.toDataURL('image/webp', quality);
  const decoded = await load(webp);
  return {
    webp: webp.split(',')[1],
    encoded: maxDiff(made, draw(decoded, scale, 0)),
    onScreen: maxDiff(draw(svg, screenScale, blurPx), draw(decoded, screenScale, 0)),
  };
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { name, blurPx } of BLOBS) {
  const svg = readFileSync(new URL(`${name}.svg`, CARDS));
  const { webp, encoded, onScreen } = await page.evaluate(drawBlob, {
    src: `data:image/svg+xml;base64,${svg.toString('base64')}`,
    scale: SCALE,
    quality: QUALITY,
    screenScale: SCREEN_SCALE,
    blurPx,
  });
  const out = new URL(`${name}.webp`, CARDS);
  const bytes = Buffer.from(webp, 'base64');
  writeFileSync(out, bytes);
  console.log(
    `${fileURLToPath(out)}: ${bytes.length} bytes; differs at most ${encoded}/255 encoded, ${onScreen}/255 on screen`,
  );
}
await browser.close();
