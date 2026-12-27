/**
 * The point lit on both sides at once: the one under the pointer, or under the keyboard's focus,
 * on the map or in the points list. Kept outside React's state so that a pointer crossing the
 * list or the line re-renders the rows it touches and nothing else.
 */
export interface LitPoint {
  get: () => number | null;
  set: (point: number | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createLitPoint(): LitPoint {
  let lit: number | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => lit,
    set: (point) => {
      if (point === lit) return;
      lit = point;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
