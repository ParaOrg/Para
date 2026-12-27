import { useId, useState, type KeyboardEvent, type MouseEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';
import { ChevronDownIcon, ReloadIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { ReleaseNotesList } from './release-notes-list';
import type { ReleaseNotes } from './whats-new-schema';

interface UpdateCardProps {
  /** The waiting version's notes; null while they load, or when there are none to be had. */
  notes: ReleaseNotes | null;
  /** Update Para: the waiting version takes over and the page reloads. */
  onUpdate: () => void;
  /** Later: the card goes for this visit. */
  onLater: () => void;
  /**
   * See all changes' address: the changelog page's. Handed in, as is the click, by the page's own
   * code: this card's chunk importing the address's module would take it in, and the page would
   * open with the card (vite.config.ts, `whats-new`).
   */
  allChangesHref: string;
  /** A click on See all changes: a plain one opens the page over the map (openWhatsNewFromLink). */
  onSeeAllChanges: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * A new version waiting (Figma "Proposal: Update dialog", option C): one row over the map, the
 * Reload icon, "A new Para is ready" and Update. "See what's new" opens the newest release's
 * changes in place, with See all changes (the changelog page, every version) and Later beside
 * Update Para. It never covers the map unless it is opened, and it never updates on its own: a
 * reload mid-ride would drop the selected route.
 *
 * Not a dialog, so it keeps no focus: the toggle says whether it is open (aria-expanded), and
 * Escape folds it and puts the focus back on the toggle. Without notes, the row offers Later in
 * the toggle's place. The folded row stays one line, 76 tall, as the page's offsets sum it: under
 * 320 wide (a 320 phone's card) the icon gives way so the words fit.
 */
export function UpdateCard({
  notes,
  onUpdate,
  onLater,
  allChangesHref,
  onSeeAllChanges,
}: UpdateCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();
  const toggleId = useId();
  const panelId = useId();

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || !isOpen) return;
    setIsOpen(false);
    document.getElementById(toggleId)?.focus();
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape is caught once on the card, wherever the focus is inside it; every control in it is a button or a link
    <section
      data-testid="update-card"
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      className="@container flex w-full flex-col gap-4 rounded-3xl bg-surface p-3 font-sn-pro shadow-large"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="hidden size-10 shrink-0 place-items-center rounded-full bg-surface-secondary text-brand-surface *:size-7 @xs:grid"
        >
          <ReloadIcon />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <h2
            id={titleId}
            className="text-sm/5 font-semibold whitespace-nowrap text-content-primary"
          >
            A new Para is ready
          </h2>
          {notes ? (
            <Button
              key="toggle"
              id={toggleId}
              variant="plain"
              size="small"
              label={isOpen ? 'Hide what’s new' : 'See what’s new'}
              lastIcon={
                <span className={cn('block size-full *:size-full', isOpen && 'rotate-180')}>
                  <ChevronDownIcon />
                </span>
              }
              aria-expanded={isOpen}
              aria-controls={isOpen ? panelId : undefined}
              onClick={() => setIsOpen(!isOpen)}
            />
          ) : (
            <Button key="later" variant="plain" size="small" label="Later" onClick={onLater} />
          )}
        </div>
        {!isOpen && (
          <Button
            variant="primary"
            size="small"
            label="Update"
            data-testid="update"
            onClick={onUpdate}
          />
        )}
      </div>
      {notes && isOpen && (
        <div id={panelId} className="flex flex-col gap-4">
          <p className="text-sm/5 text-content-tertiary">
            Updating restarts the map. Best done when you’re not on a ride.
          </p>
          {/* A long release scrolls here, the buttons staying in sight; Tab reaches it. */}
          <div
            role="region"
            aria-label="What’s new"
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a region that scrolls must take the focus, so the keyboard can scroll it
            tabIndex={0}
            className="max-h-75 overflow-y-auto overscroll-contain"
          >
            <ReleaseNotesList notes={notes} />
          </div>
          {/* Every version, the newest's among them (Figma 5097:3266): a link to the page's
          address, as the credits' sheet's row is, so it opens in a new tab too; a plain tap, in place. */}
          <div className="flex">
            <ButtonLink
              href={allChangesHref}
              variant="plain"
              size="small"
              label="See all changes"
              lastIcon={
                <span className="block size-full -rotate-90 *:size-full">
                  <ChevronDownIcon />
                </span>
              }
              onClick={onSeeAllChanges}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" label="Later" onClick={onLater} />
            <Button variant="primary" label="Update Para" data-testid="update" onClick={onUpdate} />
          </div>
        </div>
      )}
    </section>
  );
}
