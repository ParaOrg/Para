// A direction's line file as the publish writes it (publish-map.mjs), on its
// own so a unit check can hold the very text (tests/unit/pass-stretches-test.mjs)
// without running the publish, which reads the live tables.
//
// Since 2026-10-05 (the cheap-phone plan, step 13) the file carries the
// direction's orange stretches beside its line, worked out by the app's own
// rule (src/features/routes/model/line-pass.ts), with their key: the hintuans they were
// worked out against. The app takes them only when the index it has gives
// the same key, and works them out itself otherwise. An app from before
// ignores both fields, which is not a new shape (src/features/routes/published/map-file.ts has
// the rules). The file's shape is the app's own schema
// (src/features/routes/published/line-file-schema.ts, since 2026-10-07):
// each file is read back with it before it is written. A file whose line
// stops at a hintuan beside it (ADR 0013) also lists those boxes, `beside`,
// each with where its stretch lies along the file's line, the stretches last
// in `pass`, one each; its key counts them. The field is left out when there
// are none, so the file and its key stay what an app from before reads. A
// road direction's file ends with its stripe's breaks, `stripes`
// (stripe-breaks.mjs): where its stripe steps sideways, and to where. An app
// from before ignores them, and one without them draws the stripes in fixed
// lanes.
import {
  LINE_FILE_SCHEMA,
  lineFileSchema,
} from '../../src/features/routes/published/line-file-schema.ts';
import { besideForFile } from '../../src/features/routes/model/beside-file.ts';
import { linePass } from '../../src/features/routes/model/line-pass.ts';

/** Shape 2's, which shapes 3 and 4 kept: every index reads the same files. */
export { LINE_FILE_SCHEMA };

/**
 * The text of `v`'s line file: its id, its line as published, and its
 * stretches past `boxes` — passBoxes of the index the app reads (the same
 * stops in every shape; the app reads shape 5), so the key is the one the app works out — and
 * beside the boxes of `hotspots` (the index's, every one) it stops at beside its line,
 * judged on `fullLine`, its line as stored, as the studio links them (the line
 * as published when none is given; besideForFile), and its stripe's breaks,
 * `stripes`, when it has a stripe. No date in it: a file changes only when its line does, a hintuan near it (its stretches
 * and their key), or the modes alongside it. Key order is the file's contract; keep it fixed.
 */
export function lineFileText(
  v,
  boxes,
  hotspots = [],
  fullLine = v.shape?.coordinates ?? [],
  stripes = undefined,
) {
  const beside = besideForFile(v, hotspots, fullLine);
  const { pass, passKey, beside: listed } = linePass(v, boxes, beside);
  const file = {
    schema: LINE_FILE_SCHEMA,
    id: v.id,
    shape: v.shape,
    pass,
    passKey,
    ...(listed.length > 0 ? { beside: listed } : {}),
    ...(stripes ? { stripes } : {}),
  };
  const read = lineFileSchema.safeParse(file);
  if (!read.success) {
    throw new Error(`${v.id}: not a line file the app reads: ${read.error.issues[0]?.message}`);
  }
  // The reader drops breaks it can't read rather than refuse the line: here they must all read.
  if (stripes && read.data.stripes?.length !== stripes.length) {
    throw new Error(`${v.id}: stripe breaks the app would not read`);
  }
  return JSON.stringify(file) + '\n';
}
