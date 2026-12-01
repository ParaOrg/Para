// Where a tap adds a route's point (src/features/studio/drawing/tap-point.ts): inside a
// hotspot's box up to MAX_CENTRED_M across, a hintuan's or a terminal's, at the box's centre, a
// point inside it however it bends (src/features/routes/geo/box-centre.ts, boxCentre); inside a
// longer box, or outside every box, where it landed. Where boxes overlap, the smallest holds the
// tap, so a hintuan drawn inside a terminal keeps its own centre. Only a point a snapped stretch
// meets goes there: a tap at the line's end in Snap, not in Draw (placedAt); a tap on the line
// when the stretch tapped is snapped, whatever the toolbar (insertedAt); a point dragged and
// dropped when a stretch beside it is snapped, and a one-point line's by the toolbar (droppedAt).
// Never while tracing a hotspot.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tap-point-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxCentre, ringCentroid } from '../../src/features/routes/geo/box-centre.ts';
import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import {
  droppedAt,
  insertedAt,
  MAX_CENTRED_M,
  placedAt,
  tapPoint,
} from '../../src/features/studio/drawing/tap-point.ts';
import { M_PER_DEG } from '../../src/shared/utils/geo.ts';

/** A hotspot as the drawing reads it: its kind, and its box as GeoJSON closes it. */
const hotspot = (kind, ring) => ({
  kind,
  area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
});

/** A box west to east and south to north, its corners anticlockwise. */
const rect = ([w, s], [e, n]) => [
  [w, s],
  [e, s],
  [e, n],
  [w, n],
];

/** A box `widthM` east-west by `heightM` north-south, its south-west corner at `sw`. */
const rectM = (sw, widthM, heightM) => {
  const lngScale = Math.cos((sw[1] * Math.PI) / 180);
  return rect(sw, [sw[0] + widthM / (M_PER_DEG * lngScale), sw[1] + heightM / M_PER_DEG]);
};

const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

// About 10 m by 8 m on Quirino Highway's roadside.
const hintuanRing = rect([121.040123, 14.700456], [121.040215, 14.700528]);
const hintuan = hotspot('hintuan', hintuanRing);
// About 48 m by 40 m, some way east.
const terminalRing = rect([121.05, 14.7], [121.05045, 14.70036]);
const terminal = hotspot('terminal', terminalRing);
const terminalCentre = [121.050225, 14.70018];

test('a tap inside a hintuan adds its point at the box centre', () => {
  const placed = tapPoint([121.04014, 14.70047], [hintuan, terminal]);
  assert.deepEqual(placed, ringCentroid(hintuanRing));
});

test('a tap inside a terminal adds its point at the box centre', () => {
  assert.ok(near(tapPoint([121.0504, 14.7003], [hintuan, terminal]), terminalCentre));
});

test('a tap outside every box is left where it landed, the very array', () => {
  const tap = [121.045, 14.7003];
  assert.equal(tapPoint(tap, [hintuan, terminal]), tap);
  assert.equal(tapPoint(tap, []), tap);
});

test('a tap on a box edge counts as inside, as a line on its kerb passes it', () => {
  assert.ok(near(tapPoint([121.05, 14.7002], [terminal]), terminalCentre));
});

test('a hotspot with no box (a legacy point-only row) takes no tap', () => {
  const tap = [121.0502, 14.7002];
  assert.equal(tapPoint(tap, [{ kind: 'hintuan', area: null }]), tap);
});

// A long, thin hintuan drawn inside the terminal, reaching toward its middle: a tap at the
// hintuan's west end is nearer the terminal's centre than its own, yet it is the hintuan's.
const strip = rect([121.05023, 14.7001], [121.05043, 14.70013]);
const nested = hotspot('hintuan', strip);

test('overlapping boxes: the smallest holds the tap, whichever comes first', () => {
  const tap = [121.050235, 14.700115];
  const own = ringCentroid(strip);
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(gap(tap, terminalCentre) < gap(tap, own), 'nearer the terminal centre');
  assert.deepEqual(tapPoint(tap, [terminal, nested]), own);
  assert.deepEqual(tapPoint(tap, [nested, terminal]), own);
  // Outside the hintuan but inside the terminal, the terminal's centre.
  assert.ok(near(tapPoint([121.0501, 14.7003], [nested, terminal]), terminalCentre));
});

// A U, open to the north: its centroid falls in the gap between its arms.
const u = [
  [121.0, 14.6],
  [121.0003, 14.6],
  [121.0003, 14.6003],
  [121.0002, 14.6003],
  [121.0002, 14.6001],
  [121.0001, 14.6001],
  [121.0001, 14.6003],
  [121.0, 14.6003],
];

