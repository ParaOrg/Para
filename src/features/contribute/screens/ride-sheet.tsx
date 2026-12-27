import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

import {
  BusIcon,
  EJeepIcon,
  FerryIcon,
  JeepneyIcon,
  TrainIcon,
  UvExpressIcon,
} from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { RIDE_CHOICES, RIDE_LABEL, type RideChoice } from './ride-choices';
import { CheckIcon } from '../common/history-icons';
import { RecordingIcon } from '../common/recording-icon';
import { Sheet, SheetHeader } from '../common/sheet';
import type { RideKind } from '../storage/recording-schema';

/** Each choice's icon, from the vehicle sprite; Others has Figma's three dots. */
const RIDE_ICON: Record<RideChoice, ReactNode> = {
  Jeep: <JeepneyIcon />,
  'E-Jeep': <EJeepIcon />,
  'UV Express': <UvExpressIcon />,
  Bus: <BusIcon />,
  Train: <TrainIcon />,
  Ferry: <FerryIcon />,
  Other: <RecordingIcon name="others" className="size-full" />,
};

/** How far each arrow key moves along the tiles, which are three to a row. */
const KEY_STEP: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 3,
  ArrowLeft: -1,
  ArrowUp: -3,
};

interface RideSheetProps {
  /** The ride picked so far, marked among the tiles; null for none. */
  rideKind: RideKind | null;
  /** A tile picked: the sheet closes with it. */
  onPick: (rideKind: RideChoice) => void;
  /** Closed with nothing changed. */
  onClose: () => void;
}

/**
 * "What did you ride?" (3b, 5449:7983): a tile for each ride, three to a row. The tiles are a
 * radio group: the arrow keys move between them, and Enter or Space picks one.
 */
export function RideSheet({ rideKind, onPick, onClose }: RideSheetProps) {
  const titleId = useId();
  // The tiles' one Tab stop (a roving tabindex): the picked ride, or the first, then wherever focus
  // has gone among them.
  const [tabTile, setTabTile] = useState<RideChoice>(
    () => RIDE_CHOICES.find((kind) => kind === rideKind) ?? 'Jeep',
  );
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const step = KEY_STEP[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const tiles =
      event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
    tiles?.[at + step]?.focus();
  };

  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      <SheetHeader id={titleId} title="What did you ride?" onClose={onClose} />
      <div role="radiogroup" aria-labelledby={titleId} className="grid grid-cols-3 gap-3">
        {RIDE_CHOICES.map((kind, at) => {
          const isPicked = kind === rideKind;
          return (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={isPicked}
              tabIndex={kind === tabTile ? 0 : -1}
              onFocus={() => setTabTile(kind)}
              onClick={() => onPick(kind)}
              onKeyDown={(event) => handleKeyDown(event, at)}
              className={cn(
                'relative flex h-22 flex-col items-center justify-center gap-2 rounded-2xl text-sm/5 text-content-primary outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-offset-2 active:bg-surface-secondary',
                isPicked
                  ? 'border-2 border-parabrand-800 bg-parabrand-100 font-bold'
                  : 'border border-border-secondary',
              )}
            >
              <span aria-hidden className="size-7 *:size-full">
                {RIDE_ICON[kind]}
              </span>
              {RIDE_LABEL[kind]}
              {isPicked && (
                <span
                  aria-hidden
                  className="absolute top-2 right-2 size-4.5 text-parabrand-800 *:size-full"
                >
                  <CheckIcon />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
