import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { LibraryMarks } from './library-marks';
import { NewPictureBox } from './new-picture-box';
import { SamePictureBox } from './same-picture-box';
import { SignboardFields } from './signboard-fields';
import { SignboardFormFoot } from './signboard-form-foot';
import { useAreaRings } from './use-area-rings';
import { usePickedPicture } from './use-picked-picture';
import { useSignboardForm } from './use-signboard-form';
import { ReadingSheet } from '../common/reading-sheet';
import type { Signboard } from '../data/signboard-library-read';
import { useSaveSignboardMutation } from '../data/use-save-signboard-mutation';
import { useSignboardTakenOutMutation } from '../data/use-signboard-taken-out-mutation';
import { useSignboardDrop } from '../panels/use-signboard-drop';

interface NewSignboardProps {
  /** The library, the ones taken out too: a picture is told apart from all of them. */
  signboards: readonly Signboard[];
  hotspots: HotspotRow[];
  /** Where its board stands over its places; null while the map is another of the studio's. */
  map: MapLibreMap | null;
  /** The map is beside the panel, to pick a hotspot on; not on a phone, where the panel covers it. */
  canPickOnMap: boolean;
  routesOf: (signboard: Signboard) => number;
  /** Saved: the file a way lists to show it. */
  onSaved: (fileName: string) => void;
  /** The picture is one the library has, and that one is taken. */
  onUse: (signboard: Signboard) => void;
  onBack: () => void;
}

/**
 * A new signboard (Figma 69:1312): its picture first, an SVG picked or dropped, then its name
 * and hotspots. A picture the library already keeps offers that signboard instead.
 */
export function NewSignboard({
  signboards,
  hotspots,
  map,
  canPickOnMap,
  routesOf,
  onSaved,
  onUse,
  onBack,
}: NewSignboardProps) {
  const input = useRef<HTMLInputElement>(null);
  const { picture, problem, pick } = usePickedPicture();
  const save = useSaveSignboardMutation();
  const putBack = useSignboardTakenOutMutation();
  // Not while its own save is on its way or done: the library read after it has the new one.
  const same =
    !save.isPending && !save.isSuccess
      ? signboards.find((s) => s.fingerprint === picture?.fingerprint)
      : undefined;
  const isNew = picture !== null && !same;
  const form = useSignboardForm({
    initial: { name: '', hotspotIds: [] },
    hotspots,
    map: isNew && canPickOnMap ? map : null,
    isSaving: save.isPending,
    onSave: (facts) => {
      if (!picture) return;
      save.mutate({ id: null, picture, ...facts }, { onSuccess: () => onSaved(picture.fileName) });
    },
  });
  useAreaRings(isNew ? map : null, form.hotspotIds, hotspots);
  const take = (files: readonly File[]) => {
    save.reset();
    void pick(files);
  };
  const { isDragging, dropProps } = useSignboardDrop(take, save.isPending);
  const choose = () => input.current?.click();
  const handleUse = (signboard: Signboard) => {
    if (!signboard.isTakenOut) return onUse(signboard);
    putBack.mutate({ id: signboard.id, isTakenOut: false }, { onSuccess: () => onUse(signboard) });
  };

  return (
    <>
      <ReadingSheet
        testId="card"
        label="New signboard"
        title="New signboard"
        smallLine={picture ? 'Not saved' : 'Its picture first'}
        backLabel="Back"
        onBack={onBack}
        opensAt="full"
        foot={
          isNew && (
            <SignboardFormFoot
              formId={form.id}
              isSaving={save.isPending}
              problem={save.error?.message ?? null}
              onCancel={onBack}
            />
          )
        }
      >
        <div className="flex flex-col gap-5" {...dropProps}>
          <NewPictureBox
            src={picture?.src ?? null}
            isDropTarget={isDragging}
            problem={problem}
            onChoose={same ? undefined : choose}
          />
          {same && (
            <SamePictureBox
              signboard={same}
              routes={routesOf(same)}
              problem={putBack.error?.message ?? null}
              isSaving={putBack.isPending}
              onUse={() => handleUse(same)}
              onChooseAnother={choose}
            />
          )}
          {isNew && <SignboardFields form={form} hotspots={hotspots} hasMap={canPickOnMap} />}
        </div>
        <input
          ref={input}
          data-testid="new-signboard-file"
          type="file"
          aria-label="The signboard's SVG file"
          accept=".svg,image/svg+xml"
          hidden
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = '';
            if (files.length > 0) take(files);
          }}
        />
      </ReadingSheet>
      {map && isNew && (
        <LibraryMarks
          map={map}
          signboards={[{ src: picture.src, hotspotIds: form.hotspotIds }]}
          hotspots={hotspots}
        />
      )}
    </>
  );
}
