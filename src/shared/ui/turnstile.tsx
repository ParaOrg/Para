import { useEffect, useRef, useState } from 'react';

import { loadTurnstile, SCRIPT_URL, type TurnstileAppearance } from './turnstile-script';

/** Interaction-only draws nothing most of the time, so its waiting line is for screen readers. */
const CHECKING_LINE = {
  always: 'text-sm text-content-secondary',
  'interaction-only': 'sr-only',
} satisfies Record<TurnstileAppearance, string>;

interface TurnstileProps {
  siteKey: string;
  /** The check's token once it passes, and null when it expires or fails. A token is good for one request. */
  onToken: (token: string | null) => void;
  /** Cloudflare's script; a story points it elsewhere to show loading and failing. */
  scriptUrl?: string;
  appearance?: TurnstileAppearance;
  /** Told what stopped the check, in place of its own lines: the page says how it goes itself. */
  onProblem?: (problem: string) => void;
  /** Told true when Cloudflare asks the person to tap the widget, and false once it no longer does. */
  onNeedsTap?: (needsTap: boolean) => void;
}

/**
 * Cloudflare's check that a person, not a script, is at the page. Most people
 * see a tick and nothing to do. Remount it (a new `key`) for a fresh token
 * after each request, since Supabase accepts a token once.
 *
 * A page that builds its own Tailwind with source(none) must @source this file: its
 * classes are not seen otherwise (contribute.css does).
 */
export function Turnstile({
  siteKey,
  onToken,
  scriptUrl = SCRIPT_URL,
  appearance = 'always',
  onNeedsTap,
  onProblem,
}: TurnstileProps) {
  const container = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [hasPassed, setHasPassed] = useState(false);
  const onTokenRef = useRef(onToken);
  const onNeedsTapRef = useRef(onNeedsTap);
  const onProblemRef = useRef(onProblem);

  useEffect(() => {
    onTokenRef.current = onToken;
    onNeedsTapRef.current = onNeedsTap;
    onProblemRef.current = onProblem;
  }, [onToken, onNeedsTap, onProblem]);

  useEffect(() => {
    let widgetId: string | null = null;
    let isCurrent = true;
    const stopOn = (reason: string) => {
      setProblem(reason);
      onProblemRef.current?.(reason);
    };
    loadTurnstile(scriptUrl)
      .then((api) => {
        if (!isCurrent || !container.current) return;
        widgetId = api.render(container.current, {
          sitekey: siteKey,
          appearance,
          callback: (token) => {
            setProblem(null);
            setHasPassed(true);
            onNeedsTapRef.current?.(false);
            onTokenRef.current(token);
          },
          'before-interactive-callback': () => onNeedsTapRef.current?.(true),
          'after-interactive-callback': () => onNeedsTapRef.current?.(false),
          // An unsolved tap resets the widget, which asks again: the person still needs to tap.
          'timeout-callback': () => onNeedsTapRef.current?.(true),
          'expired-callback': () => {
            setHasPassed(false);
            onTokenRef.current(null);
          },
          'error-callback': () => {
            onTokenRef.current(null);
            stopOn(
              'The check that you are a person did not finish. Reload the page and try again.',
            );
          },
        });
      })
      .catch(() => {
        if (isCurrent) {
          stopOn(
            'The check that you are a person could not load. Check your connection and reload.',
          );
        }
      });
    return () => {
      isCurrent = false;
      if (widgetId !== null) window.turnstile?.remove(widgetId);
    };
  }, [siteKey, scriptUrl, appearance]);

  return (
    <div className="flex flex-col gap-1">
      <div ref={container} aria-label="Check that you are a person" role="group" />
      {!onProblem && problem && (
        <p role="alert" className="text-sm text-content-primary">
          {problem}
        </p>
      )}
      {!onProblem && !problem && !hasPassed && (
        <p aria-live="polite" className={CHECKING_LINE[appearance]}>
          Checking that you are a person…
        </p>
      )}
    </div>
  );
}
