import { relative, resolve } from 'node:path';

import type { Plugin, Rolldown } from 'vite';

/**
 * The studio's own built files in studio/assets/, beside its page, so the Cloudflare Access login
 * on /studio guards its code as well as its page (docs/operations.md). In assets/ anyone could
 * download the editor from para.ph without signing in.
 *
 * A chunk goes there when the studio's page reaches its modules and no other entry reaches any of
 * them: the public map, the contributor page and MapLibre's worker load assets/ only, and on
 * para.ph a file under /studio/ answers them with the login. So what the studio shares with them
 * (React, MapLibre, the shared code, the route cards) stays in assets/; it is public anyway. A
 * chunk's stylesheet goes where the chunk goes. Fonts and pictures stay in assets/: they hold no
 * code. scripts/checks/build/studio-files.mjs proves the result from the manifest.
 */
const STUDIO_PAGE = 'studio/index.html';
const STUDIO_FOLDER = 'studio/assets';
const SHARED_FOLDER = 'assets';

const slash = (path: string): string => path.replaceAll('\\', '/');

/** The links of a module the walk follows: its static and its lazy imports. */
interface ModuleLinks {
  importedIds: readonly string[];
  dynamicallyImportedIds: readonly string[];
}

/** Every module reached from `entries`, through static and lazy imports, the entries among them. */
export function modulesReachedFrom(
  entries: readonly string[],
  linksOf: (id: string) => ModuleLinks | null,
): Set<string> {
  const reached = new Set<string>();
  const queue = [...entries];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (reached.has(id)) continue;
    reached.add(id);
    const links = linksOf(id);
    if (links) queue.push(...links.importedIds, ...links.dynamicallyImportedIds);
  }
  return reached;
}

/**
 * Whether only the studio loads a chunk of `moduleIds`: the studio reaches one of them, and no
 * other entry reaches any. A module neither reaches (the bundler's runtime) decides nothing, so a
 * chunk of such modules alone stays in assets/.
 */
export function isStudioOnly(
  moduleIds: readonly string[],
  studioReaches: ReadonlySet<string>,
  othersReach: ReadonlySet<string>,
): boolean {
  return (
    moduleIds.some((id) => studioReaches.has(id)) && !moduleIds.some((id) => othersReach.has(id))
  );
}

/** Whether a build's input names the studio's page: off it (Storybook), this changes nothing. */
const namesStudioPage = (input: Rolldown.InputOption | undefined): boolean =>
  (typeof input === 'string' ? [input] : Object.values(input ?? {})).includes(STUDIO_PAGE);

export function studioFilesUnderStudio(): Plugin {
  let root = process.cwd();
  let studioReaches = new Set<string>();
  let othersReach = new Set<string>();
  // The chunks placed in studio/assets/, by the module each stands for, so their stylesheets,
  // which Vite names after that module, follow them.
  const studioFacades = new Set<string>();

  const chunkFileName = (chunk: Rolldown.PreRenderedChunk): string => {
    if (!isStudioOnly(chunk.moduleIds, studioReaches, othersReach)) {
      return `${SHARED_FOLDER}/[name]-[hash].js`;
    }
    if (chunk.facadeModuleId) studioFacades.add(slash(chunk.facadeModuleId));
    return `${STUDIO_FOLDER}/[name]-[hash].js`;
  };

  const assetFileName = (asset: Rolldown.PreRenderedAsset): string => {
    const isStudioStylesheet =
      asset.names.some((name) => name.endsWith('.css')) &&
      asset.originalFileNames.some((file) => studioFacades.has(slash(resolve(root, file))));
    return `${isStudioStylesheet ? STUDIO_FOLDER : SHARED_FOLDER}/[name]-[hash][extname]`;
  };

  return {
    name: 'para:studio-files',
    apply: 'build',
    config(config) {
      if (!namesStudioPage(config.build?.rolldownOptions?.input)) return;
      return {
        build: {
          rolldownOptions: {
            output: {
              entryFileNames: chunkFileName,
              chunkFileNames: chunkFileName,
              assetFileNames: assetFileName,
            },
          },
        },
      };
    },
    configResolved(config) {
      root = config.root;
    },
    // The whole module graph is known here, before any chunk is named.
    buildEnd(error) {
      if (error) return;
      const entries = [...this.getModuleIds()].filter((id) => this.getModuleInfo(id)?.isEntry);
      const isStudioPage = (id: string) => slash(relative(root, id)) === STUDIO_PAGE;
      const linksOf = (id: string) => this.getModuleInfo(id);
      studioReaches = modulesReachedFrom(entries.filter(isStudioPage), linksOf);
      othersReach = modulesReachedFrom(
        entries.filter((id) => !isStudioPage(id)),
        linksOf,
      );
    },
  };
}
