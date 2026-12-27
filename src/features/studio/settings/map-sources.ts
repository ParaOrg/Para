import { dataSourceCredits } from '@/features/routes/map/data-source-credits';
import type { MapCredit } from '@/features/routes/map/map-attribution';

/** What only one of the studio's own designs is drawn from, by the design's id. */
const DESIGN_SOURCES: Readonly<Partial<Record<string, MapCredit>>> = {
  satellite: {
    title: '© Esri, Maxar, Earthstar Geographics',
    description: 'The satellite pictures',
    href: 'https://www.esri.com/en-us/legal/copyright-trademarks',
    isCredit: true,
  },
  terrain: {
    title: 'Terrain Tiles',
    description: 'The shape of the hills',
    href: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
    isCredit: true,
  },
};

/** The studio's Map data sources: every map's rows, and what the design shown adds, after Overture's. */
export function mapSources(basemapHost: string, designId: string): readonly MapCredit[] {
  const [para, openStreetMap, overture, ...rest] = dataSourceCredits(basemapHost);
  const design = DESIGN_SOURCES[designId];
  return [para, openStreetMap, overture, ...(design ? [design] : []), ...rest];
}
