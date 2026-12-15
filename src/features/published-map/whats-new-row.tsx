import type { MouseEvent } from 'react';

import { ChevronDownIcon, ReloadIcon } from '@/shared/ui/route-icons';

import { WHATS_NEW_HREF } from './whats-new-address';

interface WhatsNewRowProps {
  /** The newest release's day, "11 Dec 2026": by default the newest this build shipped. */
  updatedOn?: string;
  /** A plain tap: the page opens over the map. */
  onOpen: () => void;
}

/**
 * The first row of the map's ⓘ sheet (Figma "Proposal: Update dialog", 5097:3190): the Reload
 * icon, "What's new in Para", the day of the newest release under it, and a chevron. A link to the
 * page's own address, so it can be opened in a new tab; a plain tap opens it in place.
 *
 * The day comes spelled from the build (vite.config.ts), so the page's opening code carries no
 * date code of its own: the changelog's, in its own chunk, is the only one.
 */
export function WhatsNewRow({ updatedOn = __PARA_NOTES_DAY__, onOpen }: WhatsNewRowProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onOpen();
  };

  return (
    <a
      href={WHATS_NEW_HREF}
      onClick={handleClick}
      className="flex items-center gap-3 rounded-2xl bg-bg-fill-secondary p-3 font-sn-pro"
    >
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-bg-fill-secondary text-brand-surface *:size-5"
      >
        <ReloadIcon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm/5">
        <span className="font-semibold text-text-primary">What’s new in Para</span>
        <span className="text-text-tertiary">Updated {updatedOn}</span>
      </span>
      {/* The sheet's own rows' chevron, 20 across: the chevron-down drawing turned to point on. */}
      <span aria-hidden className="size-5 shrink-0 -rotate-90 text-content-quaternary *:size-full">
        <ChevronDownIcon />
      </span>
    </a>
  );
}
