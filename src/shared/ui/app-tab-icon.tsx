import type { AppTab } from '@/shared/config/app-tabs';
import { cn } from '@/shared/utils/cn';

import './app-tab-icons.css';

interface AppTabIconProps {
  tab: AppTab;
}

const ICON_CLASSES = {
  map: 'app-tab-icon-map',
  record: 'app-tab-icon-record',
  account: 'app-tab-icon-account',
} satisfies Record<AppTab, string>;

/** An app tab's icon, 24 square, in the colour of the words beside it. */
export function AppTabIcon({ tab }: AppTabIconProps) {
  return <span aria-hidden className={cn('app-tab-icon size-6', ICON_CLASSES[tab])} />;
}
