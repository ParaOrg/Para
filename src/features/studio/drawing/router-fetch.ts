import { routerQueue } from './router-queue';

/**
 * The public router allows about one request a second. Requests are spaced
 * this far apart across the page, so a quick run of clicks queues instead of
 * being refused — and a refusal draws a good stretch as a straight line.
 */
const REQUEST_GAP_MS = 1000;

/** A request with no answer by then is given up on, and its gap drawn straight. */
const TIMEOUT_MS = 10_000;

/** What the router sent back: its status, and its body read as JSON (null when it is not JSON). */
export interface RouterReply {
  status: number;
  isOk: boolean;
  body: unknown;
}

/** One request every REQUEST_GAP_MS, page-wide; one given up on while it waits leaves the queue. */
const { takeTurn } = routerQueue(REQUEST_GAP_MS);

/**
 * Snap's last preview request (use-snap-preview.ts). A click usually lands where the cursor
 * rested, so it asks for the very gap the preview just asked for: it takes this answer, come or
 * on its way, rather than wait a turn to ask the router the same question again.
 */
let lastPreview: { url: string; reply: Promise<RouterReply> } | null = null;

/**
 * Waits for a turn, called off by `waitSignal`, then sends, called off by `sendSignal`. Over the
 * limit anyway (another tab, another tool), it tries once more, a turn later.
 */
async function send(
  url: string,
  waitSignal?: AbortSignal,
  sendSignal?: AbortSignal,
): Promise<RouterReply> {
  const attempt = async () => {
    await takeTurn(waitSignal);
    // The timeout starts once it is this request's turn, not while it queues.
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    return fetch(url, { signal: sendSignal ? AbortSignal.any([sendSignal, timeout]) : timeout });
  };
  const first = await attempt();
  const res = first.status === 429 ? await attempt() : first;
  // A refusal arrives as JSON on a 400, so the body is read whatever the status.
  const body: unknown = await res.json().catch(() => null);
  return { status: res.status, isOk: res.ok, body };
}

/** `reply`, or the signal's reason as soon as the signal is called off. */
function whileWanted<T>(reply: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return reply;
  return new Promise((resolve, reject) => {
    const leave = () => reject(signal.reason);
    if (signal.aborted) leave();
    else signal.addEventListener('abort', leave, { once: true });
    reply.then(
      (value) => {
        signal.removeEventListener('abort', leave);
        resolve(value);
      },
      (err: unknown) => {
        signal.removeEventListener('abort', leave);
        reject(err);
      },
    );
  });
}

/**
 * Asks the router for `url` on its turn, or takes the last preview's answer when it asked the
 * same. Throws the signal's reason if called off.
 */
export async function askRouter(url: string, signal?: AbortSignal): Promise<RouterReply> {
  if (lastPreview?.url === url) {
    // A preview that failed, or was called off before it was sent, leaves the click to ask itself.
    const reply = await whileWanted(
      lastPreview.reply.catch(() => null),
      signal,
    );
    if (reply?.isOk) return reply;
  }
  return send(url, signal, signal);
}

/**
 * Snap's preview asks here. Called off while it waits for its turn, it leaves the queue; once
 * sent it is let finish, since its turn is spent either way, and kept for a click on the same
 * spot (askRouter). Its caller stops waiting as soon as it is called off.
 */
export function askRouterForPreview(url: string, signal: AbortSignal): Promise<RouterReply> {
  signal.throwIfAborted();
  const reply = send(url, signal);
  lastPreview = { url, reply };
  return whileWanted(reply, signal);
}
