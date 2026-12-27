import { useId, type KeyboardEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import type { NewChoice } from './new-menu-choices';
import { AddIcon } from './new-menu-icons';
import { NewMenuList } from './new-menu-list';
import { NewSheet } from './new-sheet';
import { useNewMenu } from './use-new-menu';
import { MENU } from '../common/menu-look';
import { useMedia } from '../contributors/use-media';
import type { HotspotKind } from '../drawing/drawing-types';

interface NewMenuProps {
  /** Whether the map is there to draw on. */
  isReady: boolean;
  /** Owned by the workshop, which keeps it while the menu is away (a drawing, the list). */
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onNewRoute: () => void;
  /** Start from an OSM route (.scratch/osm-route-start); without it, the choice is not offered. */
  onNewFromOsm?: () => void;
  /** Start from an old Para route (.scratch/old-para-routes); without it, not offered. */
  onNewFromOldPara?: () => void;
  onNewHotspot: (kind: HotspotKind) => void;
  /** Without it, signed out, a signboard is not offered. */
  onNewSignboard?: () => void;
}

/**
 * New, the studio's one way to add something (Figma B4, 66:5738): a menu under its button, and on
 * a phone a sheet over the page's foot. It rests until the map is there to draw on.
 */
export function NewMenu({
  isReady,
  isOpen,
  onOpenChange,
  onNewRoute,
  onNewFromOsm,
  onNewFromOldPara,
  onNewHotspot,
  onNewSignboard,
}: NewMenuProps) {
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown } = useNewMenu(isOpen, onOpenChange);
  const isWide = useMedia('(width >= 40rem)');
  // Offered only when its handler is given.
  const onlyIfGiven: Partial<Record<NewChoice, () => void>> = {
    osm: onNewFromOsm,
    'old-para': onNewFromOldPara,
    signboard: onNewSignboard,
  };

  const handleChoose = (choice: NewChoice) => {
    onOpenChange(false);
    if (choice === 'route') onNewRoute();
    else if (choice === 'terminal' || choice === 'hintuan') onNewHotspot(choice);
    else onlyIfGiven[choice]?.();
  };
  // In the sheet Tab goes on to its ✕, as in any dialog; from the menu it leaves and closes it.
  const handleSheetKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') handleMenuKeyDown(event);
  };

  const list = (
    <NewMenuList
      id={menuId}
      ref={menuRef}
      isOffered={(choice) => !(choice in onlyIfGiven) || !!onlyIfGiven[choice]}
      onChoose={handleChoose}
      onKeyDown={isWide ? handleMenuKeyDown : handleSheetKeyDown}
    />
  );

  return (
    <div ref={rootRef} className="relative flex">
      <Button
        ref={triggerRef}
        variant="primary"
        firstIcon={<AddIcon />}
        label="New"
        aria-label="New route, terminal or hintuan"
        disabled={!isReady}
        onClick={() => onOpenChange(!isOpen)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
      />
      {isOpen &&
        (isWide ? (
          <div
            className={cn(
              MENU,
              'absolute top-full left-0 z-10 mt-2 max-h-[calc(100cqh-6rem)] w-90 max-w-[calc(100cqw-2rem)] overflow-y-auto overscroll-contain rounded-2xl',
            )}
          >
            {list}
          </div>
        ) : (
          <NewSheet onClose={() => onOpenChange(false)}>{list}</NewSheet>
        ))}
    </div>
  );
}
