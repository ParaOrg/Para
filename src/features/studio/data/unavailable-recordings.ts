import type { QueryClient } from '@tanstack/react-query';

import { contributionKeys } from './contribution-keys';
import type { Contribution, ContributionList } from './contributions-read';

/*
 * The one place that remembers which recordings are withdrawn or gone. Every read and every check
 * says so of those it asked about (`Told`), and is only read through `hear`, which keeps it; every
 * query gives what it read less what is kept here (use-contributions-query.ts). So a no from any of
 * them takes the recording off the map, the list and its counts, though a list read before it is
 * still held, and reading that again may fail.
 */

/** What a read or a check brings back, and what it says of the recordings it asked about. */
export interface Told<T> {
  value: T;
  /** They may be drawn from. */
  available: readonly string[];
  /** Listed as withdrawn: the row stays, with no place on the map. */
  withdrawn?: readonly string[];
  /** Asked about and not given back: withdrawn or deleted, which it does not say. */
  refused?: readonly string[];
  /** Left out of a list that would hold them: deleted, or hidden by another editor. */
  missing?: readonly string[];
}

interface Kept {
  /** A gone recording leaves the list; a withdrawn one stays and says so. */
  how: 'withdrawn' | 'gone';
  /** The turn it was last said in. */
  turn: number;
}
export type Unavailable = Readonly<Record<string, Kept>>;

export const NONE_UNAVAILABLE: Unavailable = {};

/** Counts the reads begun and the answers heard, in the order they came. */
let turn = 0;
const nextTurn = () => (turn += 1);

/**
 * What is kept, once `told` is heard. A yes counts only from a read begun after the last no: one
 * begun before it may have been answered before the contributor withdrew.
 */
export function remember(
  kept: Unavailable,
  told: Omit<Told<unknown>, 'value'>,
  { begun, heard }: { begun: number; heard: number },
): Unavailable {
  const { available, withdrawn = [], refused = [], missing = [] } = told;
  const next = new Map(Object.entries(kept));
  for (const id of available) if ((next.get(id)?.turn ?? heard) < begun) next.delete(id);
  for (const id of refused) next.set(id, { how: next.get(id)?.how ?? 'withdrawn', turn: heard });
  for (const id of withdrawn) next.set(id, { how: 'withdrawn', turn: heard });
  for (const id of missing) next.set(id, { how: 'gone', turn: heard });
  return Object.fromEntries(next);
}

/** Those of `known`, listed before `read` was asked for, that it would hold and does not. */
export function missingFrom(
  { contributions, since, isCut }: ContributionList,
  known: readonly Contribution[],
  showHidden: boolean,
): string[] {
  const held = new Set(contributions.map((c) => c.id));
  // Cut at the newest, it says nothing of any as old as its last.
  const after = isCut ? (contributions.at(-1)?.receivedAt ?? Infinity) : since - 1;
  return known
    .filter((c) => !held.has(c.id) && c.receivedAt > after && (showHidden || c.hiddenAt === null))
    .map((c) => c.id);
}

const keep = (client: QueryClient, told: Omit<Told<unknown>, 'value'>, begun: number) => {
  const queryKey = contributionKeys.unavailable();
  // For as long as the page is open, whether or not anything on it is reading them.
  client.setQueryDefaults(queryKey, { gcTime: Infinity });
  client.setQueryData<Unavailable>(queryKey, (kept = NONE_UNAVAILABLE) =>
    remember(kept, told, { begun, heard: nextTurn() }),
  );
};

/** Asks the database, and keeps what it says of each recording before anyone has the answer. */
export async function hear<T>(client: QueryClient, ask: () => Promise<Told<T>>): Promise<T> {
  const begun = nextTurn();
  const told = await ask();
  const known =
    client.getQueryData<Unavailable>(contributionKeys.unavailable()) ?? NONE_UNAVAILABLE;
  keep(client, told, begun);
  // The list says more of it, as when it was withdrawn, once it is read again.
  if (told.refused?.some((id) => !(id in known)))
    void client.invalidateQueries({ queryKey: contributionKeys.lists() });
  return told.value;
}

/** Keeps that this page deleted a recording: it leaves every list at once. */
export const forgetRecording = (client: QueryClient, id: string): void =>
  keep(client, { available: [], missing: [id] }, nextTurn());
