import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { LibraryMarks } from './library-marks';
import { PictureBox } from './picture-box';
import { SignboardFields } from './signboard-fields';
import { SignboardFormFoot } from './signboard-form-foot';
import { routeCount, type SignboardRoute } from './signboard-routes';
import { SignboardRoutesList } from './signboard-routes-list';
import { SignboardWaySwitch, type WaySwitch } from './signboard-way-switch';
import { TakeOutDialog } from './take-out-dialog';
import { useAreaRings } from './use-area-rings';
import { useSignboardForm } from './use-signboard-form';
import { ReadingSheet } from '../common/reading-sheet';
import type { Signboard } from '../data/signboard-library-read';
import { useSaveSignboardMutation } from '../data/use-save-signboard-mutation';
import { useSignboardTakenOutMutation } from '../data/use-signboard-taken-out-mutation';
import { DeleteIcon } from '../drawing/draw-toolbar-icons';
import { MenuButton } from '../panels/menu-button';
import { MoreIcon } from '../panels/route-line-icons';

interface SignboardPageProps {
  signboard: Signboard;
  hotspots: HotspotRow[];
  /** Where its board stands over its places; null while the map is another of the studio's. */
  map: MapLibreMap | null;
  /** The map is beside the panel, to pick a hotspot on; not on a phone, where the panel covers it. */
  canPickOnMap: boolean;
  routes: readonly SignboardRoute[];
  /** Null while the way's list can't be changed: the draft is being read, or can't be. */
  way: WaySwitch | null;
  /** Saved, taken out, or left: back to the list. */
  onDone: () => void;
}

const MENU = [
  {
    id: 'take-out',
    label: 'Take out of the library',
    icon: <DeleteIcon />,
    isDestructive: true,
  },
];

/** One signboard (Figma 69:1690): its picture, name and hotspots, and the routes that show it. */
export function SignboardPage({
  signboard,
  hotspots,
  map,
  canPickOnMap,
  routes,
  way,
  onDone,
}: SignboardPageProps) {
  const [isAsking, setIsAsking] = useState(false);
  const save = useSaveSignboardMutation();
  const takeOut = useSignboardTakenOutMutation();
  const form = useSignboardForm({
    initial: signboard,
    hotspots,
    map: canPickOnMap ? map : null,
    isSaving: save.isPending,
    onSave: (facts) =>
      save.mutate({ id: signboard.id, picture: null, ...facts }, { onSuccess: onDone }),
  });
  useAreaRings(map, form.hotspotIds, hotspots);
  return (
    <>
      <ReadingSheet
        testId="card"
        label={signboard.name}
        title={signboard.name}
        smallLine={`On ${routeCount(routes.length)}`}
        backLabel="Back"
        onBack={onDone}
        opensAt="full"
        menu={
          <MenuButton
            label="More"
            icon={<MoreIcon />}
            look="small-icon"
            choices={MENU}
            onChoose={() => setIsAsking(true)}
          />
        }
        foot={
          <SignboardFormFoot
            formId={form.id}
            isSaving={save.isPending}
            problem={save.error?.message ?? null}
            onCancel={onDone}
          />
        }
      >
        <PictureBox src={signboard.src} />
        <SignboardFields form={form} hotspots={hotspots} hasMap={canPickOnMap}>
          <hr className="border-para-border-subtle" />
          {way && <SignboardWaySwitch way={way} />}
          <SignboardRoutesList routes={routes} />
        </SignboardFields>
      </ReadingSheet>
      {map && (
        <LibraryMarks
          map={map}
          signboards={[{ src: signboard.src, hotspotIds: form.hotspotIds }]}
          hotspots={hotspots}
        />
      )}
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
    </>
  );
}
