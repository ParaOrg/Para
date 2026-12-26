import { useId, type ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';

import { RouteSign } from '../common/map-signs';

/** A start other than drawing by hand: from an OSM route, or an old Para one. */
export type OtherStart = 'osm' | 'old-para';

interface StartChoicesProps {
  onStartFrom: (start: OtherStart) => void;
}

/**
 * Under the points of a route with none yet (the studio's Figma, D1): the two other ways to start it,
 * those the + menu has, an OpenStreetMap line or one of the old app's.
 */
export function StartChoices({ onStartFrom }: StartChoicesProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex shrink-0 flex-col gap-2 font-sn-pro">
      <h3 id={headingId} className="text-sm/5 font-semibold text-para-text-primary">
        Or start from
      </h3>
      <StartChoice
        icon={<RouteSign />}
        title="A route from OSM"
        description="Trace an OpenStreetMap line"
        onClick={() => onStartFrom('osm')}
      />
      <StartChoice
        icon={<RouteSign />}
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
      className="flex w-full items-center gap-3 rounded-xl border border-para-border-default bg-para-surface-default px-3 py-2.5 text-left hover:bg-para-surface-hover"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-para-surface-selected text-para-icon-action *:size-5"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm/5 font-bold text-para-text-primary">{title}</span>
        <span className="text-sm/5 text-para-text-secondary">{description}</span>
      </span>
      <span aria-hidden className="size-4 shrink-0 -rotate-90 text-para-icon-secondary *:size-full">
        <ChevronDownIcon />
      </span>
    </button>
  );
}
