import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { ChevronLeftIcon } from '@/shared/ui/route-icons';

interface WhatsNewPageProps {
  /** Back, or Escape: to the map. */
  onBack: () => void;
  /** What opened the page, for the focus to go back to as it closes; null when a link opened it. */
  opener: HTMLElement | null;
  /** Where the focus goes instead when no opener is there to take it, so it never drops to the body. */
  fallbackOpener?: RefObject<HTMLElement | null>;
  /** What the page lists: the versions, or what stands in for them. */
  children: ReactNode;
}

/**
 * The changelog page, "What's new" (Figma "Proposal: Update dialog", 5097:3287): over the whole
 * map, which stays as it was under it (a ride, a selected route), so Back finds it unchanged. A
 * page of its own, with an h1, a Back and its own address (whats-new-address.ts). It scrolls as a
 * whole, so the keyboard scrolls it from the title; the title bar stays at its top.
 *
 * The focus goes to the title as it opens, so a screen reader starts at the top, and back to what
 * opened it as it closes, or, opened from a link, to `fallbackOpener`. Escape goes back, as Back
 * does.
 */
export function WhatsNewPage({ onBack, opener, fallbackOpener, children }: WhatsNewPageProps) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The fallback, read as the page opens: drawn by then, as it is drawn with the map.
    const fallback = fallbackOpener?.current;
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      const returnTo = opener?.isConnected ? opener : fallback;
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, [opener, fallbackOpener]);

  // Escape goes back wherever the focus is, on the page or dropped to the body by a tap on its
  // text. Caught on the way down and taken, so an open card under the page keeps it: the cards
  // listen on the document too, inert or not, and skip a taken Escape (useEscape).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onBack();
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [onBack]);

  return (
    <section
      data-testid="whats-new"
      aria-labelledby={titleId}
      className="absolute inset-0 z-60 overflow-y-auto overscroll-contain bg-bg-surface pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] font-sn-pro"
    >
      {/* The title bar stays as the list scrolls under it: Back is always in reach. */}
      <div className="sticky top-0 mx-auto flex w-full max-w-xl items-center gap-2 bg-bg-surface pt-[calc(0.5rem+env(safe-area-inset-top))] pr-5 pb-2 pl-3">
        <IconButton
          icon={<ChevronLeftIcon />}
          label="Back"
          size="small"
          tooltip="bottom"
          onClick={onBack}
        />
        <h1
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          className="min-w-0 flex-1 text-xl/7 font-black text-text-primary"
        >
          What’s new
        </h1>
      </div>
      <div className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-[max(2rem,var(--map-safe-bottom,env(safe-area-inset-bottom)))]">
        {children}
      </div>
    </section>
  );
}
