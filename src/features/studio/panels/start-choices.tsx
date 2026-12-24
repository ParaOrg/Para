import { useId, type ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';

import { RouteLetterIcon } from './new-menu-icons';
import { OsmRouteIcon } from '../drawing/draw-toolbar-icons';

/** A start other than drawing by hand: from an OSM route, or an old Para one. */
export type OtherStart = 'osm' | 'old-para';

interface StartChoicesProps {
  onStartFrom: (start: OtherStart) => void;
}

/**
 * Under the points of a route with none yet (Figma 5448:7511): the two other ways to start it,
 * those the + menu has, an OpenStreetMap line or one of the old app's.
 */
export function StartChoices({ onStartFrom }: StartChoicesProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1 font-sn-pro">
      <h3 id={headingId} className="text-base-lower font-bold text-text-primary">
        Or start from
      </h3>
      <StartChoice
        icon={<OsmRouteIcon />}
        title="A route from OSM"
        description="Trace an OpenStreetMap line"
        onClick={() => onStartFrom('osm')}
      />
      <StartChoice
        icon={<RouteLetterIcon />}
        title="A route from old Para"
        description="Use a line from the old app"
        onClick={() => onStartFrom('old-para')}
      />
    </section>
  );
}

interface StartChoiceProps {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}

function StartChoice({ icon, title, description, onClick }: StartChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl-lower px-1 py-2 text-left hover:bg-bg-fill-secondary"
    >
      <span aria-hidden className="size-5.5 shrink-0 text-text-primary *:size-full">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm/5 font-semibold text-text-primary">{title}</span>
        <span className="text-xs/4 text-text-tertiary">{description}</span>
      </span>
      <span aria-hidden className="size-4.5 shrink-0 -rotate-90 text-text-tertiary *:size-full">
        <ChevronDownIcon />
      </span>
    </button>
  );
}
