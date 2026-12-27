import {
  MAP_LOADER_ACTIONS,
  MAP_LOADER_FAILURE_ID,
  MAP_LOADER_ID,
} from '@/features/routes/map/page-loader';

const CARD =
  'items-center rounded-xl bg-para-surface-raised shadow-large font-sn-pro text-para-text-primary';

/** What failed, as its heading and what to do, each shown for its own state (`data-state`). */
const FAILURE_WORDS = 'text-sm/5 text-para-text-secondary';

const SPINNER = `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true" class="size-5 shrink-0 text-para-icon-secondary motion-safe:animate-spin">
  <circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="2" opacity="0.32"/>
  <path d="M10 2.5a7.5 7.5 0 0 1 7.5 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</svg>`;

// field-icons.tsx's alert-circle and map-signs.tsx's cloud struck through: this is drawn as the
// map is made, outside React.
const ALERT = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-6"><path d="M12 2.25C17.3848 2.25 21.75 6.61522 21.75 12C21.75 17.3848 17.3848 21.75 12 21.75C6.61522 21.75 2.25 17.3848 2.25 12C2.25 6.61522 6.61522 2.25 12 2.25ZM12 14.4942C11.4991 14.4942 11.093 14.9002 11.093 15.4012C11.093 15.9021 11.4991 16.3081 12 16.3081C12.5009 16.3081 12.907 15.9021 12.907 15.4012C12.907 14.9002 12.5009 14.4942 12 14.4942ZM12 7.46512C11.4991 7.46512 11.093 7.87119 11.093 8.37209V12C11.093 12.5009 11.4991 12.907 12 12.907C12.5009 12.907 12.907 12.5009 12.907 12V8.37209C12.907 7.87119 12.5009 7.46512 12 7.46512Z"/></svg>`;
const OFFLINE = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.67" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-6"><path d="M6.1 6A5 5 0 0 0 5.3 7.9 3.85 3.85 0 0 0 5.8 15.6H13.6M8.6 4.6a5 5 0 0 1 6.05 4 3.6 3.6 0 0 1 1.9 5.7"/><path d="M3.33 3.33 16.67 16.67"/></svg>`;

/**
 * The studio's map loader (Figma B2, 66:5246): one white card over the middle of the map, "Loading
 * the map…" and after 8 seconds that the connection seems slow, then, when nothing came in 30,
 * what failed and Try again. MapView makes it with the map, marks its state (`data-state`), puts
 * Try again in it and takes it away, as it does the public map's (page-loader.ts), whose ids and
 * classes it therefore wears. It takes no tap but on Try again.
 */
export function makeStudioMapLoader(): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = `<div id="${MAP_LOADER_ID}" data-studio-loader class="group/loader pointer-events-none absolute inset-0 z-1 grid place-items-center px-6 transition-opacity duration-base data-[state=gone]:opacity-0 motion-reduce:transition-none">
  <div class="${CARD} flex gap-2.5 px-4 py-3 group-data-[state=failed]/loader:hidden group-data-[state=offline]/loader:hidden">
    ${SPINNER}
    <p class="map-loader-line text-base/6 font-medium" role="status"><span>Loading the map…</span><span class="map-loader-slow hidden">Still loading, your connection seems slow</span></p>
  </div>
  <div class="${CARD} hidden w-full max-w-85.5 flex-col gap-4 px-6 py-8 text-center group-data-[state=failed]/loader:flex group-data-[state=offline]/loader:flex">
    <span class="grid size-12 place-items-center rounded-xl bg-para-status-danger text-para-text-danger group-data-[state=offline]/loader:hidden">${ALERT}</span>
    <span class="hidden size-12 place-items-center rounded-xl bg-para-surface-sunken text-para-icon-secondary group-data-[state=offline]/loader:grid">${OFFLINE}</span>
    <div id="${MAP_LOADER_FAILURE_ID}" role="alert">
      <div class="hidden flex-col gap-1 group-data-[state=failed]/loader:flex">
        <h2 class="text-base/6 font-bold">The map couldn’t load</h2>
        <p class="${FAILURE_WORDS}">Check your connection, then try again.</p>
      </div>
      <div class="hidden flex-col gap-1 group-data-[state=offline]/loader:flex">
        <h2 class="text-base/6 font-bold">You’re offline</h2>
        <p class="${FAILURE_WORDS}">Para needs the internet the first time it opens. Connect to mobile data or Wi‑Fi, then try again.</p>
      </div>
    </div>
    <div class="${MAP_LOADER_ACTIONS.slice(1)} pointer-events-auto flex max-w-full flex-col items-center gap-3"></div>
  </div>
</div>`;
  const loader = template.content.firstElementChild;
  if (!(loader instanceof HTMLElement)) throw new Error('The map loader markup made no element.');
  return loader;
}
