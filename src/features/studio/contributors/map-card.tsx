import { useId, useState } from 'react';

import {
  ChevronDownIcon,
  EyeClosedIcon,
  EyeOpenIcon,
} from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { MAP_CHOICES, type MapChoicesProps } from './map-choices';
import { MapChoicesStatus } from './map-choices-status';

interface MapCardProps extends MapChoicesProps {
  /** On a tablet, where it would cover the map: its name alone until pressed. */
  isFolding: boolean;
}

/**
 * On the map (the studio's Figma, J11): what the map shows of the recordings, and Para's own
 * routes, at the map's top right; beside the map's tools on a screen too short for them at its foot.
 */
export function MapCard({ shown, onChange, isFolding, ...status }: MapCardProps) {
  const headingId = useId();
  const listId = useId();
  const [isUnfolded, setIsUnfolded] = useState(false);
  return (
    <section
      aria-labelledby={headingId}
      className="absolute top-3 right-19 z-10 flex w-62 flex-col gap-1 rounded-2xl bg-para-surface-raised px-2 py-2 font-sn-pro text-para-text-primary shadow-large lg:top-4 lg:py-3 tools-foot:right-3 lg:tools-foot:right-4"
    >
      <h2 id={headingId} className="text-sm/5 font-semibold">
        {isFolding ? (
          <button
            type="button"
            aria-expanded={isUnfolded}
            aria-controls={isUnfolded ? listId : undefined}
            onClick={() => setIsUnfolded((was) => !was)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1"
          >
            On the map
            <span aria-hidden className={cn('size-4 *:size-full', isUnfolded && 'rotate-180')}>
              <ChevronDownIcon />
            </span>
          </button>
        ) : (
          <span className="block px-2 py-1">On the map</span>
        )}
      </h2>
      {(!isFolding || isUnfolded) && (
        <>
          <ul id={listId} className="flex flex-col gap-1">
            {MAP_CHOICES.map(({ id, label, Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={shown[id]}
                  onClick={() => onChange(id, !shown[id])}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg p-2 text-left text-sm/5 font-medium hover:bg-para-surface-hover',
                    !shown[id] && 'text-para-text-secondary',
                  )}
                >
                  <span aria-hidden className="size-4.5 *:size-full">
                    <Icon />
                  </span>
                  <span className="flex-1">{label}</span>
                  <span aria-hidden className="size-4.5 *:size-full">
                    {shown[id] ? <EyeOpenIcon /> : <EyeClosedIcon />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <MapChoicesStatus {...status} />
        </>
      )}
    </section>
  );
}
