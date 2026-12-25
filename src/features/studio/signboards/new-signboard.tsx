import type { MapLibreMap } from 'maplibre-gl';
import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { LibraryTitle } from './library-title';
import { PictureBox } from './picture-box';
import { SamePictureBox } from './same-picture-box';
import { SignboardForm } from './signboard-form';
import { usePickedPicture } from './use-picked-picture';
import type { Signboard } from '../data/signboard-library-read';
import { useSaveSignboardMutation } from '../data/use-save-signboard-mutation';
import { useSignboardTakenOutMutation } from '../data/use-signboard-taken-out-mutation';
import { useSignboardDrop } from '../panels/use-signboard-drop';

interface NewSignboardProps {
  /** The library, the ones taken out too: a picture is told apart from all of them. */
  signboards: readonly Signboard[];
  hotspots: HotspotRow[];
  /** The map beside it, to pick a hotspot on; null where it covers the map. */
  map: MapLibreMap | null;
  routesOf: (signboard: Signboard) => number;
  /** Saved: the file a way lists to show it. */
  onSaved: (fileName: string) => void;
  /** The picture is one the library has, and that one is taken. */
  onUse: (signboard: Signboard) => void;
  onBack: () => void;
}

/**
 * A new signboard (Figma 5488:11801): its picture first, an SVG picked or dropped, then its name
 * and hotspots. A picture the library already keeps offers that signboard instead.
 */
export function NewSignboard({
  signboards,
  hotspots,
  map,
  routesOf,
  onSaved,
  onUse,
  onBack,
}: NewSignboardProps) {
  const titleId = useId();
  const input = useRef<HTMLInputElement>(null);
  const { picture, problem, pick } = usePickedPicture();
  const save = useSaveSignboardMutation();
  const putBack = useSignboardTakenOutMutation();
  // Not while its own save is on its way or done: the library read after it has the new one.
  const same =
    !save.isPending && !save.isSuccess
      ? signboards.find((s) => s.fingerprint === picture?.fingerprint)
      : undefined;
  const choose = () => input.current?.click();
  const { isDragging, dropProps } = useSignboardDrop((files) => {
    save.reset();
    void pick(files);
  }, save.isPending);

  const box = (
    <PictureBox src={picture?.src ?? null} isDropTarget={isDragging}>
      {!same && (
        <Button
          variant="secondary"
          size="small"
          label={picture ? 'Choose another' : 'Choose an SVG file'}
          onClick={choose}
        />
      )}
      {!picture && <p className="text-xs/4 text-text-tertiary">or drop it here, up to 100 kB</p>}
      {problem && (
        <p role="alert" className="text-center text-sm/5 text-content-error">
          {problem}
        </p>
      )}
    </PictureBox>
  );

  return (
    <section aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col" {...dropProps}>
      <div className="shrink-0 p-4">
        <LibraryTitle id={titleId} title="New signboard" onBack={onBack} />
      </div>
      {picture && !same ? (
        <SignboardForm
          initial={{ name: '', hotspotIds: [] }}
          hotspots={hotspots}
          map={map}
          picture={box}
          problem={save.error?.message ?? null}
          isSaving={save.isPending}
          onSave={(facts) =>
            save.mutate(
              { id: null, picture, ...facts },
              { onSuccess: () => onSaved(picture.fileName) },
            )
          }
          onCancel={onBack}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
          {box}
          {same && (
            <SamePictureBox
              signboard={same}
              routes={routesOf(same)}
              problem={putBack.error?.message ?? null}
              isSaving={putBack.isPending}
              onUse={() => {
                if (!same.isTakenOut) return onUse(same);
                putBack.mutate(
                  { id: same.id, isTakenOut: false },
                  { onSuccess: () => onUse(same) },
                );
              }}
              onChooseAnother={choose}
            />
          )}
        </div>
      )}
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
          save.reset();
          if (files.length > 0) void pick(files);
        }}
      />
    </section>
  );
}
