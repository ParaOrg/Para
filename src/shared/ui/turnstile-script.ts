/**
 * Cloudflare's own names: `always` draws the widget from the start; `interaction-only` draws
 * nothing unless Cloudflare needs the person to tap it.
 */
export type TurnstileAppearance = 'always' | 'interaction-only';

/** The part of Cloudflare's Turnstile script this page uses. */
interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
      appearance?: TurnstileAppearance;
      'before-interactive-callback'?: () => void;
      'after-interactive-callback'?: () => void;
      'timeout-callback'?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const scriptLoads = new Map<string, Promise<TurnstileApi>>();

/** Cloudflare's script, added once, on the first widget a page shows; after a failure the next widget tries again. */
export function loadTurnstile(url: string): Promise<TurnstileApi> {
  const loading =
    scriptLoads.get(url) ??
    new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      const fail = (reason: string) => {
        scriptLoads.delete(url);
        script.remove();
        reject(new Error(reason));
      };
      script.onload = () => {
        if (window.turnstile) resolve(window.turnstile);
        else fail('Turnstile loaded without its API');
      };
      script.onerror = () => fail('Turnstile could not load');
      document.head.append(script);
    });
  scriptLoads.set(url, loading);
  return loading;
}
