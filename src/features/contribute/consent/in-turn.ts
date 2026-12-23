/** Each account's last request about its consent, kept as it ends. */
const lastOf = new Map<string, Promise<unknown>>();

/**
 * Runs an account's requests about its consent one after the other, so none overtakes another: a
 * yes given again and still on its way never lands after the withdrawal that follows it. In this tab
 * alone: another tab's go when they go.
 */
export function inTurn<T>(accountId: string, work: () => Promise<T>): Promise<T> {
  const turn = (lastOf.get(accountId) ?? Promise.resolve()).then(work);
  // Whatever became of it, the next one goes: its failure is told to whoever asked.
  lastOf.set(
    accountId,
    turn.catch(() => undefined),
  );
  return turn;
}
