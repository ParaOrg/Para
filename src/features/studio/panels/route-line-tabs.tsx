import { useRef, type KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

import type { DirectionTab } from './direction-tabs';
import { TAB, TAB_WORDS } from './tab-look';

interface RouteLineTabsProps {
  /** One per direction, the way there first (directionTabs). */
  tabs: readonly DirectionTab[];
  /** The direction shown: its tab is the selected one. */
  selectedId: string;
  /** The id of the panel the tabs show (the detail's body). */
  panelId: string;
  /** A direction's tab picked, one not drawn yet too. */
  onSelect: (tab: DirectionTab) => void;
}

/** A tab's id, from the panel's and its direction's: the panel is labelled by its selected tab. */
export const tabIdOf = (panelId: string, directionId: string): string =>
  `${panelId}-tab-${directionId}`;

/**
 * A route's directions as tabs (Figma 50:223), each named by its bound, along a hairline. The
 * arrow keys move between them, as a tab list's do.
 */
export function RouteLineTabs({ tabs, selectedId, panelId, onSelect }: RouteLineTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined || tabs.length < 2) return;
    event.preventDefault();
    const at = tabs.findIndex((tab) => tab.direction.id === selectedId);
    const next = tabs[(at + step + tabs.length) % tabs.length];
    onSelect(next);
    listRef.current?.querySelector<HTMLElement>(`[data-direction="${next.direction.id}"]`)?.focus();
  };
  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Directions"
      className="flex w-full gap-1 border-b border-para-border-default"
    >
      {tabs.map((tab) => {
        const { id } = tab.direction;
        const isSelected = id === selectedId;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={tabIdOf(panelId, id)}
            data-direction={id}
            aria-selected={isSelected}
            aria-controls={isSelected ? panelId : undefined}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(tab)}
            onKeyDown={handleKeyDown}
            className={cn(TAB_WORDS, TAB[isSelected ? 'selected' : 'rest'])}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
