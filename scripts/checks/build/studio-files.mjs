// 1b. The studio's own files (scripts/node/vite-plugins/studio-files.ts): every chunk and
//     stylesheet only studio/index.html loads is in studio/assets/, which the Cloudflare Access
//     login on /studio guards, and nothing the public page or the contributor page loads is under
//     studio/, where they would meet that login. assets/, which anyone can download, is held to an
//     allowlist: each script and stylesheet there is one the public or the contributor page loads,
//     or MapLibre's worker, which both start. A file no page lists (a Web Worker Vite builds on
//     its own) fails there, so a studio worker cannot slip into assets/ unseen.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const STUDIO_AREAS = ['src/app/studio/', 'src/features/studio/'];
const STUDIO_FOLDER = 'studio/assets/';
/** The worker both maps start, built as a chunk no page imports (maplibre-worker.ts). */
const SHARED_WORKER = /^assets\/maplibre-gl-worker-[\w-]+\.js$/;

/**
 * The scripts and stylesheets in assets/ that the allowlist refuses: neither loaded by the public
 * or the contributor page (`othersLoad`) nor the shared worker.
 */
export function strayInAssets(files, othersLoad) {
  return files.filter(
    (f) => /^assets\/[^/]+\.(js|css)$/.test(f) && !othersLoad.has(f) && !SHARED_WORKER.test(f),
  );
}

/**
 * The files in studio/assets/ that do not belong there: one the public or the contributor page
 * loads, or one that is neither the studio's alone (`studioOnly`) nor named, by its file name,
 * only in the studio's own chunks' text (a worker the studio starts).
 */
export function strayUnderStudio(files, { studioOnly, othersLoad, studioText, othersText }) {
  const isStudioWorker = (f) =>
    studioText.includes(basename(f)) && !othersText.includes(basename(f));
  return files.filter((f) => othersLoad.has(f) || (!studioOnly.includes(f) && !isStudioWorker(f)));
}

const filesIn = (dist, folder) =>
  existsSync(join(dist, folder))
    ? readdirSync(join(dist, folder)).map((name) => `${folder}${name}`)
    : [];

export function proveStudioFiles(build, check) {
  const { dist, manifest, modules, html, text, commuterFiles, studioFiles, contributeFiles } =
    build;

  const withStyles = (files) => [
    ...files,
    ...files.flatMap((f) => Object.values(manifest).find((c) => c.file === f)?.css ?? []),
  ];
  const othersFiles = [...new Set([...commuterFiles, ...contributeFiles])];
  const othersLoad = new Set(withStyles(othersFiles));
  const studioOnly = [...new Set(withStyles(studioFiles))].filter((f) => !othersLoad.has(f));
  const outside = studioOnly.filter((f) => !f.startsWith(STUDIO_FOLDER));
  const underStudio = filesIn(dist, STUDIO_FOLDER);
  const kb = (f) => `${(statSync(join(dist, f)).size / 1024).toFixed(1)} kB`;
  check(
    `every file only the studio loads is in ${STUDIO_FOLDER}, behind its login (${underStudio.length} there)`,
    studioOnly.length > 0 && outside.length === 0,
    outside.length
      ? `outside: ${outside.join(', ')}`
      : underStudio.map((f) => `${f} ${kb(f)}`).join(', '),
  );

  const stray = strayUnderStudio(underStudio, {
    studioOnly,
    othersLoad,
    studioText: text(studioOnly.filter((f) => f.endsWith('.js'))),
    othersText: text(othersFiles),
  });
  check(
    `${STUDIO_FOLDER} holds only the studio's own chunks, stylesheets and workers, none the public or contributor page needs`,
    underStudio.length > 0 && stray.length === 0,
    stray.join(', '),
  );

  const refused = strayInAssets(filesIn(dist, 'assets/'), othersLoad);
  check(
    'every script and stylesheet in assets/ is one the public or the contributor page loads, or MapLibre’s worker',
    refused.length === 0,
    refused.join(', '),
  );

  const studioModulesInAssets = Object.entries(modules)
    .filter(([file]) => file.startsWith('assets/'))
    .filter(([, ids]) => ids.some((id) => STUDIO_AREAS.some((area) => id.includes(`/${area}`))))
    .map(([file]) => file);
  check(
    'no chunk in assets/ holds a module of src/app/studio/ or src/features/studio/',
    studioModulesInAssets.length === 0,
    studioModulesInAssets.join(', '),
  );

  const page = html('studio/index.html');
  check(
    `studio/index.html loads its own script from /${STUDIO_FOLDER}`,
    new RegExp(`<script type="module"[^>]*src="/${STUDIO_FOLDER}studio-[\\w-]+\\.js"`).test(page),
  );
}
