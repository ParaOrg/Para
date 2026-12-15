// The basemap styles as the app can draw them, for the far-out tiles' lightening: each style the
// tiles server serves, also dressed by the app's own code (Monochrome's and Colour's additions,
// Monochrome's names in their label tiers, the place icons). The dressing is the app's TypeScript,
// so a script importing this runs under
// `node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BASEMAPS, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { withEstablishments } from '../../src/features/routes/map/establishments.ts';
import { loadNameTiers } from '../../src/features/routes/map/name-tiers-loader.ts';

// The names' tiers are a chunk of their own the page fetches beside its style: in, they dress
// Monochrome here as they do on the map (styleToDraw).
await loadNameTiers();

/** Every style the app can draw from the served styles in `stylesDir` (`<id>.json`), by name. */
export function appStyles(stylesDir) {
  const styles = {};
  for (const basemap of BASEMAPS) {
    const raw = JSON.parse(readFileSync(join(stylesDir, `${basemap.id}.json`), 'utf8'));
    const drawn = styleToDraw(basemap, structuredClone(raw), true);
    styles[`${basemap.id} as served`] = raw;
    styles[`${basemap.id} as drawn`] = drawn;
    styles[`${basemap.id} with place icons`] = withEstablishments(drawn);
  }
  return styles;
}
