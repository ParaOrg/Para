import type { ComponentProps, ReactNode } from 'react';

import type { HotspotKind } from '@/features/routes/model/hotspots';
import { cn } from '@/shared/utils/cn';

import { RIDE_TILE, type RideTone } from '../common/ride-tones';

const TILE = {
  ...RIDE_TILE,
  terminal: 'bg-blue-10 text-para-icon-on-action',
  hintuan: 'bg-green-10 text-para-icon-on-action',
} satisfies Record<RideTone | HotspotKind, string>;

type RouteRowProps = Omit<ComponentProps<'button'>, 'children' | 'className' | 'title' | 'type'> & {
  /** Its sign, on the tile; the words beside it say it too. */
  icon: ReactNode;
  /** The tile's colour: a ride's (rideTone), or a kind of hotspot's. */
  tone: RideTone | HotspotKind;
  name: string;
  detail: string;
};

/** One thing to open from a list (Figma 50:8): its sign on a tile, its name whole, and a line about it. */
export function RouteRow({ icon, tone, name, detail, ...button }: RouteRowProps) {
  return (
    <button
      {...button}
      type="button"
      className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left -outline-offset-2 hover:bg-para-surface-hover focus-visible:bg-para-surface-hover"
    >
      <span
        aria-hidden
        className={cn('grid size-10 shrink-0 place-items-center rounded-xl *:size-6', TILE[tone])}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 break-words">
        <span className="block text-base/6 font-medium text-para-text-primary">{name}</span>
        <span className="block text-sm/5 text-para-text-secondary">{detail}</span>
      </span>
    </button>
  );
}
