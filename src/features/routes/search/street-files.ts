import * as z from 'zod/mini';

/*
 * Place search's street files (scripts/search/streets.mjs builds them from OpenStreetMap): an
 * index, and the streets split into small files by the first two letters of each word of their
 * names (street-names.ts), so a search reads only the file its query needs.
 */

export const STREET_DIRECTORY = '/data/search/v1/streets';

/** A file's key: two letters or digits, and its file's name. */
const keySchema = z.string().check(z.regex(/^[a-z0-9]{2}$/));

export const streetIndexSchema = z.looseObject({
  schema: z.literal(1),
  license: z.string(),
  /** "© OpenStreetMap contributors", shown beside any street listed. */
  attribution: z.string(),
  /** The files there are: a key with none holds no street. */
  keys: z.array(keySchema),
});
export type StreetIndex = z.infer<typeof streetIndexSchema>;

/**
 * One street: its first way's id, its name, how big a road it is (0 for a motorway to a secondary
 * road, 1 a tertiary, 2 any other), its city's and its barangay's index in `places` (-1: none), its
 * box (west, south, east, north), the point on it nearest its middle, and its other names, if any.
 */
const streetRowSchema = z.tuple(
  [
    z.string(),
    z.string().check(z.minLength(1)),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
  ],
  z.array(z.string()),
);
export type StreetRow = z.infer<typeof streetRowSchema>;

export const streetFileSchema = z.looseObject({
  schema: z.literal(1),
  attribution: z.string(),
  /** The cities, municipalities and barangays the streets name, each once. */
  places: z.array(z.string()),
  streets: z.array(streetRowSchema),
});
export type StreetFile = z.infer<typeof streetFileSchema>;

/** Where the street files come from: the files themselves, or a stand-in (stories, checks). */
export interface StreetLoaders {
  index: () => Promise<StreetIndex>;
  file: (key: string) => Promise<StreetFile>;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

/** The street files as place search reads them, each checked as it comes in. */
export const STREET_FILES: StreetLoaders = {
  index: async () => streetIndexSchema.parse(await fetchJson(`${STREET_DIRECTORY}/index.json`)),
  file: async (key) => streetFileSchema.parse(await fetchJson(`${STREET_DIRECTORY}/${key}.json`)),
};
