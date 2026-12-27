import { useId, useState } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { HotspotDisc } from './hotspot-disc';
import { ChevronRightIcon } from './signboard-icons';
import { kindOfPlace } from './signboard-places';
import { SearchTile } from '../maps/search-tile';
import { KIND_WORD, placeSummary } from '../panels/place-summary';
import type { Place } from '../panels/places';

interface ChosenAreaProps {
  place: Place;
  onTakeOff: () => void;
}

/** An area a signboard is on: what it is made of, each of its hotspots on asking, and ✕. */
export function ChosenArea({ place, onTakeOff }: ChosenAreaProps) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const hasMany = place.boxes.length > 1;
  return (
    <li data-testid="chosen-place" className="flex flex-col p-2">
      <div className="flex items-center gap-3">
        <SearchTile kind={kindOfPlace(place)} />
        <span className="flex min-w-0 flex-1 flex-col break-words">
          <span className="text-base/6 font-medium text-para-text-primary">{place.label}</span>
          <span className="text-sm/5 text-para-text-secondary">
            {hasMany ? `Whole area · ${placeSummary(place.boxes)}` : KIND_WORD[kindOfPlace(place)]}
          </span>
        </span>
        {/* At the panel's edge: their tooltips stand to the left, where they are read whole. */}
        <span className="flex shrink-0">
          {hasMany && (
            <IconButton
              variant="plain"
              size="small"
              tooltip="right"
              label={`${isOpen ? 'Hide' : 'Show'} what is in ${place.label}`}
              aria-expanded={isOpen}
              aria-controls={isOpen ? listId : undefined}
              icon={
                <span className={cn('block *:size-full', isOpen ? '-rotate-90' : 'rotate-90')}>
                  <ChevronRightIcon />
                </span>
              }
              onClick={() => setIsOpen(!isOpen)}
            />
          )}
          <IconButton
            variant="plain"
            size="small"
            tooltip="right"
            label={`Take off ${place.label}`}
            icon={<CloseIcon />}
            onClick={onTakeOff}
          />
        </span>
      </div>
      {hasMany && isOpen && (
        <ul id={listId} aria-label={`In ${place.label}`} className="flex flex-col pt-1 pl-13">
          {place.boxes.map((box) => (
            <li
              key={box.id}
              className="flex items-center gap-2.5 py-1.5 text-sm/5 text-para-text-primary"
            >
              <HotspotDisc kind={box.kind} />
              <span className="min-w-0 break-words">{box.name}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
