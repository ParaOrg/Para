// A zoom a layer's filter compares with is a whole one. MapLibre reads `['zoom']` in a filter by
// the tile's zoom, a whole number (a z16 tile is drawn up to z17), so a filter's 16.21 acts as 17;
// a layer's minzoom, and a paint value's zoom, take the fraction as it is
// (src/features/routes/map/street-detail-zoom.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/zoom-filters-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// The markers' glyphs are imported as `.svg?raw`, which only Vite reads: here each is empty.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.endsWith('.svg?raw')
      ? { url: 'data:text/javascript,export default "";', shortCircuit: true }
      : next(specifier, context),
});
const { appStyles } = await import('../../scripts/tiles/app-styles.mjs');
const { establishmentLayer } = await import('../../src/features/routes/map/establishments.ts');
const { EXTRA_LAYER } = await import('../../src/features/routes/map/establishment-extra.ts');
const { OVERTURE_LAYER } = await import('../../src/features/routes/map/establishment-overture.ts');
const { LANDMARK_LOOK } = await import('../../src/features/routes/map/landmark-kinds.ts');
const { LANDMARK_LAYER } = await import('../../src/features/routes/map/landmark-markers.ts');
const { TERMINAL_LAYER } = await import('../../src/features/routes/map/terminal-markers.ts');

const COMPARISONS = new Set(['<', '<=', '>', '>=', '==', '!=']);
const isZoom = (value) => Array.isArray(value) && value.length === 1 && value[0] === 'zoom';

/** Every number a filter compares the zoom with, or steps the zoom at. */
function zoomsIn(expression, found = []) {
  if (!Array.isArray(expression)) return found;
  const [op, a, b] = expression;
  if (COMPARISONS.has(op) && expression.length === 3) {
    if (isZoom(a) && typeof b === 'number') found.push(b);
    if (isZoom(b) && typeof a === 'number') found.push(a);
  }
  if (op === 'step' && isZoom(a)) {
    for (let i = 3; i < expression.length; i += 2) {
      if (typeof expression[i] === 'number') found.push(expression[i]);
    }
  }
  for (const item of expression) zoomsIn(item, found);
  return found;
}

const FIXTURE_STYLES = fileURLToPath(new URL('./fixtures/basemap-styles/', import.meta.url));

test("every zoom a filter compares with is whole: the designs as drawn, and the map's own places", () => {
  const layers = [
    ...Object.values(appStyles(FIXTURE_STYLES)).flatMap((style) => style.layers),
    ...[0, 1, 2, 3].map(establishmentLayer),
    EXTRA_LAYER,
    OVERTURE_LAYER,
    LANDMARK_LAYER,
    TERMINAL_LAYER,
  ];
  for (const layer of layers) {
    for (const zoom of zoomsIn(layer.filter)) {
      assert.ok(Number.isInteger(zoom), `${layer.id}'s filter compares the zoom with ${zoom}`);
    }
  }
});

test("a landmark gives way on a whole zoom: its layer's filter compares the zoom with it", () => {
  for (const [kind, look] of Object.entries(LANDMARK_LOOK)) {
    assert.ok(Number.isInteger(look.untilZoom), `${kind} gives way at ${look.untilZoom}`);
  }
});

test('the check finds a fractional zoom where one is', () => {
  assert.deepEqual(
    zoomsIn(['all', ['>=', ['zoom'], 16.21], ['step', ['zoom'], 0, 15, 1]]),
    [16.21, 15],
  );
});
