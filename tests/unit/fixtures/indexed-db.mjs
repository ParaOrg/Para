// The browser's IndexedDB as the contributor page's store uses it (recording-store.ts), kept in
// memory: whole rows by key, each transaction committed after its requests have answered.
const keyOf = (keyPath, row) =>
  Array.isArray(keyPath) ? keyPath.map((part) => row[part]) : row[keyPath];
const compare = (a, b) => {
  if (!Array.isArray(a)) return a < b ? -1 : a > b ? 1 : 0;
  for (let i = 0; i < a.length; i += 1) {
    const order = compare(a[i], b[i]);
    if (order !== 0) return order;
  }
  return 0;
};

/** An empty phone: `indexedDB` for the global, `IDBKeyRange` with it, and its rows for a check. */
export function indexedDbStandIn() {
  const stores = new Map();
  const rowsOf = (name) => [...stores.get(name).rows.values()].map((row) => structuredClone(row));
  let isRefused = null;
  let isStalled = null;
  const isIn = (range, key) => compare(key, range.lower) >= 0 && compare(key, range.upper) <= 0;

  function transaction() {
    const tx = { oncomplete: null, onerror: null, onabort: null };
    let waiting = 0;
    let isDone = false;
    const settle = () => {
      if (waiting > 0 || isDone) return;
      isDone = true;
      tx.oncomplete?.();
    };
    const ask = (answer) => {
      const request = { result: undefined, onsuccess: null, onerror: null };
      waiting += 1;
      queueMicrotask(() => {
        request.result = answer();
        request.onsuccess?.();
        waiting -= 1;
        // A request made by the answer above still belongs to this transaction.
        queueMicrotask(settle);
      });
      return request;
    };
    tx.objectStore = (name) => {
      const { keyPath, rows } = stores.get(name);
      const idOf = (key) => JSON.stringify(key);
      return {
        put: (row) => {
          const kept = structuredClone(row);
          if (isRefused?.(name, kept)) {
            isDone = true;
            tx.error = new Error('QuotaExceededError');
            queueMicrotask(() => tx.onerror?.());
            return {};
          }
          if (isStalled?.(name, kept)) {
            waiting += 1;
            return {};
          }
          return ask(() => rows.set(idOf(keyOf(keyPath, kept)), kept) && undefined);
        },
        get: (key) => ask(() => structuredClone(rows.get(idOf(key)))),
        getKey: (key) => ask(() => (rows.has(idOf(key)) ? key : undefined)),
        getAll: (range) =>
          ask(() =>
            rowsOf(name)
              .filter((row) => !range || isIn(range, keyOf(keyPath, row)))
              .sort((a, b) => compare(keyOf(keyPath, a), keyOf(keyPath, b))),
          ),
        delete: (keyOrRange) =>
          ask(() => {
            for (const [id, row] of rows) {
              const key = keyOf(keyPath, row);
              const isHit = keyOrRange?.lower ? isIn(keyOrRange, key) : idOf(keyOrRange) === id;
              if (isHit) rows.delete(id);
            }
          }),
      };
    };
    return tx;
  }

  const db = {
    objectStoreNames: { contains: (name) => stores.has(name) },
    createObjectStore: (name, { keyPath }) => stores.set(name, { keyPath, rows: new Map() }),
    transaction,
    close: () => undefined,
  };
  const names = new Set();
  return {
    indexedDB: {
      open: (name) => {
        const request = { result: db, onsuccess: null, onerror: null, onupgradeneeded: null };
        queueMicrotask(() => {
          if (!names.has(name)) request.onupgradeneeded?.();
          names.add(name);
          request.onsuccess?.();
        });
        return request;
      },
    },
    IDBKeyRange: { bound: (lower, upper) => ({ lower, upper }) },
    rowsOf,
    /** From now on the phone refuses to write the rows `isRow(store, row)` picks; null, none. */
    refuse: (isRow) => {
      isRefused = isRow;
    },
    /** The same, for rows whose write never ends: neither kept nor refused. */
    stall: (isRow) => {
      isStalled = isRow;
    },
    /** Takes every row off the phone. */
    clear: () => stores.forEach(({ rows }) => rows.clear()),
    /** The databases opened, by name. */
    names,
  };
}
