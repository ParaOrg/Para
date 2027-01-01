import { lineFileSchema } from './line-file-schema';
import { LINES_URL } from './map-file';
import { failedRead, RefusedRead } from './refused';
import type { LineStringGeoJSON } from '../model/geojson-schema';
import { keepLinePass } from '../model/published-pass';

const lines = new Map<string, Promise<LineStringGeoJSON | null>>();

/**
 * A direction's full line, read once a page and shared. Null for a
 * direction with no line; a failure is not kept, so the next light tries
 * again — until then the map keeps the overview, which is the same road. One the server refused
 * for now (refused.ts) is kept for as long as it asked us to wait.
 *
 * The orange stretches the file brings with the line are kept under the line
 * itself (published-pass.ts), and painted only if they were worked out against the
 * index's own hintuans; otherwise, and for a file without them, the map works
 * them out itself (pass-stretches.ts, stretchesPast).
 */
export function fetchLine(id: string): Promise<LineStringGeoJSON | null> {
  let line = lines.get(id);
  if (!line) {
    line = fetch(`${LINES_URL}${encodeURIComponent(id)}.json`, { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) throw failedRead(`${LINES_URL}${id}.json`, res);
        return readLineFile(await res.json(), id);
      })
      .catch((e: unknown) => {
        // A refusal is kept until its wait is over, so nobody asks again before.
        if (e instanceof RefusedRead) setTimeout(() => lines.delete(id), e.waitMs);
        else lines.delete(id);
        throw e;
      });
    lines.set(id, line);
  }
  return line;
}

/**
 * A direction's line file, already fetched, as its line: null for a direction with none. Throws
 * for a file that is not that direction's. For a reader that fetches it another way (the
 * contributor app's).
 */
export function readLineFile(raw: unknown, id: string): LineStringGeoJSON | null {
  const parsed = lineFileSchema.safeParse(raw);
  if (!parsed.success || parsed.data.id !== id) {
    throw new Error(`${LINES_URL}${id}.json is not that direction's line`);
  }
  const file = parsed.data;
  if (!file.shape) return null;
  keepLinePass(file.shape, file);
  return file.shape;
}
