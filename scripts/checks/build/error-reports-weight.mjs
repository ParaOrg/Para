// 5c. The error reporter's two chunks (.scratch/error-reports, ADR 0020). `error-reports` listens: it
//     comes with each page's first script and runs ahead of every other chunk of ours, so it hears
//     what fails in them. `error-report-sender` scrubs and sends: fetched later, never in a first
//     load. Vite's modulepreload polyfill comes with the first, or `shared` would run ahead of it
//     (vite.config.ts). Each holds only its own files and no package, and stays under a cap of its own.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipBytes } from '../build-weight.mjs';

/** The owner's cap (2026-12-22). The map's failure watching (ticket 04) is to fit in it too. */
const LISTENER_MAX_GZ_KB = 2;
/** The scrub is about 1.9 kB of it. */
const SENDER_MAX_GZ_KB = 4;

const LISTENER_FILES = [
  'src/shared/config/report-channel.ts',
  'src/shared/lib/error-reports.ts',
  'workers/site/src/hosts.ts',
];
const SENDER_FILES = [
  'src/shared/lib/error-report-batch.ts',
  'src/shared/lib/error-report-device.ts',
  'src/shared/lib/error-report-sender.ts',
  'src/shared/utils/error-scrub.ts',
  'src/shared/utils/error-stack.ts',
  'src/shared/utils/quoted-text.ts',
];

/** Rolldown's runtime and Vite's preload helper: a few helpers, which run nothing by themselves. */
const HELPER = /^(rolldown-runtime|vite-preload)-[\w-]+\.js$/;

export function proveErrorReportsWeight(build, check) {
  const { dist, manifest, chunksOf, chunksNamed, sourceModules, packageModules } = build;
  /** The chunks a built file imports statically, in the order the browser runs them. */
  const importsOf = (file) =>
    [
      ...readFileSync(join(dist, file), 'utf8').matchAll(
        /(?:\bfrom|\bimport)\s*["']\.\/([\w.-]+\.js)["']/g,
      ),
    ].map((m) => m[1]);
  const pages = ['index.html', 'studio/index.html'];
  const firstLoads = pages.map((entry) => chunksOf(entry, { isStaticOnly: true }));

  /** One chunk named `name`, under its cap, holding `files` and no package. */
  const prove = (name, maxGzKb, files, when, isLoadedThen) => {
    const built = chunksNamed(name).map((c) => c.file);
    const gz = gzipBytes(dist, built);
    check(
      `the ${name} chunk is named, ${when}, and under ${maxGzKb} kB gzipped`,
      built.length === 1 && isLoadedThen(built[0]) && gz < maxGzKb * 1024,
      `${built.join(', ') || `no chunk named ${name}`}: ${(gz / 1024).toFixed(2)} kB`,
    );
    const ours = sourceModules(built);
    const strays = [
      ...ours.filter((f) => !files.includes(f)),
      ...files.filter((f) => !ours.includes(f)).map((f) => `missing ${f}`),
      ...packageModules(built),
    ];
    check(
      `the ${name} chunk holds only its own files`,
      built.length === 1 && strays.length === 0,
      strays.join(', '),
    );
  };
  prove(
    'error-reports',
    LISTENER_MAX_GZ_KB,
    LISTENER_FILES,
    "in the public page's first load and the studio's",
    (file) => firstLoads.every((files) => files.includes(file)),
  );
  prove(
    'error-report-sender',
    SENDER_MAX_GZ_KB,
    SENDER_FILES,
    'fetched by both pages after their first load',
    (file) =>
      pages.every((entry) => chunksOf(entry).includes(file)) &&
      !firstLoads.some((files) => files.includes(file)),
  );

  // The browser runs a script's imports in order, each with its own imports before it.
  for (const entry of pages) {
    const imports = importsOf(manifest[entry].file);
    const first = imports.find((file) => !HELPER.test(file)) ?? '';
    const isFirst = first.startsWith('error-reports-');
    check(
      `${entry}'s script runs the error-reports chunk before any other chunk of code`,
      isFirst && importsOf(`assets/${first}`).every((file) => HELPER.test(file)),
      imports.join(', '),
    );
  }
}
