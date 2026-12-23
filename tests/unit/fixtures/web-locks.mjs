// The browser's Web Locks as the recorder uses them (recorder-lock.ts): one holder a name, those
// who wait served in turn, and `ifAvailable` answered with no lock rather than a wait. A stand-in,
// as Node has them only from version 24.
export function webLocksStandIn() {
  /** The names held or asked for, each with the end of its last turn. */
  const lastTurns = new Map();
  return {
    request: async (name, optionsOrAnswer, maybeAnswer) => {
      const answer = maybeAnswer ?? optionsOrAnswer;
      const isPolite = maybeAnswer !== undefined && optionsOrAnswer.ifAvailable === true;
      const before = lastTurns.get(name);
      if (before && isPolite) return answer(null);
      const turn = Promise.resolve(before).then(() => answer({ name, mode: 'exclusive' }));
      const over = turn.then(
        () => undefined,
        () => undefined,
      );
      lastTurns.set(name, over);
      void over.then(() => {
        if (lastTurns.get(name) === over) lastTurns.delete(name);
      });
      return turn;
    },
  };
}
