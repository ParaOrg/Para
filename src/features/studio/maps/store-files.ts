import * as z from 'zod/mini';

import type { Spot } from '@/features/routes/search/spot-source';

/** The studio's search files (scripts/search/search-file.mjs builds them), by source. */
export const STORE_FILES = {
  osm: '/data/search/v1/osm.json',
  overture: '/data/search/v1/overture.json',
} as const;

export type StoreSource = keyof typeof STORE_FILES;

/** Where a store comes from, by its id ("osm:12", "overture:7"), for the credit. */
export const sourceOf = (spot: Spot): StoreSource =>
  spot.id.startsWith('overture:') ? 'overture' : 'osm';

/** Each file's place: its name, its category's index in `categories`, and where it is. */
const rowSchema = z.tuple([z.string(), z.number(), z.number(), z.number()]);

export const storeFileSchema = z.looseObject({
  schema: z.literal(1),
  license: z.string(),
  /** "© OpenStreetMap contributors" or "© Overture Maps Foundation". */
  attribution: z.string(),
  categories: z.array(z.string()),
  places: z.array(rowSchema),
});

export type StoreFile = z.infer<typeof storeFileSchema>;
