import { ACROSS, STRIPE_STOPS, footprint, laneCentre, type StripeLivery } from './stripe-paint';

/*
 * Where a stripe sits across its road, packed (CONTEXT.md, Lane): the stripes of the modes that run
 * a stretch side by side, centred on the road, in the order across it (ACROSS), with no empty lane.
 * A stretch's place comes from the direction's line file (model/stripe-breaks.ts): one bit a mode,
 * bit i for ACROSS[i], times the side of the road it is read from. Loaded only by the stripes'
 * chunk.
 */

/** Whether `place` names `livery`. */
const names = (place: number, livery: StripeLivery): boolean =>
  ((Math.abs(place) >> ACROSS.indexOf(livery)) & 1) === 1;

/**
 * How far `livery`'s stripe sits off the road's centre, in px to the right of the drawing way, on
 * a stretch whose place is `place`: the footprints of the stripes left of it and the gaps between,
 * from the left edge of the set, which is centred. Its own mode is always in the set.
 */
export function packedCentre(
  place: number,
  livery: StripeLivery,
  width: number,
  gap: number,
): number {
  const set = ACROSS.filter((l) => l === livery || names(place, l));
  const total = set.reduce((sum, l) => sum + footprint(l, width), 0) + gap * (set.length - 1);
  const left = set
    .slice(0, set.indexOf(livery))
    .reduce((sum, l) => sum + footprint(l, width) + gap, 0);
  const centre = -total / 2 + left + footprint(livery, width) / 2;
  return place < 0 ? -centre : centre;
}

/**
 * A stripe's offset at each of STRIPE_STOPS, in order: packed by `place`, or with none (a line
 * file from before the breaks, or a line still its overview) in its fixed lane times its side.
 */
export function offsetsAtStops(livery: StripeLivery, place: number | null, side: number): number[] {
  return STRIPE_STOPS.map(([, width, gap]) =>
    place === null
      ? laneCentre(livery, width, gap) * side
      : packedCentre(place, livery, width, gap),
  );
}

/** A piece's offset at `zoom`, from its offsets at the stops: linear between, flat outside. */
export function offsetAt(offsets: readonly number[], zoom: number): number {
  const index = STRIPE_STOPS.findIndex(([z]) => zoom <= z);
  if (index === 0) return offsets[0] ?? 0;
  if (index < 0) return offsets[offsets.length - 1] ?? 0;
  const [low, high] = [STRIPE_STOPS[index - 1], STRIPE_STOPS[index]];
  const [from, to] = [offsets[index - 1], offsets[index]];
  if (!low || !high || from === undefined || to === undefined) return 0;
  return from + ((zoom - low[0]) / (high[0] - low[0])) * (to - from);
}
