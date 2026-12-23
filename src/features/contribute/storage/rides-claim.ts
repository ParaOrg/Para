import type { Recording } from './recording-schema';

/** Whose the phone's rides with no owner are being made, until every one of them has it written. */
const CLAIM_KEY = 'para.contribute.rides-claim';

/** The same in memory: a phone too full to write an owner may be too full to keep this either. */
let claimant: string | null = null;

/** The account the rides with no owner are being given to, or null when none is. */
export function ridesClaimant(): string | null {
  try {
    return localStorage.getItem(CLAIM_KEY) ?? claimant;
  } catch {
    // Storage blocked: what this page remembers stands.
    return claimant;
  }
}

function keepClaimant(next: string | null): void {
  claimant = next;
  try {
    if (next === null) localStorage.removeItem(CLAIM_KEY);
    else localStorage.setItem(CLAIM_KEY, next);
  } catch (error) {
    console.warn('The phone could not keep whose its earlier rides are.', error);
  }
}

/**
 * Gives the rides with no owner to `accountId`, unless another account's claim is still being
 * written: a write the phone refused must not leave them to whoever signs in next. Answers with the
 * account they go to.
 */
export function claimRides(accountId: string): string {
  const holder = ridesClaimant() ?? accountId;
  keepClaimant(holder);
  return holder;
}

/** Lets the claim go once no ride among `all` is left without an owner. */
export function endRidesClaim(all: readonly Recording[]): void {
  if (all.every((ride) => ride.owner !== undefined)) keepClaimant(null);
}
