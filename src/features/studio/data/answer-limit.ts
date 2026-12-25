/** How long a change is waited for, in milliseconds. */
export const ANSWER_LIMIT_MS = 15_000;

/** Said of an answer given up on, where the words round it say what is not known. */
export const NOT_ANSWERED = 'Para did not answer in time';

/** A change that was sent and never answered: it may have been made all the same. */
export class NoAnswerError extends Error {}

/**
 * Sends a change and waits for its answer, up to a limit. Past it the change is given up on, with
 * `unsure` said: only a new read tells whether it was made.
 */
export async function answered<T>(
  send: (signal: AbortSignal) => PromiseLike<T>,
  unsure: string,
  limitMs = ANSWER_LIMIT_MS,
): Promise<T> {
  const sending = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new NoAnswerError(unsure));
      sending.abort();
    }, limitMs);
  });
  try {
    return await Promise.race([send(sending.signal), limit]);
  } finally {
    clearTimeout(timer);
  }
}
