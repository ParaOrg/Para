import { useSyncExternalStore } from 'react';

/**
 * The changelog page's address: the map's own, `/`, with `?whats-new`, so a link to it can be
 * shared and the stored page answers it offline (the offline worker answers `/` with any query).
 */
const PARAM = 'whats-new';
export const WHATS_NEW_HREF = `/?${PARAM}`;

/** Marks the history entry the page adds as it opens: Back off it is the page's own back. */
const MARK = 'paraWhatsNew';

const isOurs = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && MARK in state;

const listeners = new Set<() => void>();
const tellListeners = () => {
  for (const listener of listeners) listener();
};
/** What opened the page, for the focus to go back to when it closes. */
let opener: HTMLElement | null = null;

const isAtWhatsNew = (): boolean => new URLSearchParams(window.location.search).has(PARAM);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

/** Whether the page is open: its address is the one shown, by a tap, a link or Forward. */
export function useIsWhatsNewOpen(): boolean {
  return useSyncExternalStore(subscribe, isAtWhatsNew, () => false);
}

/**
 * A plain click on a link to the page, which opens it in place. With a key held, or another
 * button, the browser opens the link as it would, in a new tab or window.
 */
export const isPlainClick = (event: ClickKeys): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

type ClickKeys = Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

/** A click on a link to the page, as React hands it. */
interface LinkClick extends ClickKeys {
  currentTarget: HTMLElement;
  preventDefault: () => void;
}

/**
 * A click on a link to the page outside the credits' sheet (the update card's See all changes): a plain
 * one opens the page in place, the focus back on the link as it closes; any other, the browser's.
 */
export function openWhatsNewFromLink(event: LinkClick): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  openWhatsNew(event.currentTarget);
}

/** Opens the page at its own address, a history entry of its own, so Back closes it. */
export function openWhatsNew(from: HTMLElement | null): void {
  opener = from;
  // The entry's state under it is kept in the new one: an open route card reads whether its own
  // entry is on top (useBackCloses), and must find it unchanged while the page covers it.
  const below: unknown = window.history.state;
  const kept = typeof below === 'object' && below !== null ? below : {};
  window.history.pushState({ ...kept, [MARK]: true }, '', WHATS_NEW_HREF);
  tellListeners();
}

/**
 * Back to the map: off the page's own entry, as the browser's Back would. Opened from a link,
 * with no entry of ours under it, the address becomes the map's instead, so Back never leaves Para.
 */
export function leaveWhatsNew(): void {
  const state: unknown = window.history.state;
  if (isOurs(state)) {
    window.history.back();
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete(PARAM);
  window.history.replaceState(state, '', url);
  tellListeners();
}

/** What opened the page, if anything did: a link to it opens it with the map. */
export function whatsNewOpener(): HTMLElement | null {
  return opener;
}
