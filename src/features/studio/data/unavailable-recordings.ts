import type { QueryClient } from '@tanstack/react-query';

import { contributionKeys } from './contribution-keys';
import type { Contribution, ContributionList } from './contributions-read';

/*
 * The one place that remembers which recordings are withdrawn or gone. Every read and every check
 * says so of those it asked about with the `Tell` that `hear` alone hands out, the moment it learns
 * it: what it told is kept though the rest of it then fails. Every query gives what it read less
 * what is kept here (use-contributions-query.ts). So a no from any of them takes the recording off
 * the map, the list and its counts, though a list read before it is still held, and reading that
 * again may fail.
 */

/** What a read or a check has learned of the recordings it asked about. */
export interface Told {
  /** They may be drawn from. */
  available?: readonly string[];
  /** Listed as withdrawn: the row stays, with no place on the map. */
  withdrawn?: readonly string[];
  /** Asked about and not given back: withdrawn or deleted, which it does not say. */
  refused?: readonly string[];
  /** Left out of a list that would hold them: deleted, or hidden by another editor. */
  missing?: readonly string[];
}
export type Tell = (told: Told) => void;

interface Kept {
  /**
   * A gone recording leaves the list; a withdrawn one stays and says so. A refused one stays too,
   * saying only that it is no longer available: its contributor withdrew, or it is deleted.
   */
  how: 'withdrawn' | 'refused' | 'gone';
  /** The turn it was last said in. */
  turn: number;
}
export type Unavailable = Readonly<Record<string, Kept>>;

/** What is remembered: each no, and the turn of the last yes that counted. */
export interface Remembered {
  noes: Unavailable;
  yeses: Readonly<Record<string, number>>;
}
export const NOTHING_REMEMBERED: Remembered = { noes: {}, yeses: {} };

/** Counts the reads begun and the answers heard, in the order they came. */
let turn = 0;
const nextTurn = () => (turn += 1);

/**
 * What is remembered, once it is told. A yes counts only from a read begun after the last no: one
 * begun before it may have been answered before the contributor withdrew. So too a recording left
 * out of a list is gone only if that list was asked for after the last yes. A withdrawal or a
 * refusal always counts.
 */
export function remember(
  { noes, yeses }: Remembered,
  { available = [], withdrawn = [], refused = [], missing = [] }: Told,
  { begun, heard }: { begun: number; heard: number },
): Remembered {
  const no = new Map(Object.entries(noes));
  const yes = new Map(Object.entries(yeses));
  for (const id of available)
    if ((no.get(id)?.turn ?? 0) < begun) {
      no.delete(id);
      yes.set(id, heard);
    }
  for (const id of refused) no.set(id, { how: no.get(id)?.how ?? 'refused', turn: heard });
  for (const id of withdrawn) no.set(id, { how: 'withdrawn', turn: heard });
  for (const id of missing)
    if ((yes.get(id) ?? 0) < begun) no.set(id, { how: 'gone', turn: heard });
  return { noes: Object.fromEntries(no), yeses: Object.fromEntries(yes) };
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

const keep = (client: QueryClient, told: Told, begun: number) => {
  const queryKey = contributionKeys.unavailable();
  // For as long as the page is open, whether or not anything on it is reading them.
  client.setQueryDefaults(queryKey, { gcTime: Infinity });
  client.setQueryData<Remembered>(queryKey, (remembered = NOTHING_REMEMBERED) =>
    remember(remembered, told, { begun, heard: nextTurn() }),
  );
};

/**
 * Asks the database, keeping what it says of each recording as it says it: before anyone has the
 * answer, and still once the read has failed, for a part of it that was slower to answer.
 */
export function hear<T>(client: QueryClient, ask: (tell: Tell) => Promise<T>): Promise<T> {
  const begun = nextTurn();
  return ask((told) => {
    const { noes: known } =
      client.getQueryData<Remembered>(contributionKeys.unavailable()) ?? NOTHING_REMEMBERED;
    keep(client, told, begun);
    // The list says more of it, as when it was withdrawn, once it is read again.
    if (told.refused?.some((id) => !(id in known)))
      void client.invalidateQueries({ queryKey: contributionKeys.lists() });
  });
}

/** Keeps that this page deleted a recording: it leaves every list at once. */
export const forgetRecording = (client: QueryClient, id: string): void =>
  keep(client, { missing: [id] }, nextTurn());
