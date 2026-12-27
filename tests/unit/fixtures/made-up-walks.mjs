// Made-up lines and the boxes beside them, for checking a fast walk against a slow one that states
// the rule. The same seed makes the same pairs every run, so a failure can be run again.

const M_PER_DEG = 111_194.9;
const [LNG, LAT] = [121.05, 14.73];

/** Metres east and north of a corner of Tala, as lng/lat. */
const at = ([east, north]) => [
  LNG + east / (M_PER_DEG * Math.cos((LAT * Math.PI) / 180)),
  LAT + north / M_PER_DEG,
];

/** Numbers from 0 to 1, the same ones for the same seed, and a choice from a list by them. */
export function seeded(seed) {
  let last = seed;
  // Math.imul keeps every bit of a product past 2 ** 53, or the numbers soon come round again.
  const rand = () => (last = (Math.imul(last, 1103515245) + 12345) & 0x7fffffff) / 2 ** 31;
  return { rand, pick: (xs) => xs[Math.floor(rand() * xs.length)] };
}

/** A road in metres: mostly a point every 20 to 30 m, with points repeated, long gaps and turns back. */
function road({ rand, pick }) {
  const points = [[0, 0]];
  let heading = rand() * 2 * Math.PI;
  // Around 16 and 32 segments a walk goes from one run of the line to the next (line-index.ts).
  const count = pick([2, 3, 6, 16, 17, 18, 33, 34, 60]);
  while (points.length < count) {
    const [x, y] = points[points.length - 1];
    const roll = rand();
    if (roll < 0.05) points.push([x, y]);
    else {
      const metres = roll < 0.15 ? 150 : 20 + rand() * 10;
      heading += roll > 0.97 ? Math.PI : (rand() - 0.5) * 0.6;
      points.push([x + metres * Math.cos(heading), y + metres * Math.sin(heading)]);
    }
  }
  return points;
}

/** A box beside one of the road's segments, its near edge `gap` metres from it: under 0, across it. */
function boxBeside(points, { rand, pick }) {
  const i = pick([1, points.length - 1, 1 + Math.floor(rand() * (points.length - 1))]);
  const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
  const heading = Math.atan2(by - ay, bx - ax);
  // Past the segment's ends too, where only the line's last point comes near.
  const along = -0.3 + rand() * 1.6;
  const gap = pick([-8, -1, 0, 4.9, 5.1, 6.5, 12, 19.9, 20.1, 60]);
  const [half, deep] = [2 + rand() * 25, 6 + rand() * 30];
  const place = (alongM, awayM) => {
    const [x, y] = [ax + (bx - ax) * along, ay + (by - ay) * along];
    return at([
      x + alongM * Math.cos(heading) - awayM * Math.sin(heading),
      y + alongM * Math.sin(heading) + awayM * Math.cos(heading),
    ]);
  };
  const ring = [
    place(-half, gap),
    place(half, gap),
    place(half, gap + deep),
    place(-half, gap + deep),
  ];
  // A notch in the near edge on some: the line goes in, out and in again.
  if (rand() < 0.3) ring.splice(1, 0, place(-half / 3, gap), place(0, gap + deep / 2));
  return ring;
}

/** `lines` made-up lines with `boxes` boxes each: `{ line, ring }`, the line one array for all its boxes. */
export function madeUpPairs({ seed, lines, boxes }) {
  const random = seeded(seed);
  return Array.from({ length: lines }, () => {
    const points = road(random);
    const line = points.map(at);
    return Array.from({ length: boxes }, () => ({ line, ring: boxBeside(points, random) }));
  }).flat();
}
