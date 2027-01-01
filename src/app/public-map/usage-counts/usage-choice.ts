import * as z from 'zod/mini';

/** The switch as a commuter finds it: `refused` where the browser asks sites not to track. */
export type UsageChoice = 'on' | 'off' | 'refused';

/** Where "off" is kept: the one thing the usage counts ever keep on the phone, and only if said. */
const KEY = 'para.usage-counts';
const keptSchema = z.literal('off');

/** Said on a phone that can't keep it: off for this visit. */
let isOffHere = false;

/** Global Privacy Control: the browser asks every site not to track. */
const isRefused = (): boolean =>
  'globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true;

/** Read each time, so an "off" said in another tab holds here too. */
function isTurnedOff(): boolean {
  try {
    return isOffHere || keptSchema.safeParse(localStorage.getItem(KEY)).success;
  } catch {
    // Storage is blocked, so no "off" was kept: this visit's own answer stands.
    return isOffHere;
  }
}

/** Whether the commuter's visits may be counted: on, until they or their browser say no. */
export function usageChoice(): UsageChoice {
  if (isRefused()) return 'refused';
  return isTurnedOff() ? 'off' : 'on';
}

/** Keeps the commuter's answer. On again leaves nothing on the phone. */
export function keepUsageChoice(choice: 'on' | 'off'): void {
  isOffHere = choice === 'off';
  try {
    if (choice === 'off') localStorage.setItem(KEY, choice);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: the answer holds for this visit alone (isOffHere).
  }
}
