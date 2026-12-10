import { EARLY_MAP_FILE, MAP_FILE_URL, mapFileAt, type EarlyMapFile } from './map-file';

/** The network's answer for the map file, and its body read as JSON or as text (either, once). */
export interface MapFileAnswer {
  res: Response;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

/**
 * index.html's request, taken once: the first load reads it, and a load
 * after a failed one asks the network itself.
 * Null on a page without one (the studio's, a test's).
 */
function takeEarly(): EarlyMapFile | null {
  const early: unknown = Reflect.get(globalThis, EARLY_MAP_FILE);
  if (!early) return null;
  Reflect.deleteProperty(globalThis, EARLY_MAP_FILE);
  return isEarlyMapFile(early) ? early : null;
}

/** Whether what index.html left can be awaited: its own request, not something else by that name. */
function isEarlyMapFile(early: unknown): early is EarlyMapFile {
  return (
    typeof early === 'object' &&
    early !== null &&
    'then' in early &&
    typeof early.then === 'function'
  );
}

/** The answer's text, read once however often it is asked for. */
function textOnce(res: Response): () => Promise<string> {
  let read: Promise<string> | null = null;
  return () => (read ??= res.text());
}

const parse = (text: string): unknown => JSON.parse(text);

/**
 * The network's answer for the map file: index.html's when it made one, else
 * asked here. A request of index.html's that failed (no network as the page
 * was read) is asked again here, so the load goes on as if index.html had
 * asked nothing.
 */
export function askMapFile(): Promise<MapFileAnswer> {
  const own = () =>
    fetch(mapFileAt(MAP_FILE_URL), { cache: 'no-cache' }).then((res) => {
      const text = textOnce(res);
      return { res, text, json: () => text().then(parse) };
    });
  const early = takeEarly();
  if (!early) return own();
  return early.then(({ res, body }) => {
    // index.html's script read its JSON from a copy of the answer, so the
    // answer's own body is still there to be read as text.
    const text = textOnce(res);
    return {
      res,
      text,
      json: () =>
        body
          ? body.then((raw) => {
              if (raw === undefined) throw new SyntaxError(`${MAP_FILE_URL} is not JSON`);
              return raw;
            })
          : text().then(parse),
    };
  }, own);
}
