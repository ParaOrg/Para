import { useMedia } from '../contributors/use-media';

/** A phone's screen, narrower than Tailwind's `sm`: a drawing's panel is a sheet along the foot. */
export function useIsPhoneScreen(): boolean {
  return useMedia('(width < 40rem)');
}
