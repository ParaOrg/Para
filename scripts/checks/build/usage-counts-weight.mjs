// 5e. The usage counts' sender (.scratch/kpi, ADR 0024): a chunk of its own that the public page
//     fetches once it is idle, never in its first load, and no other page at all. It holds only its
//     own files and no package, under a cap of its own. The switch is a chunk of its own too, fetched
//     with the map's credits' sheet.
import { gzipBytes } from '../build-weight.mjs';

const SENDER_MAX_GZ_KB = 2;
const FOLDER = 'src/app/public-map/usage-counts';
const SENDER_FILES = [`${FOLDER}/usage-count-sender.ts`, 'src/shared/utils/manila-day.ts'];
const BOX_FILE = `${FOLDER}/usage-counts-box.tsx`;

export function proveUsageCountsWeight(build, check) {
  const { dist, chunksOf, chunksNamed, sourceModules, packageModules } = build;
  const built = chunksNamed('usage-count-sender').map((c) => c.file);
  const firstLoad = chunksOf('index.html', { isStaticOnly: true });
  const isLater = (file) => build.commuterFiles.includes(file) && !firstLoad.includes(file);
  const gz = gzipBytes(dist, built);
  check(
    `the usage-count-sender chunk is named, fetched by the public page after its first load, and under ${SENDER_MAX_GZ_KB} kB gzipped`,
    built.length === 1 && isLater(built[0]) && gz < SENDER_MAX_GZ_KB * 1024,
    `${built.join(', ') || 'no chunk named usage-count-sender'}: ${(gz / 1024).toFixed(2)} kB`,
  );
  const held = sourceModules(built);
  const strays = [
    ...held.filter((f) => !SENDER_FILES.includes(f)),
    ...SENDER_FILES.filter((f) => !held.includes(f)).map((f) => `missing ${f}`),
    ...packageModules(built),
  ];
  check(
    'the usage-count-sender chunk holds only its own files',
    strays.length === 0,
    strays.join(),
  );

  const inFirstLoad = sourceModules(firstLoad);
  check(
    "the usage counts' switch is fetched after the public page's first load",
    build.commuterModules.includes(BOX_FILE) && !inFirstLoad.includes(BOX_FILE),
  );
  const elsewhere = [...build.studioModules, ...build.contributeModules].filter((f) =>
    f.startsWith(`${FOLDER}/`),
  );
  check(
    'the studio and the contributor page count nothing',
    inFirstLoad.includes(`${FOLDER}/usage-counts.ts`) && elsewhere.length === 0,
    elsewhere.join(', '),
  );
}
