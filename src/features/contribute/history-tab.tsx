import { useState, type ComponentProps } from 'react';

import { lazyScreens } from './lazy-screens';
import { historyChunk } from './screen-loaders';

/**
 * History, at once if its chunk is here, else lazily: decided once as it opens, so the chunk
 * arriving later never swaps it for another and resets its scroll, menus and focus.
 */
export function HistoryTab(props: ComponentProps<typeof lazyScreens.history>) {
  const [Screen] = useState(() => historyChunk.loaded()?.HistoryView ?? lazyScreens.history);
  return <Screen {...props} />;
}
