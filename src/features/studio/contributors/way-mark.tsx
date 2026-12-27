import type { ComponentType } from 'react';

import { EndIcon, StartIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { WayPoint } from './along-the-way';
import { FlagIcon, PauseIcon } from './recording-icons';

type MarkKind = WayPoint['kind'];

/** S and E are cut out of their discs, which the white behind shows through. */
const END_LOOK = {
  start: { Icon: StartIcon, colour: 'text-green-10' },
  end: { Icon: EndIcon, colour: 'text-orange-10' },
} satisfies Partial<Record<MarkKind, { Icon: ComponentType; colour: string }>>;

const DISC_LOOK = {
  flag: { Icon: FlagIcon, ground: 'bg-map-trail-flag' },
  hinto: { Icon: PauseIcon, ground: 'bg-para-text-secondary' },
} satisfies Partial<Record<MarkKind, { Icon: ComponentType; ground: string }>>;

interface WayMarkProps {
  kind: MarkKind;
}

/** What something along a recording is, a disc as its pin on the map has it: S, a flag, a pause, E. */
export function WayMark({ kind }: WayMarkProps) {
  if (kind === 'flag' || kind === 'hinto') {
    const { Icon, ground } = DISC_LOOK[kind];
    return (
      <span
        className={cn(
          'grid size-full place-items-center rounded-full text-para-text-inverse',
          ground,
        )}
      >
        <span className="size-2/3 *:size-full">
          <Icon />
        </span>
      </span>
    );
  }
  const { Icon, colour } = END_LOOK[kind];
  return (
    <span className={cn('block size-full rounded-full bg-para-surface-raised *:size-full', colour)}>
      <Icon />
    </span>
  );
}
