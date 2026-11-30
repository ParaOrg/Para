import type { EstablishmentTier } from './establishment-kinds';

/*
 * How the everyday places give way, so that a phone screen at neighbourhood zoom (z15 to z16)
 * shows about 12 to 15 places, the most important first, as Apple Maps does (the owner's study of
 * it): without this, collisions alone leave 40 to 70. The everyday errands and the rest (tiers 2
 * and 3), the pawnshops and Overture's places each keep clear room around their marker, and show
 * only with their name. The malls and the other big places (tiers 0 and 1) are placed before them
 * and keep MapLibre's defaults, so their marker stays where their name does not fit.
 */

/** An everyday place's room around its marker, in pixels, and its name required. */
export const EVERYDAY_PLACE_LAYOUT = { 'icon-padding': 30, 'text-optional': false } as const;

/** Whether a tier's places give way as the everyday ones do (EVERYDAY_PLACE_LAYOUT). */
export function isEverydayTier(tier: EstablishmentTier): boolean {
  return tier >= 2;
}
