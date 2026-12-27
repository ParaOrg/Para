import { useId, type Ref } from 'react';

import { Switch } from '@/design-system/primitives/switch';

import { SignboardPicture } from './signboard-picture';
import type { WaySwitch } from './signboard-way-switch';
import type { Signboard } from '../data/signboard-library-read';

interface CollectionCardProps {
  signboard: Signboard;
  /** Its areas and how many routes show it: "SM Fairview · 6 routes". */
  detail: string;
  /** Its switch for the route the window was opened from; null while that route is being read. */
  way?: WaySwitch | null;
  /** The button that opens it. */
  openRef?: Ref<HTMLButtonElement>;
  onOpen: () => void;
}

/** One signboard of the collection (Figma 183:546): a press opens it, its switch puts it on the route. */
export function CollectionCard({ signboard, detail, way, openRef, onOpen }: CollectionCardProps) {
  const nameId = useId();
  const switchId = useId();
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl p-2 text-sm/5 hover:bg-para-surface-hover">
      <button
        type="button"
        ref={openRef}
        data-testid="collection-card"
        onClick={onOpen}
        className="flex w-full flex-1 flex-col gap-2 rounded-md text-left"
      >
        <SignboardPicture src={signboard.src} size="card" />
        <span className="flex w-full flex-col break-words">
          <span id={nameId} className="font-semibold text-para-text-primary">
            {signboard.name}
          </span>
          <span className="text-para-text-secondary">{detail}</span>
        </span>
      </button>
      {way !== undefined && (
        <div className="flex h-6 items-center gap-2">
          <span id={switchId} className="min-w-0 flex-1 text-para-text-primary">
            On this route
          </span>
          {way && (
            <Switch
              state={way.isOn ? 'on' : 'rest'}
              labelledBy={`${nameId} ${switchId}`}
              disabled={way.lockedReason !== null}
              onClick={way.onSwitch}
            />
          )}
        </div>
      )}
    </li>
  );
}
