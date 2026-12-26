import { useEffect, useRef, useState } from 'react';

import { FRAMED_SHARE, slide } from '@/shared/ui/sheet-gesture';

import { Toast } from './toast';
import { takeBack, useNewestMessage } from '../common/messages';
import { useOfflineMessage } from '../common/use-offline-message';

/** How long something done is said for. */
export const PASSING_MS = 5000;

interface StudioMessagesProps {
  /** Whether a card's sheet stands along the map's foot, for the message to stand on. */
  isDocked: boolean;
}

/**
 * The studio's one place for messages (Figma B6, 66:6278), the newest alone: at the map's foot,
 * over an open card's sheet, and on a phone under the bar, where the map's tools move down to
 * make room (`--message-room`). Something done leaves by itself, but not while it is pointed at or
 * holds the focus; the rest stay until they are closed or no longer true.
 */
export function StudioMessages({ isDocked }: StudioMessagesProps) {
  useOfflineMessage();
  const newest = useNewestMessage();
  const [isHeld, setIsHeld] = useState(false);
  const placeRef = useRef<HTMLDivElement>(null);
  const isPassing = newest?.message.tone === 'done';

  const dismiss = () => {
    if (!newest) return;
    setIsHeld(false);
    takeBack(newest.id);
    newest.message.onDismiss?.();
  };
  const latestDismiss = useRef(dismiss);
  useEffect(() => {
    latestDismiss.current = dismiss;
  });
  // Syncs with the clock: each message its own time.
  useEffect(() => {
    if (!isPassing || isHeld) return;
    const timer = window.setTimeout(() => latestDismiss.current(), PASSING_MS);
    return () => window.clearTimeout(timer);
  }, [newest, isPassing, isHeld]);

  // The room it takes, for the tools beside it: words wrap, so only the page knows it.
  useEffect(() => {
    const place = placeRef.current;
    const map = place?.closest<HTMLElement>('[data-map-box]');
    if (!place || !map) return;
    const measure = () => {
      const { offsetHeight } = place;
      if (offsetHeight === 0) map.style.removeProperty('--message-room');
      else map.style.setProperty('--message-room', `calc(${offsetHeight}px + 0.75rem)`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(place);
    return () => {
      observer.disconnect();
      map.style.removeProperty('--message-room');
    };
  }, []);

  const shown = newest && <Toast message={newest.message} onDismiss={dismiss} />;
  const isProblem = newest?.message.tone === 'problem';
  return (
    <div
      data-dock-follower
      className="pointer-events-none absolute inset-0 z-20 transition-[translate] duration-sheet ease-enter in-data-dock-dragging:transition-none motion-reduce:transition-none sm:translate-y-(--message-foot) sm:@float:translate-none"
      style={{
        '--message-foot': isDocked ? `max(var(--dock-y, 100%), ${slide(FRAMED_SHARE)})` : '100%',
      }}
    >
      <div
        ref={placeRef}
        onPointerEnter={() => setIsHeld(true)}
        onPointerLeave={() => setIsHeld(false)}
        onFocus={() => setIsHeld(true)}
        onBlur={() => setIsHeld(false)}
        className="absolute inset-x-3 top-3 flex justify-center sm:inset-x-20 sm:top-auto sm:bottom-full sm:mb-[calc(max(var(--dock-foot,0px),var(--map-safe-bottom,0px))+1.5rem)] sm:@float:bottom-0"
      >
        {/* Always there, so a screen reader hears what comes into it. */}
        <div role="status" className="flex justify-center max-sm:w-full">
          {!isProblem && shown}
        </div>
        {isProblem && shown}
      </div>
    </div>
  );
}
