import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';

import { ContainerKeeper } from './container-keeper';
import { handleRequest, walkThroughPool } from './front';
import { LOCATION_HINT, SLEEP_AFTER_MS } from './pool';
import type {
  CheckResult,
  DurableObjectState,
  Env,
  InstanceHealth,
  WalkAnswer,
  WalkEnds,
  WalkerApi,
} from './types';
import { checkWith, walkWith } from './walk';

/**
 * The walking service, `para-walk` (.scratch/walking-router/README.md; workers/walk/README.md):
 * osrm-routed in a container per Durable Object, a fixed pool of them (pool.ts). The site Worker
 * asks a walk through its service binding, `env.WALK.walk({ from, to })`.
 */

/** One instance of the pool: a Durable Object and its container. */
export class Walker extends DurableObject<Env> implements WalkerApi {
  private readonly state: DurableObjectState;
  private readonly keeper: ContainerKeeper;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = ctx.container;
    if (!container) throw new Error('para-walk: no container (wrangler.jsonc, containers)');
    this.state = ctx;
    this.keeper = new ContainerKeeper(container, SLEEP_AFTER_MS);
    // A restarted Durable Object has no inactivity timeout: set it again on a running container.
    if (container.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(SLEEP_AFTER_MS));
    }
  }

  walk(ends: WalkEnds): Promise<WalkAnswer> {
    return walkWith(this.keeper, ends, (promise) => this.state.waitUntil(promise));
  }

  health(): Promise<InstanceHealth> {
    return this.keeper.health();
  }

  check(): Promise<CheckResult> {
    return checkWith(this.state.storage, this.keeper.image, Date.now(), (ends) => this.walk(ends));
  }
}

const walkerOf =
  (env: Env) =>
  (name: string): WalkerApi =>
    env.WALKERS.get(env.WALKERS.idFromName(name), { locationHint: LOCATION_HINT });

export default class WalkService extends WorkerEntrypoint<Env> {
  /** This Worker's own address: /health and /check only, and only with the check token. */
  fetch(request: Request): Promise<Response> {
    return handleRequest(request, walkerOf(this.env), this.env.WALK_CHECK_TOKEN);
  }

  /** A walk, for the site Worker's service binding. The ends are checked again here. */
  walk(ends: unknown): Promise<WalkAnswer> {
    return walkThroughPool(ends, walkerOf(this.env));
  }
}
