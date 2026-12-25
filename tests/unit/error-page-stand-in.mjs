// A page for the error reporter's checks (error-reports-test.mjs, error-report-sender-test.mjs): the
// window, document and navigator it reads, with what was sent and whatever it tried to store.

const standIn = (name, value) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

/** Lets every promise already settled run what waits on it. */
export const settled = () => new Promise((resolve) => setImmediate(resolve));

/**
 * Puts a page in Node's globals. `beacon` answers sendBeacon and `request` answers fetch; both are
 * recorded in `sent` with the body they were given.
 */
export function standInPage({
  host = 'staging-para.para-ph-info.workers.dev',
  address = '/',
  hasIdle = true,
  beacon = () => true,
  request = () => Promise.resolve(new Response(null, { status: 204 })),
  device = {},
} = {}) {
  const listeners = [];
  const idle = [];
  const sent = [];
  const stored = [];
  const addEventListener = (type, run) => listeners.push({ type, run });
  const matching = { '(pointer: coarse)': true, '(display-mode: standalone)': false };
  const url = new URL(address, `https://${host}`);
  const store = new Proxy(
    {},
    {
      get: (_target, key) => {
        stored.push(String(key));
        return () => null;
      },
    },
  );
  const window = {
    location: url,
    devicePixelRatio: device.pixelRatio ?? 2,
    matchMedia: (query) => ({ matches: device[query] ?? matching[query] }),
    addEventListener,
    ...(hasIdle && { requestIdleCallback: (run) => idle.push(run) }),
  };
  const document = { visibilityState: 'visible', addEventListener };
  standIn('window', window);
  standIn('document', document);
  standIn('localStorage', store);
  standIn('sessionStorage', store);
  standIn('navigator', {
    ...('memory' in device && { deviceMemory: device.memory }),
    sendBeacon: (to, body) => {
      sent.push({ by: 'beacon', to, body });
      return beacon();
    },
  });
  standIn('fetch', (to, options) => {
    sent.push({ by: 'fetch', to, ...options });
    return request();
  });
  const fire = (type, event) => {
    for (const { type: heard, run } of [...listeners]) if (heard === type) run(event);
  };
  return {
    sent,
    stored,
    document,
    fire,
    listenedTo: () => listeners.map(({ type }) => type),
    beIdle: () => idle.splice(0).forEach((run) => run()),
    hide: () => {
      document.visibilityState = 'hidden';
      fire('visibilitychange', {});
      fire('pagehide', {});
    },
  };
}
