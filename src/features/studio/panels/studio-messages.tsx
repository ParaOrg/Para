import { useEffect, useRef, useState } from 'react';

import { FRAMED_SHARE, slide } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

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
        // Over Back to the route too, where that stands on the same foot.
        className="absolute inset-x-3 top-[calc(0.75rem+var(--draw-head-room,0px))] flex justify-center [--message-lift:1.5rem] group-has-[[data-back-to-route]:not([hidden])]/map:[--message-lift:4.25rem] max-md:group-has-data-draw-strip/map:[--message-lift:5rem] sm:top-auto sm:right-20 sm:bottom-full sm:left-[calc(5rem+var(--panel-room,0px))] sm:mb-[calc(max(var(--dock-foot,0px),var(--map-safe-bottom,0px))+var(--message-lift))] sm:@float:bottom-0 sm:@float:[--message-lift:1.5rem]!"
      >
        {/* Always there, so a screen reader hears what comes into it. */}
        <div role="status" className={cn('flex justify-center', !isProblem && 'max-sm:w-full')}>
          {!isProblem && shown}
        </div>
        {isProblem && shown}
      </div>
    </div>
  );
}
