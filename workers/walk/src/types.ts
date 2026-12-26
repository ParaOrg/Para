// The slice of Cloudflare's runtime this Worker uses, so it bundles with no install step.

/** One of a container's ports, as `ctx.container.getTcpPort()` gives it. */
export interface ContainerPort {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

export interface ContainerStartOptions {
  image: string;
  instance: 'lite' | 'basic' | 'standard-1' | 'standard-2' | 'standard-3' | 'standard-4';
  enableInternet: boolean;
}

/** What `inspect()` reports; `image` is empty while the container starts. */
export interface ContainerInfo {
  image: string;
}

/** A Durable Object's own container (`ctx.container`, the `durable_object` scheduling policy). */
export interface Container {
  /** True from `start()` until it stops; not yet ready for requests. */
  readonly running: boolean;
  /** The deployed images by name (wrangler.jsonc, `containers[].images`), digest-pinned. */
  readonly images: Readonly<Record<string, string | undefined>>;
  start(options: ContainerStartOptions): void;
  inspect(): Promise<ContainerInfo | null>;
  monitor(): Promise<void>;
  signal(signal: number): void;
  destroy(): Promise<void>;
  getTcpPort(port: number): ContainerPort;
  setInactivityTimeout(durationMs: number): Promise<void>;
}

export interface DurableObjectStorage {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
}

export interface DurableObjectState {
  readonly container?: Container;
  readonly storage: DurableObjectStorage;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
  waitUntil(promise: Promise<unknown>): void;
}

export type Point = readonly [number, number];

export interface WalkEnds {
  from: Point;
  to: Point;
}

export interface Walk {
  /** The walk along the ways, [lng, lat], from where `from` meets them to where `to` does. */
  line: Point[];
  metres: number;
  /** How far each end is from the way it meets. */
  fromStepMetres: number;
  toStepMetres: number;
}

export interface WalkFound {
  walk: Walk;
  attribution: string;
}

export interface WalkNone {
  walk: null;
  because: 'no-path' | 'bad-ends';
}

export type WalkAnswer = WalkFound | WalkNone;

export interface InstanceHealth {
  isAwake: boolean;
  /** An asleep instance starts on the deployed image, so it counts as current. */
  isCurrentImage: boolean;
}

export type CheckResult =
  { isChecked: true; metres: number | null } | { isChecked: false; because: 'checked-recently' };

/** What the Worker asks one named instance, through its Durable Object stub. */
export interface WalkerApi {
  walk(ends: WalkEnds): Promise<WalkAnswer>;
  health(): Promise<InstanceHealth>;
  check(): Promise<CheckResult>;
}

export interface DurableObjectId {
  toString(): string;
}

export interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId, options?: { locationHint?: string }): WalkerApi;
}

export interface Env {
  /** The pool's Durable Objects, one container each (wrangler.jsonc). */
  WALKERS: DurableObjectNamespace;
  /**
   * The Worker secret that opens /health and /check (front.ts), set by the deploy from the GitHub
   * secret of the same name. Unset, both answer 404.
   */
  WALK_CHECK_TOKEN?: string;
}
