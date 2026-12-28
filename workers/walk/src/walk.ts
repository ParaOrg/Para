// A walk from one Durable Object's container, and the deploy's check walk.
import type { ContainerKeeper } from './container-keeper';
import { routePath, toWalkAnswer } from './osrm';
import type { CheckResult, DurableObjectStorage, WalkAnswer, WalkEnds } from './types';

/** osrm-routed answers a walk in milliseconds; the site Worker gives up at 4 s in all. */
const OSRM_TIMEOUT_MS = 3000;

/** The deploy's check walk: Quiapo Church to Quezon Boulevard, a case of the walk suite. */
export const CHECK_WALK: WalkEnds = { from: [120.9837, 14.5987], to: [120.9852, 14.6008] };
/** A container woken for the check stays awake SLEEP_AFTER_MS: at most once an hour per image. */
export const CHECK_EVERY_MS = 60 * 60 * 1000;
const CHECK_KEY = 'check';

/**
 * The walk between two ends. A cold container takes seconds to start; `keepGoing` lets that start
 * finish when the caller gives up, so the next walk finds it ready.
 */
export async function walkWith(
  keeper: Pick<ContainerKeeper, 'ready' | 'fetch'>,
  ends: WalkEnds,
  keepGoing: (promise: Promise<unknown>) => void,
): Promise<WalkAnswer> {
  const ready = keeper.ready();
  keepGoing(ready);
  await ready;
  const response = await keeper.fetch(routePath(ends.from, ends.to), OSRM_TIMEOUT_MS);
  return toWalkAnswer(response.status, await response.json());
}

const isCheckRecord = (value: unknown): value is { image: string; at: number } =>
  typeof value === 'object' &&
  value !== null &&
  typeof Reflect.get(value, 'image') === 'string' &&
  typeof Reflect.get(value, 'at') === 'number';

/**
 * The check walk, which wakes the container: once for every new image, else once an hour, so even
 * a leaked check token cannot keep a container awake through /check. A check that failed may be
 * asked again.
 */
export async function checkWith(
  storage: DurableObjectStorage,
  image: string,
  now: number,
  walk: (ends: WalkEnds) => Promise<WalkAnswer>,
): Promise<CheckResult> {
  const last = await storage.get(CHECK_KEY);
  if (isCheckRecord(last) && last.image === image && now - last.at < CHECK_EVERY_MS) {
    return { isChecked: false, because: 'checked-recently' };
  }
  const answer = await walk(CHECK_WALK);
  await storage.put(CHECK_KEY, { image, at: now });
  return { isChecked: true, metres: answer.walk ? answer.walk.metres : null };
}
