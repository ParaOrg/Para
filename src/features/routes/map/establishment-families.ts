import { ESTABLISHMENT_COLOURS } from '@/design-system/foundation/establishment-colours';

/*
 * The establishments' families: what a marker's colour says it is. A kind, a terminal or an
 * Overture place belongs to one (establishment-kinds.ts); its name is written in the family's
 * darker shade (establishment-name-colour.ts). Like the kinds, this is in the establishments' own
 * chunk: none of it is in the opening code.
 */

export type EstablishmentFamily =
  | 'food'
  | 'shopping'
  | 'money'
  | 'health'
  | 'education'
  | 'transport'
  | 'services'
  | 'safety'
  | 'park';

/** Each family's marker colour, as the map paints it (tokens.css, Map/Establishment/…). */
export const FAMILY_COLOUR: Record<EstablishmentFamily, string> = {
  food: ESTABLISHMENT_COLOURS['Map/Establishment/Food/surface'],
  shopping: ESTABLISHMENT_COLOURS['Map/Establishment/Shopping/surface'],
  money: ESTABLISHMENT_COLOURS['Map/Establishment/Money/surface'],
  health: ESTABLISHMENT_COLOURS['Map/Establishment/Health/surface'],
  education: ESTABLISHMENT_COLOURS['Map/Establishment/Education/surface'],
  transport: ESTABLISHMENT_COLOURS['Map/Establishment/Transport/surface'],
  services: ESTABLISHMENT_COLOURS['Map/Establishment/Services/surface'],
  safety: ESTABLISHMENT_COLOURS['Map/Establishment/Safety/surface'],
  park: ESTABLISHMENT_COLOURS['Map/Establishment/Park/surface'],
};
