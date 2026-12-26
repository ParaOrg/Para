import { useQueryClient } from '@tanstack/react-query';
import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { bboxOf, type LngLat } from '@/shared/utils/geo';
import { noop } from '@/shared/utils/noop';

import type { ContributionSource, ContributionStart, UploadNames } from './contribution-start';
import { notRecorded } from './not-recorded';
import { recordUses, withUses } from './record-uses';
import { RecordingGoneError } from '../../data/contributions-write';
import { fetchContributionsWithHintoIn } from '../../data/hintos-read';
import { reviewKeys } from '../../data/review-keys';
import { DRAWN_FROM_UNAVAILABLE } from '../../data/upload-available';
import { useUploadCheck } from '../../data/use-contributions-query';
import type { Drawing } from '../../drawing/use-drawing';
import type { SaveSource } from '../../panels/save-source';
import type { SaveToast } from '../../panels/save-toasts';

/** The part of a drawing the start needs; the Playground's own state. */
type StartableDrawing = Pick<
  Drawing,
  | 'drawing'
  | 'area'
  | 'upload'
  | 'denyUpload'
  | 'startWithPoints'
  | 'loadArea'
  | 'isTurned'
  | 'controlPoints'
>;

interface UseContributionStartOptions {
  map: MapLibreMap | null;
  draw: StartableDrawing;
  /** Says something in the Playground's toast. */
  setNotice: (toast: SaveToast | null) => void;
}

/**
 * A drawing that came from an upload: Use this line and Draw a hintuan here
 * begin it, and its save records which uploads it came from
 * (`contribution_use`). The upload is the drawing's own (`upload`), so it
 * lasts as long as the drawing does, over a reload too.
 */
export function useContributionStart({ map, draw, setNotice }: UseContributionStartOptions) {
  const { upload } = draw;
  const client = useQueryClient();
  const askUpload = useUploadCheck();
  const [names, setNames] = useState<UploadNames | null>(null);
  // The drawing ended, or another one took its place: so did its upload's names.
  if (!upload && names) setNames(null);
  // Worked out from the drawing, which a reload brings back with its upload.
  // Its names are given as the line runs now: Reverse turns them round with it.
  const source: ContributionSource | null =
    !upload || upload.isDenied
      ? null
      : {
          kind: draw.area ? 'hintuan' : 'direction',
          names: names && draw.isTurned ? { start: names.end, end: names.start } : names,
        };

  /** Begins the drawing in the Playground; one already under way is never thrown away. */
  const begin = (next: ContributionStart) => {
    if (draw.drawing) {
      setNotice({
        kind: 'problem',
        text: 'Finish or cancel the drawing in progress first, then start again.',
      });
      return;
    }
    const around: LngLat[] = next.kind === 'direction' ? next.points : next.ring;
    const [west, south, east, north] = bboxOf(around);
    map?.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 80, maxZoom: 18, duration: 0 },
    );
    if (next.kind === 'direction') {
      setNames({ start: next.startName, end: next.endName });
      draw.startWithPoints(next.points, null, next.contributionId);
    } else draw.loadArea('hintuan', null, next.ring, { uploadId: next.contributionId });
  };

  const saveSource: SaveSource = {
    // Even once said not to be from the upload, as the line under it is still the upload's.
    check: async () => {
      if (upload && !(await askUpload(upload.id))) throw new Error(DRAWN_FROM_UNAVAILABLE);
    },
    remember: ({ subjectId, draftOf, remembered }) => {
      if (!upload || !source) return;
      const use = { contributionId: upload.id, kind: source.kind, subjectId, draftOf };
      remembered.current = withUses(remembered.current, [use]);
    },
    record: async ({ intent, ...saved }) => {
      if (!upload) return;
      try {
        // The one it was begun from even with no hinto in the box, as when it was a stop flagged.
        const contributionIds = new Set(source && [upload.id]);
        if (source?.kind === 'hintuan')
          for (const id of await fetchContributionsWithHintoIn(draw.controlPoints))
            contributionIds.add(id);
        const { subjectId, draftOf } = saved;
        const uses = [...contributionIds].flatMap((contributionId) =>
          source ? [{ contributionId, kind: source.kind, subjectId, draftOf }] : [],
        );
        await recordUses(uses, saved);
        // Refused in words only of a line: of a box, a withdrawn recording is left out in silence,
        // and one the drawing is said not to be from is not recorded. So it is asked about last.
        if (source?.kind !== 'direction' && !(await askUpload(upload.id)))
          throw new RecordingGoneError();
      } catch (err) {
        // Perhaps withdrawn since the save asked: a no is kept, so it leaves the map. Unanswered,
        // what is thrown has said what matters.
        askUpload(upload.id).catch(noop);
        // The save stops here, with its draft stored: the map shows it.
        void client.invalidateQueries({ queryKey: reviewKeys.all });
        throw new Error(notRecorded(err, intent), { cause: err });
      }
    },
  };

  return { source, begin, forget: draw.denyUpload, saveSource };
}
