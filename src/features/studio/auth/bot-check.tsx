import { useState } from 'react';

import { Turnstile } from '@/shared/ui/turnstile';

import { AuthNotice } from './auth-notice';
import type { Captcha } from './use-captcha';
import { BusySpinner } from '../common/busy-spinner';
import { StudioIcon } from '../common/studio-icon';

interface BotCheckProps {
  /** Of a build that has the check: its site key, and what to do with its answer. */
  siteKey: string;
  captcha: Captcha;
}

/**
 * Cloudflare's check, said in the studio's own strip (Figma 63:132): working, or passed. Cloudflare
 * draws nothing of its own unless it wants a tap, and its box then stands where the strip was. A
 * check that failed, or could not load, says so with a way to try it again: the page and what was
 * typed stay as they are. One widget a request: remount it (a new `key`) for the next.
 */
export function BotCheck({ siteKey, captcha }: BotCheckProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [isTapNeeded, setIsTapNeeded] = useState(false);

  // Cloudflare tries a failed check again by itself, and may pass it.
  const handleToken = (token: string | null) => {
    if (token !== null) setProblem(null);
    captcha.setToken(token);
  };

  return (
    <div>
      <Turnstile
        siteKey={siteKey}
        appearance="interaction-only"
        onToken={handleToken}
        onNeedsTap={setIsTapNeeded}
        onProblem={setProblem}
      />
      {problem && (
        <AuthNotice message={problem} action={{ label: 'Reload', onPress: captcha.restart }} />
      )}
      {!problem && !isTapNeeded && (
        <div className="flex items-center gap-2 rounded-xl bg-para-surface-sunken p-3">
          <span
            aria-hidden
            className={
              'size-5 shrink-0 *:size-full ' +
              (captcha.isReady ? 'text-para-icon-success' : 'text-para-icon-secondary')
            }
          >
            {captcha.isReady ? <StudioIcon sign="passed" /> : <BusySpinner />}
          </span>
          <p
            aria-live="polite"
            className="min-w-0 flex-1 text-sm/5 font-medium text-para-text-primary"
          >
            {captcha.isReady ? 'You passed the bot check' : 'Checking that you are not a bot…'}
          </p>
          <span className="shrink-0 text-xs/4 font-medium text-para-text-secondary">
            Cloudflare
          </span>
        </div>
      )}
    </div>
  );
}
