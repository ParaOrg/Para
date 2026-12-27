import type { ReactNode } from 'react';

import { HistoryIcon } from '@/features/routes/search/search-icons';
import { HintuanIcon, TerminalIcon } from '@/shared/ui/route-icons';

import { RouteLetterIcon } from './new-menu-icons';
import { StudioIcon } from '../common/studio-icon';
import type { HotspotKind } from '../drawing/drawing-types';
import { SearchIcon } from '../osm-routes/osm-table-icons';

/** What New offers (NewMenu), in its order: three kinds of route, two of place, and a signboard. */
export type NewChoice = 'route' | 'osm' | 'old-para' | 'signboard' | HotspotKind;

interface Choice {
  choice: NewChoice;
  title: string;
  /** One line that says what it is, or where it starts from. */
  description: string;
  icon: ReactNode;
  /** The tile the icon stands on: a place's own colour on the map, and grey for the rest. */
  tileClassName: string;
}

const GREY_TILE = 'bg-para-surface-sunken text-para-icon-primary';

export const ROUTE_CHOICES: Choice[] = [
  {
    choice: 'route',
    title: 'Route',
    description: 'Lines you can ride by jeep, e-jeep, UV Express or bus.',
    icon: <RouteLetterIcon />,
    tileClassName: GREY_TILE,
  },
  {
    choice: 'osm',
    title: 'Route from OSM',
    description: 'Start a route from an OpenStreetMap route’s line.',
    icon: <SearchIcon />,
    tileClassName: GREY_TILE,
  },
  {
    choice: 'old-para',
    title: 'Route from old Para',
    description: 'Start a route from one of the old Para app’s routes.',
    icon: <HistoryIcon />,
    tileClassName: GREY_TILE,
  },
];

export const PLACE_CHOICES: Choice[] = [
  {
    choice: 'terminal',
    title: 'Terminal',
    description: 'Where rides start, wait and fill up with passengers.',
    icon: <TerminalIcon />,
    tileClassName: 'bg-map-hotspots-card-terminal-surface text-para-icon-on-action',
  },
  {
    choice: 'hintuan',
    title: 'Hintuan',
    description: 'Places along the way where you can wait and get on.',
    icon: <HintuanIcon />,
    tileClassName: 'bg-map-hotspots-card-hintuan-surface text-para-icon-on-action',
  },
];

export const SIGNBOARD_CHOICE: Choice = {
  choice: 'signboard',
  title: 'Signboard',
  description: 'The board a jeep shows, for a whole hintuan area.',
  icon: <StudioIcon sign="picture" />,
  tileClassName: GREY_TILE,
};
