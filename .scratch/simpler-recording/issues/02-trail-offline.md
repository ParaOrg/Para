# 02: The recording's line, with no signal

Status: ready-for-agent
Type: bug
Blocked by: none

With no signal, the contributor page records every fix but draws no line. `staging` does the same, so it is not from the new recorder.

- **Seen:** MapLibre's worker fails to load offline, with Playwright's offline switch and with the server stopped. All 21 test fixes were stored.
- **Likely cause, not proven:** the worker's file is in the page's offline store and the page can fetch it, but starting it as a worker fails: a service worker answers for a worker script by the script's own address, and `/assets/…` is outside the `/contribute/` scope.
- **To try:** serve that file under `/contribute/`, or start it from a blob the content security policy allows.

Done when a ride recorded with no signal from its start draws its line, a check in `tests/e2e/contribute-offline-test.mjs` proves it, and the opening stays within its size limit (33.9 kB of 34 on 2026-12-25).
