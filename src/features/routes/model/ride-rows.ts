/*
 * Where a ride lies on a trip's timeline rows: pure functions over rows, with
 * no geometry (the ride on the line is ride.ts's).
 */

/**
 * The rows a trip lists past its own ends (EndsTimeline's): `before`, above the
 * Start, and `after`, under the End. In a ride's rows (RideRows) they run on
 * from the origin's -1 up, and from the destination's row count down.
 */
export interface RowsBeyond<TRow extends { id: string } = { id: string }> {
  before: readonly TRow[];
  after: readonly TRow[];
}

const NONE: RowsBeyond = { before: [], after: [] };

/** Where a row lies: its index among `rows`, and on past the ends for a row beyond them. */
function positionOf(rows: readonly { id: string }[], beyond: RowsBeyond, id: string) {
  const at = rows.findIndex((r) => r.id === id);
  if (at >= 0) return at;
  const before = beyond.before.findIndex((r) => r.id === id);
  if (before >= 0) return before - beyond.before.length - 1;
  const after = beyond.after.findIndex((r) => r.id === id);
  return after >= 0 ? rows.length + 1 + after : null;
}

/**
 * The rows of a trip's timeline outside its ride: outside the stretch between
 * the start's row and the end's, whichever is above, the rows past its ends
 * too. A null start is the origin; with no end, no ride, and nothing outside
 * it. On the card these rows stand alone, off the rail (timelineRowStates),
 * and the map's dots along them wear the pale.
 */
export function rowsOutsideRide(
  rows: readonly { id: string }[],
  startId: string | null,
  endId: string | null,
  endRow: 'from' | 'to' | null = null,
  isLoop = false,
  beyond: RowsBeyond = NONE,
): Set<string> {
  const ride = rideRows(rows, startId, endId, endRow, isLoop, beyond);
  if (!ride) return new Set();
  // A wrapped ride runs from the start down to the bottom and on from the top
  // to the end: what it leaves out is the rows strictly between the end and the start.
  const isOutside = (at: number | null) =>
    at !== null &&
    (ride.wraps ? at > ride.last && at < ride.first : at < ride.first || at > ride.last);
  const all = [...beyond.before, ...rows, ...beyond.after];
  return new Set(all.filter((r) => isOutside(positionOf(rows, beyond, r.id))).map((r) => r.id));
}

/**
 * The rows of a trip's timeline outside a start picked alone: every row but
 * the start's. With no end there is no ride yet, so the whole trip is drawn
 * on the pale and only the start stands out.
 */
export function rowsOutsideStartAlone(
  rows: readonly { id: string }[],
  startId: string,
): Set<string> {
  return new Set(rows.filter((r) => r.id !== startId).map((r) => r.id));
}

/** A picked ride's rows: the origin is -1, the destination the rows' count. */
export interface RideRows {
  first: number;
  last: number;
  /** A loop's ride from a start down past the tip to an end above it. */
  wraps?: true;
}

/**
 * Where a picked ride lies on a trip's timeline: its first row and its last,
 * whichever of the start and the end is above (an end tapped above the start
 * stays the end, ridden back along the line: rideSpan). -1 is the origin, a
 * start left there, and the rows' count the destination; a row before the
 * Start lies below -1, and one past the End over the count (`beyond`). Null
 * with no end picked — nothing, or a start alone, no ride yet until its end is
 * picked (the owner's Variant3: the Start stands alone, so a start alone does
 * not read as a ride) — or with a pick that is no row of these (another
 * trip's, a moment before it goes): the whole ride. `endRow`, an end row
 * picked with the start kept (rideToEnd): the ride from the start's row to
 * the destination, or to the origin. The one rule the card's rows and the
 * map's pale read (rowsOutsideRide).
 *
 * On a loop (`isLoop`) the rows are what lies between its tip at the top and
 * the tip again at the bottom, and a ride only goes forward, round: an
 * `endRow` of 'from' is the same row as 'to', the tip, and an end above the
 * start wraps — `first` is the start's row, `last` the end's above it, and
 * `wraps` is true: the ride runs from the start to the bottom and on from the
 * top to the end.
 */
export function rideRows(
  rows: readonly { id: string }[],
  startId: string | null,
  endId: string | null,
  endRow: 'from' | 'to' | null = null,
  isLoop = false,
  beyond: RowsBeyond = NONE,
): RideRows | null {
  const startAt = startId === null ? -1 : positionOf(rows, beyond, startId);
  if (startAt === null) return null;
  if (endId === null && (endRow === null || startId === null)) return null;
  const endOfTrip = isLoop || endRow === 'to' ? rows.length : -1;
  const endAt = endId === null ? endOfTrip : positionOf(rows, beyond, endId);
  if (endAt === null) return null;
  if (isLoop && endAt < startAt) return { first: startAt, last: endAt, wraps: true };
  return startAt <= endAt ? { first: startAt, last: endAt } : { first: endAt, last: startAt };
}
