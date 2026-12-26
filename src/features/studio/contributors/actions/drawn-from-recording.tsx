import { useMemo, type ReactNode } from 'react';

import type { ContributionSource } from './contribution-start';
import { FromRecording } from './from-recording';
import { modeHint, modeOfRide } from './ride-mode';
import { DrawingOriginContext, type DrawingOrigin } from '../../panels/drawing-origin';

interface DrawnFromRecordingFormProps {
  source: ContributionSource | null;
  onForget: () => void;
  children: ReactNode;
}

/** Gives the form of a route drawn from a recording what came along with its line. */
export function DrawnFromRecordingForm({
  source,
  onForget,
  children,
}: DrawnFromRecordingFormProps) {
  const origin = useMemo((): DrawingOrigin | null => {
    if (source?.kind !== 'direction') return null;
    const { names, ride } = source;
    return {
      mode: modeOfRide(ride),
      // After a reload the ride it was is not known: the form says nothing of it.
      hintOf: (mode) => (names ? modeHint(ride, mode) : undefined),
      section: <FromRecording source={source} onForget={onForget} />,
    };
  }, [source, onForget]);
  return <DrawingOriginContext value={origin}>{children}</DrawingOriginContext>;
}
