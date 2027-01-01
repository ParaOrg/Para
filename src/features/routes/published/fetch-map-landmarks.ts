import { mapLandmarkFileSchema, type MapLandmarkFile } from './map-landmark-file-schema';
import { fetchPatiently } from './refused';

/** Where the map's landmarks file is served (scripts/landmarks/build.sh writes it to public/data/). */
export const MAP_LANDMARK_FILE_URL = '/data/map-landmarks.v1.json';

let read: Promise<MapLandmarkFile> | null = null;

/**
 * The big places the map names at city zoom (scripts/map-landmarks/), read once a page and
 * shared. Loaded with the layer that draws them, never by the page itself. The offline worker
 * keeps the file once read. A failure is not kept, so the next try asks again.
 */
export function fetchMapLandmarks(): Promise<MapLandmarkFile> {
  read ??= fetchPatiently(MAP_LANDMARK_FILE_URL)
    .then(async (response) => {
      if (!response.ok) throw new Error(`${MAP_LANDMARK_FILE_URL}: HTTP ${response.status}`);
      return mapLandmarkFileSchema.parse(await response.json());
    })
    .catch((error: unknown) => {
      read = null;
      throw error;
    });
  return read;
}
