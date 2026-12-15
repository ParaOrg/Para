import {
  areaIndexSchema,
  areaOutlineSchema,
  type Area,
  type AreaOutlineGeometry,
} from './area-file-schema';

/** Where the area files are served (scripts/areas/build.sh writes them to public/data/). */
export const AREA_FILES_URL = '/data/areas/v1/';

export interface AreaIndexRead {
  /** Every city, municipality and barangay, as the index has them. */
  areas: Area[];
  /** The credit the data's licence asks to be shown beside it: "© OpenStreetMap contributors". */
  attribution: string;
}

let read: Promise<AreaIndexRead> | null = null;

/** The JSON at `url`, or a failure naming it. */
async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/**
 * The area index, read once a page and shared. Loaded by area search on its first keystroke,
 * never by the page itself: this module is a chunk of its own, as fetch-landmarks.ts is. A failure
 * is not kept, so the next try asks again.
 */
export function fetchAreaIndex(): Promise<AreaIndexRead> {
  read ??= fetchJson(`${AREA_FILES_URL}index.json`)
    .then((json) => {
      const file = areaIndexSchema.parse(json);
      return { areas: file.areas, attribution: file.attribution };
    })
    .catch((error: unknown) => {
      read = null;
      throw error;
    });
  return read;
}

/** One area's outline, read when the area is picked: `id` is the index's, so the file is there. */
export async function fetchAreaOutline(id: string): Promise<AreaOutlineGeometry> {
  const file = areaOutlineSchema.parse(await fetchJson(`${AREA_FILES_URL}${id}.json`));
  return file.geometry;
}
