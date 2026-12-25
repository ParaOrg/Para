import { FLAG_GRID, FLAG_PATH } from '@/features/routes/map/trail-flag-image';

import {
  CUT_PATHS,
  PAUSE_PATHS,
  RECORD_PATHS,
  ROUTE_PATHS,
  WALK_PATHS,
} from './recording-icon-paths';

interface PathsIconProps {
  paths: readonly string[];
  grid?: number;
}

function PathsIcon({ paths, grid = 20 }: PathsIconProps) {
  return (
    <svg viewBox={`0 0 ${grid} ${grid}`} fill="currentColor" aria-hidden>
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

/** Figma's record: a recording, or one whose ride was not said. */
export function RecordIcon() {
  return <PathsIcon paths={RECORD_PATHS} grid={24} />;
}

/** Figma's pause: a hinto. */
export function PauseIcon() {
  return <PathsIcon paths={PAUSE_PATHS} />;
}

/** The flag of a stop flagged, as its pin on the map has it. */
export function FlagIcon() {
  return <PathsIcon paths={[FLAG_PATH]} grid={FLAG_GRID} />;
}

/** Figma's route: Para's own routes on the map. */
export function RoutesIcon() {
  return <PathsIcon paths={ROUTE_PATHS} />;
}

/** Figma's walk: Lakad. */
export function WalkIcon() {
  return <PathsIcon paths={WALK_PATHS} />;
}

/** Figma's history: a recording that may have been cut. */
export function CutIcon() {
  return <PathsIcon paths={CUT_PATHS} />;
}
