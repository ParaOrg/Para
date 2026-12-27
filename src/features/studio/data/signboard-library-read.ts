import * as z from 'zod/mini';

import { parsed, readAll, type Page } from './read-all';
import { signboardUrl } from './signboards';
import { requireSupabase } from './supabase';

/** A signboard as the studio's library keeps it: one picture, once (ADR 0022). */
export interface Signboard {
  id: string;
  name: string;
  /** The file switching it on lists. */
  fileName: string;
  /** Every file that holds its picture, `fileName` first: a direction with any of them shows it. */
  fileNames: readonly string[];
  /** Its picture's address. */
  src: string;
  /** What makes a picture the same one (signboard-fingerprint.ts). */
  fingerprint: string;
  hotspotIds: readonly string[];
  /** Out of the library: offered nowhere, and still shown by the directions that list it. */
  isTakenOut: boolean;
}

/** The library, or that this database has none yet: its migration is applied apart. */
export type SignboardLibrary =
  { isInPlace: false } | { isInPlace: true; signboards: readonly Signboard[] };

const signboardSchema = z.pipe(
  z.object({
    id: z.string(),
    name: z.string(),
    file_name: z.string(),
    other_file_names: z.array(z.string()),
    fingerprint: z.string(),
    taken_out_at: z.nullable(z.string()),
  }),
  z.transform((row) => ({
    id: row.id,
    name: row.name,
    fileName: row.file_name,
    fileNames: [row.file_name, ...row.other_file_names],
    src: signboardUrl(row.file_name),
    fingerprint: row.fingerprint,
    isTakenOut: row.taken_out_at !== null,
  })),
);

const signboardHotspotSchema = z.pipe(
  z.object({ signboard_id: z.string(), stop_id: z.string() }),
  z.transform((row) => ({ signboardId: row.signboard_id, hotspotId: row.stop_id })),
);

/** PostgREST's code for a table it does not know, and Postgres's own. */
const NO_SUCH_TABLE = new Set(['PGRST205', '42P01']);

class LibraryNotInPlace extends Error {}

/** A page of rows, or LibraryNotInPlace where the refusal is that the table is not there. */
async function pageOf(
  ask: PromiseLike<Page<unknown> & { error: { message: string; code?: string } | null }>,
): Promise<Page<unknown>> {
  const page = await ask;
  if (page.error?.code && NO_SUCH_TABLE.has(page.error.code)) throw new LibraryNotInPlace();
  return page;
}

/** Every signboard with its hotspots, the ones taken out too: a direction may still list one. */
export async function fetchSignboardLibrary(): Promise<SignboardLibrary> {
  const client = requireSupabase();
  try {
    const [rows, hotspotRows] = await Promise.all([
      readAll((from, to) =>
        pageOf(
          client
            .from('signboard')
            .select('id, name, file_name, other_file_names, fingerprint, taken_out_at', {
              count: 'exact',
            })
            .order('id')
            .range(from, to),
        ),
      ),
      readAll((from, to) =>
        pageOf(
          client
            .from('signboard_stop')
            .select('signboard_id, stop_id', { count: 'exact' })
            .order('signboard_id')
            .order('stop_id')
            .range(from, to),
        ),
      ),
    ]);
    const hotspotIds = new Map<string, string[]>();
    for (const row of parsed(signboardHotspotSchema, hotspotRows, "signboard's hotspot"))
      hotspotIds.set(row.signboardId, [...(hotspotIds.get(row.signboardId) ?? []), row.hotspotId]);
    const signboards = parsed(signboardSchema, rows, 'signboard')
      .map((row) => ({ ...row, hotspotIds: hotspotIds.get(row.id) ?? [] }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    return { isInPlace: true, signboards };
  } catch (error) {
    if (error instanceof LibraryNotInPlace) return { isInPlace: false };
    throw error;
  }
}
