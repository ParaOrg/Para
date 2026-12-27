import { useMedia } from './use-media';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import { useIsWideScreen } from '../panels/use-is-wide-screen';

/** Tall enough for a strip along the map's foot to leave a map over it. */
const TALL_SCREEN = '(min-height: 35rem)';

/** Where an opened recording's strip is: beside the panel, under it, or (null) in it. */
export type StripPlace = 'beside' | 'under' | null;

export interface PanelPlace {
  /** The panel is a sheet over the map's foot, not a card floating over its left. */
  isPhone: boolean;
  strip: StripPlace;
}

/** Where the Contributors map's panel stands on this screen, and an opened recording's strip. */
export function usePanelPlace(): PanelPlace {
  const isPhone = useIsPhoneScreen();
  const isWide = useIsWideScreen();
  const isTall = useMedia(TALL_SCREEN);
  const atFoot = isWide ? 'beside' : 'under';
  return { isPhone, strip: isTall && !isPhone ? atFoot : null };
}
