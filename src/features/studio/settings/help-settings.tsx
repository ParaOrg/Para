import type { Ref } from 'react';

import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { SettingsSection } from './settings-section';
import { MENU_ITEM, MENU_WORDS } from '../common/menu-look';
import { StudioIcon } from '../common/studio-icon';

interface HelpSettingsProps {
  /** For the focus to come back to from the shortcuts. */
  shortcutsRef: Ref<HTMLButtonElement>;
  onOpenShortcuts: () => void;
  onOpenSources: () => void;
}

/** Each row's sign lines up with the words above, its ground reaching past them. */
const ROW = cn(MENU_ITEM, MENU_WORDS.default, '-mx-2 w-[calc(100%+1rem)] max-sm:min-h-11');

/** Settings' Help: the drawing's keys, where there is a keyboard, and where the map comes from. */
export function HelpSettings({ shortcutsRef, onOpenShortcuts, onOpenSources }: HelpSettingsProps) {
  return (
    <SettingsSection title="Help">
      <div className="flex flex-col gap-1">
        <button
          ref={shortcutsRef}
          type="button"
          onClick={onOpenShortcuts}
          className={cn(ROW, 'max-sm:hidden')}
        >
          <span className="size-4 shrink-0 text-para-icon-secondary">
            <StudioIcon sign="keyboard" />
          </span>
          Keyboard shortcuts
        </button>
        <button type="button" onClick={onOpenSources} className={ROW}>
          <span aria-hidden className="size-4 shrink-0 text-para-icon-secondary *:size-full">
            <InformationIcon />
          </span>
          Map data sources
        </button>
      </div>
    </SettingsSection>
  );
}