test('a concave box whose centroid lies outside it places the point inside it', () => {
  assert.ok(!pointInRing(ringCentroid(u), u), 'the U leaves its centroid in the gap');
  const placed = tapPoint([121.00005, 14.60025], [hotspot('terminal', u)]);
  assert.deepEqual(placed, boxCentre(u));
  assert.ok(pointInRing(placed, u), `${placed} is inside the U`);
  // The gap between the arms is no part of the box: a tap there stays.
  const gap = [121.00015, 14.60025];
  assert.equal(tapPoint(gap, [hotspot('terminal', u)]), gap);
});

// ------------------------------------------------------------ long boxes

const SW = [121.06, 14.58];

test('a long strip, as TM. Kalaw is (about 593 m by 30 m), keeps the tap where it landed', () => {
  const kalaw = hotspot('hintuan', rectM(SW, 593, 30));
  const tap = [SW[0] + 0.0004, SW[1] + 0.0001];
  assert.ok(pointInRing(tap, rectM(SW, 593, 30)), 'the tap is inside the strip');
  assert.equal(tapPoint(tap, [kalaw]), tap);
  // North-south, as Remedios runs (about 422 m by 28 m): the same.
  const remedios = hotspot('hintuan', rectM(SW, 28, 422));
  const along = [SW[0] + 0.0001, SW[1] + 0.003];
  assert.ok(pointInRing(along, rectM(SW, 28, 422)), 'the tap is inside the strip');
  assert.equal(tapPoint(along, [remedios]), along);
});

test('a 50 m box moves the tap to its centre', () => {
  const ring = rectM(SW, 50, 50);
  const tap = [SW[0] + 0.0001, SW[1] + 0.0001];
  assert.deepEqual(tapPoint(tap, [hotspot('terminal', ring)]), ringCentroid(ring));
});

test('the limit is the longer side: just under it moves the tap, just over keeps it', () => {
  assert.equal(MAX_CENTRED_M, 60);
  const under = rectM(SW, 59, 12);
  const over = rectM(SW, 12, 61);
  const tap = [SW[0] + 0.00005, SW[1] + 0.00005];
  assert.ok(pointInRing(tap, under) && pointInRing(tap, over), 'the tap is inside both');
  assert.deepEqual(tapPoint(tap, [hotspot('hintuan', under)]), ringCentroid(under));
  assert.equal(tapPoint(tap, [hotspot('hintuan', over)]), tap);
  // 59.9 m: still under, by a tenth of a metre.
  const edge = rectM(SW, 59.9, 12);
  assert.ok(pointInRing(tap, edge));
  assert.deepEqual(tapPoint(tap, [hotspot('hintuan', edge)]), ringCentroid(edge));
});

test('a small box inside a long one still takes its taps; the rest of the long one keeps them', () => {
  const kalaw = hotspot('hintuan', rectM(SW, 593, 30));
  const small = rectM([SW[0] + 0.002, SW[1] + 0.00005], 10, 8);
  const inSmall = [SW[0] + 0.00203, SW[1] + 0.00008];
  assert.deepEqual(tapPoint(inSmall, [kalaw, hotspot('hintuan', small)]), ringCentroid(small));
  const elsewhere = [SW[0] + 0.004, SW[1] + 0.0001];
  assert.ok(pointInRing(inSmall, small) && pointInRing(elsewhere, rectM(SW, 593, 30)));
  assert.equal(tapPoint(elsewhere, [kalaw, hotspot('hintuan', small)]), elsewhere);
});

// ------------------------------------------------------------ taps and drops

/**
 * The drawing's refs as placedAt and droppedAt read them: the area being traced, if any, the
 * hotspots, and whether the toolbar is in Draw (freehand) rather than Snap.
 */
const refsOf = (hotspots, { area = null, isFreehand = false } = {}) => ({
  area: { current: area },
  hotspots: { current: () => hotspots },
  freehand: { current: isFreehand },
});

const box = rectM(SW, 40, 40);
const inBox = [SW[0] + 0.0001, SW[1] + 0.0001];
const inBoxEvent = { lng: inBox[0], lat: inBox[1] };

test('a tap in Snap inside a box adds its point at the centre', () => {
  assert.deepEqual(placedAt(refsOf([hotspot('hintuan', box)]), inBoxEvent), ringCentroid(box));
});

test('a tap in Draw inside a box adds its point exactly where it landed', () => {
  const refs = refsOf([hotspot('hintuan', box)], { isFreehand: true });
  assert.deepEqual(placedAt(refs, inBoxEvent), inBox);
});

