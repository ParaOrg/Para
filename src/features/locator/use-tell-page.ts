import { useEffect, useRef } from 'react';

import type { CommuterWhere } from '@/features/routes/model/loop-tip';

import type { Fix } from './locator-rules';
import { isAfterQuiet, shouldTell } from './where-told';

/** What CommuterLocation tells the page it sits in. */
interface PageEars {
  /** Where the commuter is (CommuterLocation's onWhere). */
  onWhere?: (where: CommuterWhere | null) => void;
  /** Whether the camera is on the commuter, following them, each time that changes. */
  onFollowingChange?: (isOnCommuter: boolean) => void;
}

/**
 * Tells the page where the commuter is, by shouldTell, and whether the camera is on them: the page
 * keeps the place for a loop's tip, and offers the routes near it while the camera is on them
 * (useRoutesNear). Each through the latest callback, so a new one never tells again.
 */
export function useTellPage(fix: Fix | null, isOnCommuter: boolean, ears: PageEars) {
  // Told to the page by shouldTell; a fix lost says null, and found again says it afresh.
  const told = useRef<CommuterWhere | null>(null);
  /** The last fix, told or not. */
  const heard = useRef<Fix | null>(null);
  /**
   * The phone was quiet since the page was last told; kept, as the first fix after may not be told.
   */
  const wasQuiet = useRef(false);
  const latest = useRef(ears);
  useEffect(() => {
    latest.current = ears;
  });
  useEffect(() => {
    const last = heard.current;
    heard.current = fix;
    if (!fix) {
      if (told.current) latest.current.onWhere?.(null);
      told.current = null;
      wasQuiet.current = false;
      return;
    }
    wasQuiet.current ||= isAfterQuiet(last, fix);
    const where = { at: fix.at, accuracyM: fix.accuracy, isAfterQuiet: wasQuiet.current };
    if (!shouldTell(told.current, where)) return;
    told.current = where;
    wasQuiet.current = false;
    latest.current.onWhere?.(where);
  }, [fix]);
  useEffect(() => {
    latest.current.onFollowingChange?.(isOnCommuter);
  }, [isOnCommuter]);
}
