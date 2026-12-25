import { cleanSignboardSvg, SIGNBOARD_MAX_BYTES } from '@/features/routes/model/signboard-svg';

import { getSupabase } from './supabase';

/** A picked file as the drawing it holds, cleaned; why not, naming the file, when it is refused. */
export async function cleanedSignboard(file: File): Promise<string> {
  if (!/\.svg$/i.test(file.name) && file.type !== 'image/svg+xml')
    throw new Error(`${file.name} is not an SVG file.`);
  const clean = cleanSignboardSvg(await file.text());
  if ('error' in clean) throw new Error(`${file.name}: ${clean.error}`);
  // Cleaning escapes what it writes back, so a file can come out larger than it went in, and the
  // bucket holds what is sent to the same limit.
  if (new TextEncoder().encode(clean.svg).length > SIGNBOARD_MAX_BYTES)
    throw new Error(
      `${file.name}: Over 100 kB once cleaned. Simplify the drawing and export it again.`,
    );
  return clean.svg;
}

const BUCKET = 'signboards';

/** Storage's status for a name that is taken. */
const ALREADY_THERE = '409';

/**
 * A cleaned drawing sent to the bucket as `name`, a fresh uuid of the caller's. The name taken is
 * this same drawing, from a save whose later step failed: a retry goes on from there. A refusal
 * says which file by `calledBy`, the editor's own name for it.
 */
export async function uploadSignboard(
  name: string,
  svg: string,
  calledBy = 'The picture',
): Promise<void> {
  const client = getSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { error } = await client.storage
    .from(BUCKET)
    .upload(name, new Blob([svg], { type: 'image/svg+xml' }), {
      contentType: 'image/svg+xml',
      upsert: false,
    });
  if (!error || ('statusCode' in error && error.statusCode === ALREADY_THERE)) return;
  throw new Error(`${calledBy} was not uploaded: ${error.message}`);
}
