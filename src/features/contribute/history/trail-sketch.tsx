import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import type { Mode } from '@/features/routes/model/ride-recording';

import { sketchLines } from './trail-sketch-paths';
import type { RecordingTrail } from '../map/recording-trail';

/** The card's picture box, in CSS pixels: Figma's 91 by 120. */
const WIDTH = 91;
const HEIGHT = 120;

/** Each mode's line as the map draws it, in the recording's one blue: walked dots, ridden solid. */
const DASH: Record<Mode, string | undefined> = { walk: '0 5', ride: undefined };

interface TrailSketchProps {
  trail: RecordingTrail;
}

/** The whole trail drawn on the card's plain ground, for a recording with no picture of the map. */
export function TrailSketch({ trail }: TrailSketchProps) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden
      className="size-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {sketchLines(trail, WIDTH, HEIGHT).map((line, index) => (
        <path
          // A trail's runs never reorder: their place in it is who they are.
          key={index}
          d={line.d}
          stroke={MAP_COLOURS['Map/Trail/recording']}
          strokeWidth={3}
          strokeDasharray={DASH[line.mode]}
        />
      ))}
    </svg>
  );
}
