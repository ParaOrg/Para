import { useId } from 'react';

import { Switch } from '@/design-system/primitives/switch';

import { PanelNote } from '../common/panel-note';

/** Whether the way on the route panel shows the signboard, and switching it. */
export interface WaySwitch {
  /** "Shown to commuters going northbound". */
  label: string;
  isOn: boolean;
  /** Why the last switch was refused. */
  problem: string | null;
  /** Why it can't be switched: another editor holds the route's draft. Null when it can. */
  lockedReason: string | null;
  onSwitch: () => void;
}

/** A signboard's switch for the way of the route it was opened from (Figma 69:1957). */
export function SignboardWaySwitch({ way }: { way: WaySwitch }) {
  const labelId = useId();
  const noteId = useId();
  return (
    <div className="flex w-full flex-col gap-1 text-sm/5">
      <div className="flex w-full items-center gap-3">
        <span id={labelId} className="min-w-0 flex-1 font-semibold text-para-text-primary">
          {way.label}
        </span>
        <Switch
          state={way.isOn ? 'on' : 'rest'}
          labelledBy={labelId}
          disabled={way.lockedReason !== null}
          aria-describedby={noteId}
          onClick={way.onSwitch}
        />
      </div>
      <p id={noteId} role="status" className="text-para-text-secondary">
        {way.lockedReason ?? 'Switches it on or off for this way of the route.'}
      </p>
      {way.problem && <PanelNote tone="problem">{way.problem}</PanelNote>}
    </div>
  );
}
