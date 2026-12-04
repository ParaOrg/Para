# commuter-load (research harness, not run by CI)

The harness behind .scratch/commuter-load/report.md. Build with build.sh, then
node run.mjs <pixel7|iphone13> <none|fast4g|slow4g|3g> <cpu> <runs> [--tap] [--profile] [--staging] [--no-offline],
or matrix.sh for the report's whole set; analyze.mjs, table.mjs, tl.mjs and where.mjs read results/.
Paths to Playwright and Chromium are this container's (/home/user/Para, /opt/pw-browsers): adjust before use.
Kept on its own branch as a proposal: it would become scripts/research/commuter-load.mjs.
