import { ESTABLISHMENT_COLOURS } from '@/design-system/foundation/establishment-colours';

import type { EstablishmentFamily } from './establishment-families';

/**
 * Each family's name colour, as the map writes a place's name beside its marker (tokens.css,
 * Map/Establishment/…/content): a darker shade of the marker's FAMILY_COLOUR, which is too light
 * for text on the name's halo.
 */
export const FAMILY_TEXT_COLOUR: Record<EstablishmentFamily, string> = {
  food: ESTABLISHMENT_COLOURS['Map/Establishment/Food/content'],
  shopping: ESTABLISHMENT_COLOURS['Map/Establishment/Shopping/content'],
  money: ESTABLISHMENT_COLOURS['Map/Establishment/Money/content'],
  health: ESTABLISHMENT_COLOURS['Map/Establishment/Health/content'],
  education: ESTABLISHMENT_COLOURS['Map/Establishment/Education/content'],
  transport: ESTABLISHMENT_COLOURS['Map/Establishment/Transport/content'],
  services: ESTABLISHMENT_COLOURS['Map/Establishment/Services/content'],
  safety: ESTABLISHMENT_COLOURS['Map/Establishment/Safety/content'],
  park: ESTABLISHMENT_COLOURS['Map/Establishment/Park/content'],
};
