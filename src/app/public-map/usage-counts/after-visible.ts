/**
 * Runs `run` once the page has been in sight for `ms` in all: the clock stops while it is hidden.
 * Returns what calls it off.
 */
export function afterVisible(ms: number, run: () => void): () => void {
  let left = ms;
  let since = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', turn);
  };
  const turn = () => {
    clearTimeout(timer);
    if (document.visibilityState === 'hidden') {
      if (since > 0) left -= Date.now() - since;
      since = 0;
      return;
    }
    since = Date.now();
    timer = setTimeout(() => {
      stop();
      run();
    }, left);
  };
  document.addEventListener('visibilitychange', turn);
  turn();
  return stop;
}
