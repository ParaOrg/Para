import type { KeyboardEventHandler, Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { PLACE_CHOICES, ROUTE_CHOICES, SIGNBOARD_CHOICE, type NewChoice } from './new-menu-choices';

interface NewMenuListProps {
  id: string;
  ref: Ref<HTMLDivElement>;
  /** Whether a choice is on offer: a start with nowhere to go is left out. */
  isOffered: (choice: NewChoice) => boolean;
  onChoose: (choice: NewChoice) => void;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
}

/**
 * The things an editor can add (Figma B4, 66:5738; N3, 170:519): three kinds of route, two kinds of
 * place and a signboard, a rule between them, each with one line that says what it is.
 */
export function NewMenuList({ id, ref, isOffered, onChoose, onKeyDown }: NewMenuListProps) {
  const rowOf = ({ choice, title, description, icon, tileClassName }: (typeof ROUTE_CHOICES)[0]) =>
    isOffered(choice) && (
      <button
        key={choice}
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={() => onChoose(choice)}
        className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-para-surface-hover focus-visible:bg-para-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-para-border-focus active:bg-para-surface-pressed"
      >
        <span
          aria-hidden
          className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tileClassName)}
        >
          <span className="size-6 *:size-full">{icon}</span>
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-base/6 font-medium text-para-text-primary">{title}</span>
          <span className="text-sm/5 text-para-text-secondary">{description}</span>
        </span>
      </button>
    );

  return (
    <div
      ref={ref}
      id={id}
      role="menu"
      tabIndex={-1}
      aria-label="New"
      onKeyDown={onKeyDown}
      className="flex flex-col gap-1 font-sn-pro outline-none"
    >
      {ROUTE_CHOICES.map(rowOf)}
      <MenuRule />
      {PLACE_CHOICES.map(rowOf)}
      {isOffered('signboard') && <MenuRule />}
      {rowOf(SIGNBOARD_CHOICE)}
    </div>
  );
}

function MenuRule() {
  return <div role="separator" className="mx-2 border-t border-para-border-subtle" />;
}
