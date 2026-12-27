import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * What a message is: something done, a problem, a word about the page (white, with a line under
 * it), work under way, or no connection. Only a problem is red.
 */
export type MessageTone = 'done' | 'problem' | 'note' | 'busy' | 'offline';

export interface StudioMessage {
  tone: MessageTone;
  text: string;
  /** What to do about it, on a line of its own. */
  detail?: string;
  action?: { label: string; onAction: () => void };
  /** The ✕ pressed, or its time over: who said it lets it go too. */
  onDismiss?: () => void;
}

interface Said {
  /** Who said it: a second word from the same place takes the first one's. */
  id: string;
  message: StudioMessage;
}

/*
 * The studio's messages, one on show at a time, the newest (Figma B6, 66:6278). A module, not a
 * context: they are said from the panels, the Contributors map and the locator, which share no
 * parent below the page. A problem still true comes back once a newer word has gone; something
 * done does not, its time having passed.
 */
let said: readonly Said[] = [];
const listeners = new Set<() => void>();

function change(next: readonly Said[]): void {
  said = next;
  listeners.forEach((listener) => listener());
}

export function say(id: string, message: StudioMessage): void {
  const kept = said.filter((one) => one.id !== id && one.message.tone !== 'done');
  change([...kept, { id, message }]);
}

export function takeBack(id: string): void {
  if (said.some((one) => one.id === id)) change(said.filter((one) => one.id !== id));
}

/** The message on show. */
export const newestMessage = (): Said | null => said.at(-1) ?? null;

export function subscribeMessages(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNewestMessage(): Said | null {
  return useSyncExternalStore(subscribeMessages, newestMessage);
}

/**
 * Says a message for as long as the caller has one. `occasion` is what it was said about: a new
 * one says it again, the same words too, and brings back one closed with ✕.
 */
export function useMessage(id: string, message: StudioMessage | null, occasion: unknown): void {
  const latest = useRef(message);
  useEffect(() => {
    latest.current = message;
  });
  const words = message && `${message.tone}\n${message.text}\n${message.detail ?? ''}`;
  // The store is outside React: this keeps it in step with what the caller has to say.
  useEffect(() => {
    if (words !== null && latest.current) say(id, latest.current);
    else takeBack(id);
  }, [id, words, occasion]);
  useEffect(() => () => takeBack(id), [id]);
}
