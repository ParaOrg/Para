import { useContext, type ComponentProps, type Ref } from 'react';

import { MapSwitch } from '@/features/studio';

import { MapBandContext } from './map-band-context';

interface StudioTopBarProps extends ComponentProps<typeof MapSwitch> {
  /** The band's element; the map's own band hands it on through MapBandContext instead. */
  bandRef?: Ref<HTMLDivElement>;
}

/**
 * The studio's top bar with its map switch, over the map only: on a computer the left panel area
 * runs the full height beside it. Everything on the map starts below it. Provisional until the
 * owner's Figma frame.
 */
export function StudioTopBar({ bandRef, ...switchProps }: StudioTopBarProps) {
  const mapBandRef = useContext(MapBandContext);
  return (
    <div
      ref={bandRef ?? mapBandRef ?? undefined}
      data-testid="studio-top-bar"
      className="relative flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center justify-center border-b border-border-primary bg-surface px-4 pt-[env(safe-area-inset-top)]"
    >
      <MapSwitch {...switchProps} />
    </div>
  );
}
