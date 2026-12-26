import { useId, useState, type ComponentType } from 'react';

import { Button } from '@/design-system/primitives/button';
import {
  ChevronDownIcon,
  EyeClosedIcon,
  EyeOpenIcon,
} from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import type { OnTheMap } from './on-the-map';
import { FlagIcon, PauseIcon, RecordIcon, RoutesIcon } from './recording-icons';

const CHOICES: readonly { id: keyof OnTheMap; label: string; Icon: ComponentType }[] = [
  { id: 'recordings', label: 'Recordings', Icon: RecordIcon },
  { id: 'hintos', label: 'Hintos', Icon: PauseIcon },
  { id: 'flags', label: 'Flagged stops', Icon: FlagIcon },
  { id: 'routes', label: 'Routes on the map', Icon: RoutesIcon },
];

interface MapCardProps {
  shown: OnTheMap;
  onChange: (id: keyof OnTheMap, isShown: boolean) => void;
  /** The hintos or the stops asked for are being read. */
  isReading: boolean;
  /** Some of them could not be. */
  hasFailed: boolean;
  onRetry: () => void;
  /** On a phone, where it would cover the map: its name alone until pressed. */
  isFolding: boolean;
}

/** On the map (5455:8343), beside the map tools: what the map shows of the recordings listed, and Para's own routes. */
export function MapCard({
  shown,
  onChange,
  isReading,
  hasFailed,
  onRetry,
  isFolding,
}: MapCardProps) {
  const headingId = useId();
  const listId = useId();
  const [isUnfolded, setIsUnfolded] = useState(false);
  const isOpen = !isFolding || isUnfolded;
  return (
    <section
      aria-labelledby={headingId}
      className="absolute top-4 right-19 z-10 flex w-62 flex-col gap-3 rounded-2xl bg-bg-surface p-4 font-sn-pro shadow-large max-lg:top-[calc(1rem+var(--map-safe-top))] max-lg:w-auto max-lg:py-2"
    >
      <h2 id={headingId} className="text-base/6 font-bold text-text-primary">
        {isFolding ? (
          <button
            type="button"
            aria-expanded={isUnfolded}
            aria-controls={isUnfolded ? listId : undefined}
            onClick={() => setIsUnfolded((was) => !was)}
            className="flex w-full items-center justify-between gap-2"
          >
            On the map
            <span aria-hidden className={cn('size-4 *:size-full', isUnfolded && 'rotate-180')}>
              <ChevronDownIcon />
            </span>
          </button>
        ) : (
          'On the map'
        )}
      </h2>
      {isOpen && (
        <>
          <ul id={listId} className="flex flex-col gap-3">
            {CHOICES.map(({ id, label, Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={shown[id]}
                  onClick={() => onChange(id, !shown[id])}
                  className="flex w-full items-center gap-2.5 text-left text-sm/5 font-medium"
                >
                  <span aria-hidden className="size-5 text-text-primary *:size-full">
                    <Icon />
                  </span>
                  <span
                    className={cn(
                      'flex-1',
                      shown[id] ? 'text-text-primary' : 'text-text-secondary',
                    )}
                  >
                    {label}
                  </span>
                  <span aria-hidden className="size-5 text-text-primary *:size-full">
                    {shown[id] ? <EyeOpenIcon /> : <EyeClosedIcon />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="text-xs/4 text-text-tertiary empty:hidden">
            {isReading && 'Reading them…'}
            {hasFailed && !isReading && 'They could not be read.'}
          </p>
          {hasFailed && !isReading && (
            <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
          )}
        </>
      )}
    </section>
  );
}
