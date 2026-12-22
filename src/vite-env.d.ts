/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/**
 * The newest release in public/whats-new.json as this build shipped it, by its summary's name,
 * "2026-12-15b" (vite.config.ts). Empty when the file has none.
 */
declare const __PARA_NOTES_RELEASE__: string;
/** That release's day and time as a commuter reads them, "11 Dec 2026, 2:08 PM" (releaseMoment). */
declare const __PARA_NOTES_UPDATED__: string;
/** Which code this build was made from, "6075e720bf", for an error report (scripts/node/build-id.ts). */
declare const __PARA_BUILD__: string;
