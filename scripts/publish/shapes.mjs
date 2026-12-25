import { lineLength } from '../../src/shared/utils/geo.ts';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';
import { MAP_FILE_SCHEMA } from '../../src/features/routes/published/map-file.ts';
import { BUSWAY, EVERY_LINE, FERRY, withoutLines } from './without-lines.mjs';

/** The data's licence, written into the file itself. See README.md, "Data and licence". */
export const LICENSE = 'ODbL-1.0';
export const ATTRIBUTION =
  'Route data © Para contributors, ODbL (https://opendatacommons.org/licenses/odbl/1-0/). ' +
  'Derived from OpenStreetMap, © OpenStreetMap contributors.';

/** The old index's shape, before the train lines: fixed. */
export const INDEX_V2_SCHEMA = 2;
/** The index with the trains but not the ferry: fixed. */
export const INDEX_V3_SCHEMA = 3;
/** The index with every line but no loops: fixed. */
export const INDEX_V4_SCHEMA = 4;
/** The index with every line but the EDSA Carousel, loops in: fixed. */
export const INDEX_V5_SCHEMA = 5;
/** The index the app reads now, the EDSA Carousel in: its own MAP_FILE_SCHEMA. */
export const INDEX_V6_SCHEMA = MAP_FILE_SCHEMA;

/** Says why a file cannot be published. The publish prints it and stops. */
export class ShapeError extends Error {}

/** Whether a published direction belongs to a loop. Judged on the row as the publish builds it, not on the reader's schema, which now accepts a loop. */
export function isLoopRow(v) {
  return (
    v.route?.is_loop === true || v.route?.head_stop_id == null || v.route?.tail_stop_id == null
  );
}

/**
 * The map without its loops: every direction of a loop and every link to
 * one, for the shapes an app installed before loops reads
 * (src/features/routes/published/map-file.ts). Its schema rejects a route
 * with no ends, and refuses the whole index for one. The stops stay: the
 * line files' orange stretches are keyed by every hotspot in the index, and
 * a terminal box a loop uses is a place on the map either way. Same shape of
 * answer as withoutLines.
 */
export function withoutLoops({ variants, stops, links }) {
  const directionIds = new Set(variants.filter(isLoopRow).map((v) => v.id));
  return {
    variants: variants.filter((v) => !directionIds.has(v.id)),
    stops,
    links: links.filter((l) => !directionIds.has(l.route_variant_id)),
    ids: { variants: directionIds, stops: new Set() },
  };
}

/** Whether a published direction or stop is the EDSA Carousel's, which shapes 1 to 5 never hold (BUSWAY). */
const isBuswayRow = (row) =>
  BUSWAY.modes.includes(row.route?.mode) || BUSWAY.lines.includes(row.line);

/** A stop without its bound and its entrances (ADR 0021), which only shape 6 carries. */
const withoutBounds = ({ bound, entry_points, ...stop }) => stop;

/**
 * Every shape's rows from the whole map: shape 6 all of it, shape 5 without the EDSA Carousel
 * (BUSWAY) and the boxes' bounds and entrances (withoutBounds), shape 4 without the loops too. Throws if any of shapes 1 to 4 would still hold a loop,
 * or any of shapes 1 to 5 the Carousel: an installed app reading one would refuse the whole map
 * (the same row, in a file it has no schema for).
 */
export function shapesOf(all) {
  const v5 = withoutLines({ ...all, stops: all.stops.map(withoutBounds) }, BUSWAY);
  const v4 = withoutLoops(v5);
  const v3 = withoutLines(v4, FERRY);
  const old = withoutLines(v4, EVERY_LINE);
  for (const [name, rows, hasLoops] of [
    ['shape 5', v5, true],
    ['shape 4', v4, false],
    ['shape 3', v3, false],
    ['shape 2', old, false],
  ]) {
    const leaked = hasLoops ? [] : rows.variants.filter(isLoopRow);
    if (leaked.length) {
      throw new ShapeError(
        `FAIL  ${name} would hold ${leaked.length} loop direction(s) (${leaked[0].id}): an installed app would refuse the whole map. Not publishing.`,
      );
    }
    const carousel = [...rows.variants, ...rows.stops].filter(isBuswayRow);
    if (carousel.length) {
      throw new ShapeError(
        `FAIL  ${name} would hold ${carousel.length} EDSA Carousel row(s) (${carousel[0].id}): an installed app would refuse the whole map. Not publishing.`,
      );
    }
  }
  return { v6: all, v5, v4, v3, old };
}

/**
 * The index's rows: each line's overview in place of the line, under its own
 * key — the reader knows an overview when it sees one. A direction's lane
 * side (lane-sides.mjs) goes last, and only on one off the centre lane: it is
 * worked out across the whole map, as its length is from its whole line, and
 * every other row stays byte for byte what it was.
 */
export function indexRowsOf(rows, { overviews, boardsOf, laneSides }) {
  return {
    variants: rows.variants.map(({ shape, ...v }) => {
      const { route, ...rest } = v;
      // Its signboards only when it has some: a direction without keeps the shape it had.
      const signboards = boardsOf.get(v.id);
      const laneSide = laneSides?.get(v.id);
      return {
        ...rest,
        overview: overviews.get(v.id) ?? null,
        metres: shape ? Math.round(lineLength(shape.coordinates) * 100) / 100 : null,
        ...(signboards ? { signboards } : {}),
        route,
        ...(laneSide ? { lane_side: laneSide } : {}),
      };
    }),
    stops: rows.stops,
    links: rows.links,
  };
}

/**
 * A file's text. The terms travel inside each file, so no copy can arrive
 * without them. Read back as the app reads it (index-schema.ts) before it
 * is written: a file the reader would refuse is never published.
 */
export function stampFile(schema, publishedAt, rows) {
  const file = {
    schema,
    published_at: publishedAt,
    license: LICENSE,
    attribution: ATTRIBUTION,
    ...rows,
  };
  const read = indexSchema.safeParse(file);
  if (!read.success) {
    const [issue] = read.error.issues;
    throw new ShapeError(
      `FAIL  shape ${schema}: not an index the app reads: ${issue.path.join('.')} ${issue.message}`,
    );
  }
  return JSON.stringify(file) + '\n';
}

/**
 * Every file's text, all built before any is written, so a failure in a
 * later shape leaves the earlier files as they were.
 */
export function buildFiles(all, publishedAt, indexContext) {
  const { v6, v5, v4, v3, old } = shapesOf(all);
  const revisions = indexContext?.sourceRevisions
    ? { source_revisions: indexContext.sourceRevisions }
    : {};
  return {
    left: { v5, v4, v3, old },
    v2: stampFile(INDEX_V2_SCHEMA, publishedAt, indexRowsOf(old, indexContext)),
    v3: stampFile(INDEX_V3_SCHEMA, publishedAt, indexRowsOf(v3, indexContext)),
    v4: stampFile(INDEX_V4_SCHEMA, publishedAt, indexRowsOf(v4, indexContext)),
    v5: stampFile(INDEX_V5_SCHEMA, publishedAt, { ...indexRowsOf(v5, indexContext), ...revisions }),
    v6: stampFile(INDEX_V6_SCHEMA, publishedAt, { ...indexRowsOf(v6, indexContext), ...revisions }),
  };
}
