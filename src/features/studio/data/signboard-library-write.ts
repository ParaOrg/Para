import { uploadSignboard } from './signboard-upload';
import { requireSupabase } from './supabase';

/** A picture not in the library yet, cleaned, under the file name it will have. */
export interface NewSignboardPicture {
  fileName: string;
  svg: string;
  fingerprint: string;
}

export interface SignboardToSave {
  /** The signboard changed; null for a new one, which comes with its picture. */
  id: string | null;
  picture: NewSignboardPicture | null;
  name: string;
  hotspotIds: readonly string[];
  /** Its name and hotspots as the form was opened with them; what differs is the editor's change. */
  opened: { name: string; hotspotIds: readonly string[] };
}

const INSUFFICIENT_PRIVILEGE = '42501';
const UNIQUE_VIOLATION = '23505';
const NO_DATA_FOUND = 'P0002';

const REFUSALS: Record<string, string> = {
  [INSUFFICIENT_PRIVILEGE]: 'This account may not change the signboards.',
  [UNIQUE_VIOLATION]: 'This picture is in the library already.',
  [NO_DATA_FOUND]: 'This signboard is no longer in the library.',
};

/** A refusal in the editor's words; the database's own are for whoever reads the console. */
function refusal(error: { code: string; message: string }): Error {
  console.warn(`A signboard was not saved: ${error.code} ${error.message}`);
  return new Error(REFUSALS[error.code] ?? 'The signboard was not saved. Try again.');
}

/**
 * A signboard's name and hotspots saved together, with a new one's file sent first, so the library
 * never names a file that is not there. Only what the editor changed is sent, so what another
 * editor changed since the form was opened stays. The signboard's id.
 */
export async function saveSignboard({
  id,
  picture,
  name,
  hotspotIds,
  opened,
}: SignboardToSave): Promise<string> {
  if (picture) await uploadSignboard(picture.fileName, picture.svg);
  const { data, error } = await requireSupabase().rpc('save_signboard', {
    ...(name !== opened.name && { p_name: name }),
    p_added: hotspotIds.filter((hotspotId) => !opened.hotspotIds.includes(hotspotId)),
    p_removed: opened.hotspotIds.filter((hotspotId) => !hotspotIds.includes(hotspotId)),
    ...(id && { p_id: id }),
    ...(picture && { p_file_name: picture.fileName, p_fingerprint: picture.fingerprint }),
  });
  if (error) throw refusal(error);
  return data;
}

/** Takes a signboard out of the library, or puts it back. No direction that lists it changes. */
export async function setSignboardTakenOut(id: string, isTakenOut: boolean): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('signboard')
    .update({ taken_out_at: isTakenOut ? new Date().toISOString() : null })
    .eq('id', id)
    .select('id');
  if (error) throw refusal(error);
  // Row security answers an update it refuses with no row, not with an error.
  if (data.length === 0) throw refusal({ code: NO_DATA_FOUND, message: 'no row updated' });
}
