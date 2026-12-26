import type { MapLibreMap } from 'maplibre-gl';
import { useId, useState } from 'react';

import { Switch } from '@/design-system/primitives/switch';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { LibraryTitle } from './library-title';
import { PictureBox } from './picture-box';
import { SignboardForm } from './signboard-form';
import type { SignboardRoute } from './signboard-routes';
import { SignboardRoutesList } from './signboard-routes-list';
import { TakeOutDialog } from './take-out-dialog';
import type { Signboard } from '../data/signboard-library-read';
import { useSaveSignboardMutation } from '../data/use-save-signboard-mutation';
import { useSignboardTakenOutMutation } from '../data/use-signboard-taken-out-mutation';
import { MenuButton } from '../panels/menu-button';
import { MoreIcon } from '../panels/route-line-icons';

/** Whether the way on the route card shows the signboard, and switching it. */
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

interface SignboardPageProps {
  signboard: Signboard;
  hotspots: HotspotRow[];
  /** The map beside it, to pick a hotspot on; null where it covers the map. */
  map: MapLibreMap | null;
  routes: readonly SignboardRoute[];
  /** Null while the way's list can't be changed: the draft is being read, or can't be. */
  way: WaySwitch | null;
  /** Saved, taken out, or left: back to the list. */
  onDone: () => void;
}

const MENU = [{ id: 'take-out', label: 'Take out of the library', isDestructive: true }] as const;

/** One signboard (Figma 5485:10417): its picture, name and hotspots, and the routes that show it. */
export function SignboardPage({
  signboard,
  hotspots,
  map,
  routes,
  way,
  onDone,
}: SignboardPageProps) {
  const titleId = useId();
  const wayId = useId();
  const lockedId = useId();
  const [isAsking, setIsAsking] = useState(false);
  const save = useSaveSignboardMutation();
  const takeOut = useSignboardTakenOutMutation();
  return (
    <section aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 p-4">
        <LibraryTitle
          id={titleId}
          title={signboard.name}
          onBack={onDone}
          action={
            <MenuButton
              label="More"
              icon={<MoreIcon />}
              look="small-icon"
              choices={MENU}
              onChoose={() => setIsAsking(true)}
            />
          }
        />
      </div>
      <SignboardForm
        initial={signboard}
        hotspots={hotspots}
        map={map}
        picture={<PictureBox src={signboard.src} />}
        problem={save.error?.message ?? null}
        isSaving={save.isPending}
        onSave={(facts) =>
          save.mutate({ id: signboard.id, picture: null, ...facts }, { onSuccess: onDone })
        }
        onCancel={onDone}
      >
        {way && (
          <div className="flex w-full flex-col gap-1">
            <div className="flex w-full items-center gap-3">
              <span id={wayId} className="min-w-0 flex-1 text-sm/5 font-semibold text-text-primary">
                {way.label}
              </span>
              <Switch
                state={way.isOn ? 'on' : 'rest'}
                labelledBy={wayId}
                disabled={way.lockedReason !== null}
                aria-describedby={way.lockedReason === null ? undefined : lockedId}
                onClick={way.onSwitch}
              />
            </div>
            {way.lockedReason && (
              <p id={lockedId} role="status" className="text-xs/4 text-text-tertiary">
                {way.lockedReason}
              </p>
            )}
            {way.problem && (
              <p role="alert" className="text-sm/5 text-content-error">
                {way.problem}
              </p>
            )}
          </div>
        )}
        <SignboardRoutesList routes={routes} />
      </SignboardForm>
      {isAsking && (
        <TakeOutDialog
          name={signboard.name}
          routes={routes.length}
          problem={takeOut.error?.message ?? null}
          isSaving={takeOut.isPending}
          onKeep={() => {
            setIsAsking(false);
            takeOut.reset();
          }}
          onTakeOut={() =>
            takeOut.mutate({ id: signboard.id, isTakenOut: true }, { onSuccess: onDone })
          }
        />
      )}
    </section>
  );
}
