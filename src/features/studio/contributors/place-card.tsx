import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { canDrawHintuan, type WayPoint } from './along-the-way';
import { placeWords } from './place-words';
import type { PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';
import { CardHeading } from '../drawing/card-heading';
import { PlusIcon } from '../osm-routes/osm-table-icons';

interface PlaceCardProps {
  contribution: Contribution;
  place: WayPoint;
  placeOf: PlaceOf;
  /** How far into the recording it is, in metres; null where the trail does not tell. */
  alongM: number | null;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onDrawHintuan: (place: WayPoint) => void;
  onClose: () => void;
}

/** One place along a recording (5457:8892): where, when, what its contributor noted, and a hintuan there. */
export function PlaceCard({
  contribution,
  place,
  placeOf,
  alongM,
  isStarting,
  onDrawHintuan,
  onClose,
}: PlaceCardProps) {
  const headingId = useId();
  const { title, facts, note } = placeWords(contribution, place, placeOf, alongM);
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-testid="place-card"
      className="flex flex-col gap-2.5 p-4 font-sn-pro"
    >
      <CardHeading id={headingId} title={title} detail={facts} onClose={onClose} />
      {note !== null && (
        <p className="max-h-30 overflow-y-auto text-sm/5 wrap-break-word text-text-primary">
          {note}
        </p>
      )}
      {canDrawHintuan(place) && (
        <div>
          <Button
            variant="secondary"
            size="small"
            firstIcon={<PlusIcon />}
            label="Draw a hintuan here"
            disabled={isStarting}
            onClick={() => onDrawHintuan(place)}
          />
        </div>
      )}
    </div>
  );
}
