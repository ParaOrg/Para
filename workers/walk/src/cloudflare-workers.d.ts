// The two classes of Cloudflare's runtime module this Worker extends, typed by hand like the rest
// of its runtime (types.ts), so it bundles with no install step.
declare module 'cloudflare:workers' {
  /** A Durable Object whose public methods the Worker calls through its stub (RPC). */
  export abstract class DurableObject<Env = unknown> {
    constructor(ctx: object, env: Env);
    protected readonly env: Env;
  }

  /** A Worker whose public methods a service binding calls (RPC); `fetch` serves its address. */
  export abstract class WorkerEntrypoint<Env = unknown> {
    constructor(ctx: object, env: Env);
    protected readonly env: Env;
  }
}
