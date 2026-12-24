import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { bboxOf, type LngLat } from '@/shared/utils/geo';
import { noop } from '@/shared/utils/noop';

import type { ContributionSource, ContributionStart, UploadNames } from './contribution-start';
import { recordContributionUses } from '../../data/contributions-write';
import { fetchContributionsWithHintoIn } from '../../data/hintos-read';
import { DRAWN_FROM_UNAVAILABLE } from '../../data/upload-available';
import { useUploadCheck } from '../../data/use-contributions-query';
import type { Drawing } from '../../drawing/use-drawing';

/** The part of a drawing the start needs; the Playground's own state. */
type StartableDrawing = Pick<
  Drawing,
  'drawing' | 'area' | 'upload' | 'denyUpload' | 'startWithPoints' | 'loadArea' | 'isTurned'
>;

interface UseContributionStartOptions {
  map: MapLibreMap | null;
  draw: StartableDrawing;
  /** Says something in the Playground's toast. */
  setNotice: (text: string | null) => void;
}

/**
 * A drawing that came from an upload: Use this line and Draw a hintuan here
 * begin it, and its save records which uploads it came from
 * (`contribution_use`). The upload is the drawing's own (`upload`), so it
 * lasts as long as the drawing does, over a reload too.
 */
export function useContributionStart({ map, draw, setNotice }: UseContributionStartOptions) {
  const { upload } = draw;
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
      setNotice('Finish or cancel the drawing in progress first, then start again.');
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

  /**
   * Before a save: throws when the upload the drawing began from is no longer available, even once
   * said not to be from it, as the line under it is still the upload's. The
   * database refuses only the record of its use (`contribution_use`), which is written after.
   */
  const checkSource = async () => {
    if (upload && !(await askUpload(upload.id))) throw new Error(DRAWN_FROM_UNAVAILABLE);
  };

  /** After a save: records the uploads the saved direction or hintuan came from; a failure is said. */
  const recordSaved = async (subjectId: string, ring: readonly LngLat[]) => {
    if (!source || !upload) return;
    try {
      const contributionIds =
        source.kind === 'direction' ? [upload.id] : await fetchContributionsWithHintoIn(ring);
      await recordContributionUses(
        contributionIds.map((contributionId) => ({ contributionId, kind: source.kind, subjectId })),
      );
    } catch (err) {
      setNotice(
        `Saved, but ${err instanceof Error ? err.message : 'the recordings it came from were not recorded.'}`,
      );
      // Perhaps withdrawn since the save asked: a no is kept, so it leaves the map. Unanswered, the
      // notice above has said what matters.
      askUpload(upload.id).catch(noop);
    }
  };

  return { source, begin, forget: draw.denyUpload, checkSource, recordSaved };
}
