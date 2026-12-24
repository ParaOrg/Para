import { FOOTSTEPS } from '@/features/routes/map/walk-foot';

/** The Icon Set's footsteps, as the foot along a walked line on the map. */
export function FootstepsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {FOOTSTEPS.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
