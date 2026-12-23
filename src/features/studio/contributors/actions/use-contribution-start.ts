import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { bboxOf, type LngLat } from '@/shared/utils/geo';

import type { ContributionSource, ContributionStart, UploadNames } from './contribution-start';
import { recordContributionUses } from '../../data/contributions-write';
import { fetchContributionsWithHintoIn } from '../../data/hintos-read';
import { DRAWN_FROM_UNAVAILABLE, isUploadAvailable } from '../../data/upload-available';
import type { Drawing } from '../../drawing/use-drawing';

/** The part of a drawing the start needs; the Playground's own state. */
type StartableDrawing = Pick<
  Drawing,
  'drawing' | 'area' | 'uploadId' | 'startWithPoints' | 'loadArea'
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
 * (`contribution_use`). The upload is the drawing's own (`uploadId`), so it
 * lasts as long as the drawing does, over a reload too.
 */
export function useContributionStart({ map, draw, setNotice }: UseContributionStartOptions) {
  const { uploadId } = draw;
  const [names, setNames] = useState<UploadNames | null>(null);
  // Not from an upload was said. The line under the drawing is still the upload's, so its save is
  // asked about all the same.
  const [isForgotten, setIsForgotten] = useState(false);
  // The drawing ended, or another one took its place: so did what was said of its upload.
  if (uploadId === null && (names || isForgotten)) {
    setNames(null);
    setIsForgotten(false);
  }
  // Worked out from the drawing, which a reload brings back with its upload.
  const source: ContributionSource | null =
    uploadId === null || isForgotten ? null : { kind: draw.area ? 'hintuan' : 'direction', names };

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
    setIsForgotten(false);
    if (next.kind === 'direction') {
      setNames({ start: next.startName, end: next.endName });
      draw.startWithPoints(next.points, null, next.contributionId);
    } else draw.loadArea('hintuan', null, next.ring, next.contributionId);
  };

  /**
   * Before a save: throws when the upload the drawing began from is no longer available. The
   * database refuses only the record of its use (`contribution_use`), which is written after.
   */
  const checkSource = async () => {
    if (uploadId && !(await isUploadAvailable(uploadId))) throw new Error(DRAWN_FROM_UNAVAILABLE);
  };

  /** After a save: records the uploads the saved direction or hintuan came from; a failure is said. */
  const recordSaved = async (subjectId: string, ring: readonly LngLat[]) => {
    if (!source || !uploadId) return;
    try {
      const contributionIds =
        source.kind === 'direction' ? [uploadId] : await fetchContributionsWithHintoIn(ring);
      await recordContributionUses(
        contributionIds.map((contributionId) => ({ contributionId, kind: source.kind, subjectId })),
      );
    } catch (err) {
      setNotice(
        `Saved, but ${err instanceof Error ? err.message : 'the uploads it came from were not recorded.'}`,
      );
    }
  };

  return { source, begin, forget: () => setIsForgotten(true), checkSource, recordSaved };
}
