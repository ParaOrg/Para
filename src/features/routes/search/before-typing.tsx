import { CategoryChips } from './category-chips';
import { ChipPlaces } from './chip-places';
import { RecentPicksList } from './recent-picks-list';
import type { BeforeTypingState } from './use-before-typing';

interface BeforeTypingProps {
  /** The search's state with nothing typed (useBeforeTyping). */
  typing: BeforeTypingState;
}

/**
 * What the field shows before anything is typed (Figma frame 2, 5388:2784): the chips, then
 * Recents, or the picked chip's places in their place. Drawn where the results go: a phone's
 * raised sheet, the wide map's panel.
 */
export function BeforeTyping({ typing }: BeforeTypingProps) {
  const { listId, picked, activeIndex } = typing;
  return (
    <div className="flex flex-col pb-2">
      <CategoryChips
        picked={picked}
        canListNear={typing.canListNear}
        onToggle={typing.toggleChip}
      />
      {picked ? (
        <ChipPlaces
          id={listId}
          kind={picked}
          places={typing.places}
          activeIndex={activeIndex}
          source={typing.placesSource}
          onPick={typing.pick}
        />
      ) : (
        <RecentPicksList
          id={listId}
          listed={typing.recents.listed}
          activeIndex={activeIndex}
          onPick={typing.pick}
          onForget={typing.recents.forget}
          onClear={typing.clear}
          onFocusField={typing.focusField}
        />
      )}
    </div>
  );
}
