import type { ExpressionSpecification, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import {
  ESTABLISHMENT_FILL_ZOOM,
  drawCellLayer,
  type CellFeature,
  type CellLayer,
} from './establishment-cell-layer';
import { EXTRA_FAMILY, EXTRA_KIND_GLYPH, establishmentImageOf } from './establishment-kinds';
import { FAMILY_TEXT_COLOUR } from './establishment-name-colour';
import { EVERYDAY_PLACE_LAYOUT } from './establishment-spacing';
import { PLACE_NAME_HALO, placeNameLayout } from './place-name-looks';
import type { EstablishmentCell } from '../published/establishment-file-schema';
import { establishmentFiles } from '../published/fetch-establishments';

/*
 * The establishments the basemap's tiles lack (.scratch/establishments, step E3b): pawnshops,
 * remittance and bayad centers, read from Para's own establishment files, only the cells in view
 * and only from EXTRA_MIN_ZOOM in (establishment-cell-layer.ts).
 */

export const EXTRA_MIN_ZOOM = ESTABLISHMENT_FILL_ZOOM;
export const EXTRA_SOURCE = 'establishments-extra';

const EXTRA_KINDS = Object.keys(EXTRA_KIND_GLYPH);

/** A cell's pawnshops and remittance centres as map points, by kind and name. */
export function extraFeatures(cell: EstablishmentCell): CellFeature[] {
  return cell.establishments
    .filter(([, kind]) => EXTRA_KINDS.includes(kind))
    .map(([id, kind, lng, lat, name]) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [lng, lat] },
      properties: { id, kind, name: name ?? '' },
    }));
}

const IMAGE: ExpressionSpecification = [
  'match',
  ['get', 'kind'],
  'pawnshop',
  establishmentImageOf(EXTRA_KIND_GLYPH.pawnshop),
  establishmentImageOf(EXTRA_KIND_GLYPH.remittance),
];

/**
 * A layer of places from Para's cell files, styled as the basemap's establishments are
 * (establishments.ts): from EXTRA_MIN_ZOOM, the marker and its name beside it in the label tiers'
 * tier 5 (place-name-looks.ts), giving way as an everyday place does (establishment-spacing.ts).
 */
export function cellSymbolLayer(
  id: string,
  image: ExpressionSpecification,
  textColour: string | ExpressionSpecification,
): SymbolLayerSpecification {
  return {
    id,
    type: 'symbol',
    source: id,
    minzoom: EXTRA_MIN_ZOOM,
    layout: {
      ...placeNameLayout(5),
      'icon-image': image,
      'text-field': ['get', 'name'],
      ...EVERYDAY_PLACE_LAYOUT,
    },
    paint: { 'text-color': textColour, ...PLACE_NAME_HALO },
  };
}

export const EXTRA_LAYER = cellSymbolLayer(EXTRA_SOURCE, IMAGE, FAMILY_TEXT_COLOUR[EXTRA_FAMILY]);

const EXTRAS: CellLayer<EstablishmentCell> = {
  layer: EXTRA_LAYER,
  files: establishmentFiles,
  features: extraFeatures,
  // Under the schools, markets and police (establishments.ts' tier 2), and so under the malls far
  // over them: a pawnshop inside a mall never hides its name.
  under: ['establishments-2'],
  failure: 'The map could not draw its pawnshops.',
};

/** The pawnshops' layer under the anchor, drawn from the cells in view (drawCellLayer). Once per map. */
export function drawEstablishmentExtras(map: MapLibreMap): void {
  drawCellLayer(map, EXTRAS);
}
