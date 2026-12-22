// GitHub refuses a client that writes too fast (80 issues and comments a minute), and a refused
// run would leave a real alarm unopened.

const WRITE_GAP_MS = 1000;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A wait to make before each write, so that no two start within a second of each other. */
export function writePace({ now = Date.now, sleep = pause } = {}) {
  let next = -Infinity;
  return async () => {
    const wait = next - now();
    if (wait > 0) await sleep(wait);
    next = now() + WRITE_GAP_MS;
  };
}
