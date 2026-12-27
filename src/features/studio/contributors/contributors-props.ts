import type { MapLibreMap } from 'maplibre-gl';

import type { Hotspot } from '@/features/routes/model/hotspots';

import type { ContributionStart } from './actions/contribution-start';

export interface StudioContributorsProps {
  map: MapLibreMap | null;
  /** The hotspots Para has, for the places a recording's stops are near. */
  hotspots: readonly Hotspot[];
  /** The left panel area beside the map, where the panel stands on a computer. */
  leftPanel: HTMLElement | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenPlayground: () => void;
  /** Use this line and Draw a hintuan here: the Playground opens with the drawing begun. */
  onStart: (start: ContributionStart) => void;
}
