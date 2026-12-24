import { AccountError } from './account-problem';

/**
 * Runs `work`, called off through its signal after `limitMs`: a connection that carries nothing
 * then counts as no signal, and does not hold up the next try. Throws AccountError then.
 */
export async function withinTime<T>(
  limitMs: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AccountError('offline', 'Para did not answer in time.'));
    }, limitMs);
  });
  try {
    return await Promise.race([work(controller.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}
