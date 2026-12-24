import * as z from 'zod/mini';

/** The browser's storage as a kept list uses it: localStorage, or a stand-in in a check. */
export type KeptStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * How the storage is reached: a function, as reading `localStorage` itself throws where the
 * browser blocks site data, and that must be caught here, not during a render.
 */
export type GetKeptStorage = () => KeptStorage;

/** A short list kept under a storage key, read back only when it is what the schema says. */
export interface KeptListSpec<T> {
  key: string;
  schema: z.ZodMiniType<T>;
  /** The most entries kept; a longer stored list is cut to it. */
  max: number;
  /** What the list is called in a warning: "recent searches". */
  name: string;
}

/**
 * The kept list, newest first. What cannot be read, or is not a list of the schema's entries,
 * reads as none: a list from an older Para, or one changed by hand, is started afresh.
 */
export function readKeptList<T>(storage: GetKeptStorage, spec: KeptListSpec<T>): T[] {
  let stored: string | null;
  try {
    stored = storage().getItem(spec.key);
  } catch (error) {
    console.warn(`The browser would not give back the ${spec.name}.`, error);
    return [];
  }
  if (stored === null) return [];
  try {
    const parsed = z.array(spec.schema).safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data.slice(0, spec.max) : [];
  } catch (error) {
    console.warn(`The ${spec.name} kept in this browser are not JSON; they start afresh.`, error);
    return [];
  }
}

/** Keeps the list; an empty one is taken away. */
export function writeKeptList<T>(
  storage: GetKeptStorage,
  spec: KeptListSpec<T>,
  list: readonly T[],
): void {
  try {
    if (list.length === 0) storage().removeItem(spec.key);
    else storage().setItem(spec.key, JSON.stringify(list));
  } catch (error) {
    // The list still shows until the page is left; it is only not kept.
    console.warn(`The browser would not keep the ${spec.name}.`, error);
  }
}

/** The list with one entry put first: once, however often it was picked, `max` at most. */
export function withKept<T extends { key: string }>(
  list: readonly T[],
  picked: T,
  max: number,
): T[] {
  const others = list.filter((entry) => entry.key !== picked.key);
  return [picked, ...others].slice(0, max);
}

/** The list without one entry. */
export function withoutKept<T extends { key: string }>(list: readonly T[], key: string): T[] {
  return list.filter((entry) => entry.key !== key);
}
