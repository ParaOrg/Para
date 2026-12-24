import type { ErrorNote } from './error-report-schema';

/** Under the Worker's limit of 8,192 bytes (workers/site/src/errors.ts). */
const BATCH_BYTES_MAX = 8000;
const BATCH_NOTES_MAX = 5;

/** The schema's limits count characters, and one can take several bytes: only the bytes are sure. */
const fits = (notes: readonly ErrorNote[]): boolean =>
  new TextEncoder().encode(JSON.stringify({ notes })).length < BATCH_BYTES_MAX;

/** `note`, its stack and then its message halved until it fits a batch on its own. */
function cutToFit(note: ErrorNote): ErrorNote {
  let cut = note;
  while (!fits([cut]) && (cut.stack || cut.message)) {
    const { stack = '', message } = cut;
    cut = stack
      ? { ...cut, stack: stack.slice(0, Math.floor(stack.length / 2)) }
      : { ...cut, message: message.slice(0, Math.floor(message.length / 2)) };
  }
  return cut;
}

/** The first of `notes` that go in one send, at least one of them. The rest wait for the next. */
export function nextBatch(notes: readonly ErrorNote[]): ErrorNote[] {
  const batch = notes.slice(0, 1).map(cutToFit);
  for (const note of notes.slice(1, BATCH_NOTES_MAX)) {
    if (!fits([...batch, note])) break;
    batch.push(note);
  }
  return batch;
}
