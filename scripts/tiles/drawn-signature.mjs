// Keeps drawn-signature.json, the fingerprint of what the app's styles draw from the tiles, in step
// with the app's own style code. The far-out tiles keep only what the styles draw (lighten.mjs), so
// a change to the app's dressing that draws or reads something new needs the tiles rebuilt: the
// unit check fails until this file is rewritten, and committing it under scripts/tiles/ rebuilds
// the tiles (tiles.yml). Reads the styles as committed in tests/unit/fixtures/basemap-styles.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs \
//     scripts/tiles/drawn-signature.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';

import { appStyles } from './app-styles.mjs';
import { drawnSignature } from './drawn-data.mjs';

const ROOT = new URL('../../', import.meta.url);
export const SIGNATURE_FILE = new URL('scripts/tiles/drawn-signature.json', ROOT);
export const FIXTURE_STYLES = new URL('tests/unit/fixtures/basemap-styles/', ROOT).pathname;

/** The signature the app's code gives the committed styles today. */
export function currentSignature() {
  return drawnSignature(appStyles(FIXTURE_STYLES));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const now = `${JSON.stringify(currentSignature(), null, 2)}\n`;
  if (process.argv.includes('--write')) {
    writeFileSync(SIGNATURE_FILE, now);
    console.log(`Wrote ${SIGNATURE_FILE.pathname}`);
  } else {
    const kept = readFileSync(SIGNATURE_FILE, 'utf8');
    console.log(
      kept === now ? 'drawn-signature.json is current.' : 'drawn-signature.json is stale.',
    );
  }
}
