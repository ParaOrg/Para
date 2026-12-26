import { indexSchema, type Index } from '@/features/routes/published/index-schema';
import { MAP_FILE_URL } from '@/features/routes/published/map-file';

/** The published map itself could not be read, whatever the database answered. */
export class PublishedMapError extends Error {}

/** The published map as it is now, past any copy the browser keeps. */
export async function fetchPublishedIndex(): Promise<Index> {
  try {
    const response = await fetch(MAP_FILE_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Published map could not be read (${response.status}).`);
    return indexSchema.parse(await response.json());
  } catch (cause) {
    throw new PublishedMapError('The published map could not be read.', { cause });
  }
}