test('a hotspot corner tapped inside a box stays where it landed, in Snap too', () => {
  const refs = refsOf([hotspot('hintuan', box)], { area: { kind: 'hintuan', hotspotId: null } });
  assert.deepEqual(placedAt(refs, inBoxEvent), inBox);
});

/** The refs insertedAt reads, the line's stretches in `modes`, one per gap; Snap unless told. */
const lineOf = (modes, options) => ({
  ...refsOf([hotspot('hintuan', box)], options),
  segments: { current: modes.map((snap) => ({ snap, coordinates: [] })) },
});

test('a tap on a straight stretch inside a box inserts its point where it landed, in Snap too', () => {
  assert.deepEqual(insertedAt(lineOf(['snapped', 'freehand']), 1, inBoxEvent), inBox);
});

test('a tap on a snapped stretch inside a box inserts its point at the centre, in Draw too', () => {
  const refs = lineOf(['freehand', 'snapped'], { isFreehand: true });
  assert.deepEqual(insertedAt(refs, 1, inBoxEvent), ringCentroid(box));
});

test('a hotspot edge tapped inside a box inserts its corner where it landed', () => {
  const refs = lineOf(['snapped'], { area: { kind: 'terminal', hotspotId: null } });
  assert.deepEqual(insertedAt(refs, 0, inBoxEvent), inBox);
});

test('a point dropped inside a box under 60 m, beside a snapped stretch, goes to its centre', () => {
  const refs = refsOf([hotspot('hintuan', box)]);
  assert.deepEqual(droppedAt(refs, inBox, ['snapped', 'snapped']), ringCentroid(box));
});

test('a point dropped between two straight stretches stays where it was dropped', () => {
  const refs = refsOf([hotspot('hintuan', box)]);
  assert.equal(droppedAt(refs, inBox, ['freehand', 'freehand']), null);
});

test('one snapped stretch beside a dropped point is enough to centre it, either side', () => {
  const refs = refsOf([hotspot('hintuan', box)]);
  assert.deepEqual(droppedAt(refs, inBox, ['snapped', 'freehand']), ringCentroid(box));
  assert.deepEqual(droppedAt(refs, inBox, ['freehand', 'snapped']), ringCentroid(box));
});

test('a drop follows the stretches beside it, not the toolbar', () => {
  const inDraw = refsOf([hotspot('hintuan', box)], { isFreehand: true });
  assert.deepEqual(droppedAt(inDraw, inBox, ['snapped', 'snapped']), ringCentroid(box));
  const inSnap = refsOf([hotspot('hintuan', box)]);
  assert.equal(droppedAt(inSnap, inBox, ['freehand', 'freehand']), null);
});

test('an end point goes by its one stretch: centred if it is snapped, kept if it is straight', () => {
  const refs = refsOf([hotspot('hintuan', box)]);
  assert.deepEqual(droppedAt(refs, inBox, [undefined, 'snapped']), ringCentroid(box));
  assert.deepEqual(droppedAt(refs, inBox, ['snapped', undefined]), ringCentroid(box));
  assert.equal(droppedAt(refs, inBox, [undefined, 'freehand']), null);
  assert.equal(droppedAt(refs, inBox, ['freehand', undefined]), null);
});

test("a one-point line's point, with no stretch yet, goes by the toolbar: Snap centres, Draw keeps", () => {
  const none = [undefined, undefined];
  assert.deepEqual(droppedAt(refsOf([hotspot('hintuan', box)]), inBox, none), ringCentroid(box));
  const inDraw = refsOf([hotspot('hintuan', box)], { isFreehand: true });
  assert.equal(droppedAt(inDraw, inBox, none), null);
});

test('a point dropped outside every box, or in one over 60 m, stays where it was dropped', () => {
  const snapped = ['snapped', 'snapped'];
  assert.equal(droppedAt(refsOf([hintuan, terminal]), [121.045, 14.7002], snapped), null);
  assert.equal(droppedAt(refsOf([]), [121.045, 14.7002], snapped), null);
  const over = hotspot('terminal', rectM(SW, 89, 40));
  assert.equal(droppedAt(refsOf([over]), inBox, snapped), null);
});

test('a hotspot corner dropped inside a box stays where it was dropped', () => {
  const refs = refsOf([hotspot('hintuan', box)], { area: { kind: 'hintuan', hotspotId: null } });
  assert.equal(droppedAt(refs, inBox, [undefined, undefined]), null);
});

test('a drop while no hotspots have loaded stays where it was dropped', () => {
  const refs = {
    area: { current: null },
    hotspots: { current: undefined },
    freehand: { current: false },
  };
  assert.equal(droppedAt(refs, inBox, ['snapped', 'snapped']), null);
});
