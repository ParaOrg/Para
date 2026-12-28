// One Durable Object's container: started on the deployed image when a walk needs it, moved onto a
// new image when a deploy brought one, and asked over its port (.scratch/walking-router/README.md,
// section 2). Under the durable_object policy a deploy leaves running containers on their old
// image; this compares and restarts, as Cloudflare's "Roll out a named image update" shows.
import type { Container, InstanceHealth } from './types';

/** wrangler.jsonc's `containers[].images` key; the Dockerfile builds it. */
export const IMAGE_NAME = 'osrm';
/** osrm-routed's port (the Dockerfile). */
export const PORT = 5000;
/** A walkable place in Quiapo: osrm-routed answers it once its graph is loaded. */
export const READY_PATH = '/nearest/v1/foot/120.9837,14.5987';
const READY_TRIES = 100;
const READY_EVERY_MS = 200;
const READY_TRY_MS = 1000;
const DRAIN_MS = 30_000;
const SIGTERM = 15;

/** Waits `ms`, or less when `signal` aborts; either way its timer is cleared. */
type Wait = (ms: number, signal?: AbortSignal) => Promise<void>;

const pause: Wait = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

export class ContainerKeeper {
  private starting: Promise<void> | undefined;
  /**
   * Ready on the deployed image since this Durable Object began. A deploy restarts the Durable
   * Object, so a new image always meets a fresh keeper.
   */
  private isReady = false;

  private readonly container: Container;
  private readonly sleepAfterMs: number;
  private readonly wait: Wait;

  constructor(container: Container, sleepAfterMs: number, wait = pause) {
    this.container = container;
    this.sleepAfterMs = sleepAfterMs;
    this.wait = wait;
  }

  /** The deployed image's digest-pinned reference. */
  get image(): string {
    const image = this.container.images[IMAGE_NAME];
    if (!image) throw new Error(`para-walk: no image "${IMAGE_NAME}" (wrangler.jsonc)`);
    return image;
  }

  /** Starts the container if it sleeps, moves it onto the deployed image, waits for osrm-routed. */
  ready(): Promise<void> {
    if (this.isReady && this.container.running) return Promise.resolve();
    this.isReady = false;
    this.starting ??= this.startAndWait().finally(() => {
      this.starting = undefined;
    });
    return this.starting;
  }

  /** Asks osrm-routed. Call `ready()` first. */
  fetch(path: string, timeoutMs: number): Promise<Response> {
    return this.container
      .getTcpPort(PORT)
      .fetch(`http://container${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  }

  /** Never starts a sleeping container; moves an awake one on an old image onto the new one. */
  async health(): Promise<InstanceHealth> {
    if (!this.container.running) return { isAwake: false, isCurrentImage: true };
    if (await this.isOnOldImage()) await this.ready();
    return { isAwake: this.container.running, isCurrentImage: !(await this.isOnOldImage()) };
  }

  /** `inspect()` reports no image while the container starts: that one is not counted old. */
  private async isOnOldImage(): Promise<boolean> {
    if (!this.container.running) return false;
    const info = await this.container.inspect();
    return Boolean(info && info.image !== '' && info.image !== this.image);
  }

  private async stop(): Promise<void> {
    this.container.signal(SIGTERM);
    // monitor() rejects when the container exits with an error, as a stopped one may: either way
    // it is stopping, and destroy() below makes sure.
    const stopped = this.container.monitor().then(
      () => undefined,
      () => undefined,
    );
    const drain = new AbortController();
    await Promise.race([stopped, this.wait(DRAIN_MS, drain.signal)]);
    // A container that stopped first has its drain timer cleared, as Cloudflare's example does.
    drain.abort();
    if (this.container.running) await this.container.destroy();
  }

  private async startAndWait(): Promise<void> {
    if (await this.isOnOldImage()) await this.stop();
    if (!this.container.running) {
      this.container.start({ image: this.image, instance: 'basic', enableInternet: false });
    }
    // A deploy restarts the Durable Object, which then has no timeout: set it on every start.
    await this.container.setInactivityTimeout(this.sleepAfterMs);
    let lastError: unknown = null;
    for (let attempt = 0; attempt < READY_TRIES; attempt++) {
      try {
        const response = await this.fetch(READY_PATH, READY_TRY_MS);
        await response.body?.cancel();
        if (response.ok) {
          this.isReady = true;
          return;
        }
        lastError = new Error(`osrm-routed answered ${response.status}`);
      } catch (error) {
        lastError = error;
      }
      await this.wait(READY_EVERY_MS);
    }
    throw new Error('para-walk: osrm-routed did not get ready', { cause: lastError });
  }
}
