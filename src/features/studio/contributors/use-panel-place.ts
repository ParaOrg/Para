import type { PanelPlace } from './fit-room';
import { useMedia } from './use-media';
import { useIsWideScreen } from '../panels/use-is-wide-screen';

/** Tailwind's `sm`, where the panel over the map is a card at its left (contributors-panel.tsx). */
const CARD_SCREEN = '(min-width: 40rem)';
/** Tall enough for a strip along the map's foot to leave a map over it. */
const TALL_SCREEN = '(min-height: 35rem)';

/** Where the panel stands, and whether an opened recording's strip has the map's foot to itself. */
export function usePanelPlace(): { panel: PanelPlace; isStripAtFoot: boolean } {
  const isBeside = useIsWideScreen();
  const isCard = useMedia(CARD_SCREEN);
  const isTall = useMedia(TALL_SCREEN);
  const over = isCard ? 'card' : 'sheet';
  return { panel: isBeside ? 'beside' : over, isStripAtFoot: isCard && isTall };
}
