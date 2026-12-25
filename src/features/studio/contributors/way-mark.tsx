import { EndIcon, StartIcon } from '@/shared/ui/route-icons';

import type { WayPoint } from './along-the-way';
import { FlagIcon, PauseIcon } from './recording-icons';

interface WayMarkProps {
  kind: WayPoint['kind'];
}

/** What a row along the way is, as its pin on the map draws it: S, a flag, a pause, E. */
export function WayMark({ kind }: WayMarkProps) {
  if (kind === 'flag') {
    return (
      <span className="grid size-6 place-items-center rounded-full bg-map-trail-end text-text-on-fill ring-2 ring-bg-surface">
        <span className="size-3.5 *:size-full">
          <FlagIcon />
        </span>
      </span>
    );
  }
  if (kind === 'hinto') {
    return (
      <span className="grid size-6 place-items-center bg-bg-surface">
        <span className="grid size-5 place-items-center rounded-full border-2 border-map-trail-end bg-bg-surface text-map-trail-end">
          <span className="size-3 *:size-full">
            <PauseIcon />
          </span>
        </span>
      </span>
    );
  }
  return (
    <span className="block size-6 rounded-full bg-bg-surface text-map-trail-end *:size-full">
      {kind === 'start' ? <StartIcon /> : <EndIcon />}
    </span>
  );
}
