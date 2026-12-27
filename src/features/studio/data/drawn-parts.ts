import type { DirectionDrawing } from '@/features/routes/model/routes';

/** What was drawn, less the line it makes: the clicks and the stretch between each pair. */
export function drawnPartsOf(raw: {
  control_points: unknown;
  segments: unknown;
}): Pick<DirectionDrawing, 'controlPoints' | 'segments'> {
  const controlPoints: unknown = raw.control_points;
  const segments: unknown = raw.segments;
  return {
    controlPoints: Array.isArray(controlPoints)
      ? // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the drawing columns are stored as given, with no schema yet: .scratch/type-assertions/issues/02-validate-drawing-columns.md
        (controlPoints as DirectionDrawing['controlPoints'])
      : [],
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- as above: .scratch/type-assertions/issues/02-validate-drawing-columns.md
    segments: Array.isArray(segments) ? (segments as DirectionDrawing['segments']) : [],
  };
}
