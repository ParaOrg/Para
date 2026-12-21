// 1b. The studio's own files (scripts/node/vite-plugins/studio-files.ts): every chunk and
//     stylesheet only studio/index.html loads is in studio/assets/, which the Cloudflare Access
//     login on /studio guards, and nothing the public page or the contributor page loads is under
//     studio/, where they would meet that login. No studio module is left in assets/, which anyone
//     can download.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STUDIO_AREAS = ['src/app/studio/', 'src/features/studio/'];
const STUDIO_FOLDER = 'studio/assets/';

export function proveStudioFiles(build, check) {
  const { dist, manifest, modules, html, commuterFiles, studioFiles, contributeFiles } = build;

  const withStyles = (files) => [
    ...files,
    ...files.flatMap((f) => Object.values(manifest).find((c) => c.file === f)?.css ?? []),
  ];
  const othersLoad = new Set(withStyles([...commuterFiles, ...contributeFiles]));
  const studioOnly = [...new Set(withStyles(studioFiles))].filter((f) => !othersLoad.has(f));
  const outside = studioOnly.filter((f) => !f.startsWith(STUDIO_FOLDER));
  const kb = (f) => `${(statSync(join(dist, f)).size / 1024).toFixed(1)} kB`;
  check(
    `every file only the studio loads (${studioOnly.length}) is in ${STUDIO_FOLDER}, behind its login`,
    studioOnly.length > 0 && outside.length === 0,
    outside.length
      ? `outside: ${outside.join(', ')}`
      : studioOnly.map((f) => `${f} ${kb(f)}`).join(', '),
  );

  const folder = join(dist, STUDIO_FOLDER);
  const underStudio = existsSync(folder)
    ? readdirSync(folder).map((name) => `${STUDIO_FOLDER}${name}`)
    : [];
  const notStudioOnly = underStudio.filter((f) => othersLoad.has(f) || !studioOnly.includes(f));
  check(
    `${STUDIO_FOLDER} holds only files the studio alone loads, none the public or contributor page needs`,
    underStudio.length > 0 && notStudioOnly.length === 0,
    notStudioOnly.join(', '),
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
