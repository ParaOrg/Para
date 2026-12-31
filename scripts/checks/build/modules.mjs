// 1. Modules. Walks Vite's manifest from each HTML entry through every chunk it
//    imports, statically or dynamically, and reads which source files went
//    into those chunks (.vite/modules.json, written by the chunkModules plugin,
//    scripts/node/vite-plugins/chunk-modules.ts). No file from src/app/studio/ or src/features/studio/
//    may reach the public page, whatever it contains, nor any file of the beside
//    rule (BESIDE_RULE).

// The design system is domain-free and imports only itself, so it is the
// public page's as much as the studio's.
const PUBLIC_AREAS = [
  'src/app/public-map/',
  'src/features/routes/',
  'src/features/locator/',
  'src/features/published-map/',
  'src/shared/',
  'src/styles/',
  'src/design-system/',
  // The hosts' list, which the page's error reports and the Worker read a host's channel with.
  'workers/site/src/hosts.ts',
];
const STUDIO_AREAS = ['src/app/studio/', 'src/features/studio/'];
// The beside rule (ADR 0013): the studio's, which registers it, the publish's and the check's. The
// public page reads each line file's beside stops instead, and its opening code stays in budget.
const BESIDE_RULE = [
  'src/features/routes/model/stops-along.ts',
  'src/features/routes/model/beside-rule.ts',
  'src/features/routes/model/beside-file.ts',
  'src/features/routes/geo/beside.ts',
  'src/features/routes/geo/beside-measure.ts',
  // Which directions stop at a box with a bound (ADR 0021): the links say what it decided.
  'src/features/routes/model/bound-rule.ts',
];
const CONTRIBUTE_AREAS = ['src/app/contribute/', 'src/features/contribute/'];

export function proveModules(build, check) {
  const {
    chunksOf,
    html,
    commuterFiles,
    contributeFiles,
    contributeOnlyFiles,
    commuterModules,
    studioModules,
    contributeModules,
    packageModules,
  } = build;

  const leakedModules = commuterModules.filter((m) => !PUBLIC_AREAS.some((a) => m.startsWith(a)));
  check(
    `public page (${commuterFiles.length} chunk(s), ${commuterModules.length} of our modules) holds only the public shell, routes, locator, published-map, shared, styles and design-system code`,
    commuterModules.length > 0 && leakedModules.length === 0,
    leakedModules.join(', '),
  );
  check(
    'studio chunks hold src/app/studio/ and src/features/studio/ modules — the module search works',
    STUDIO_AREAS.every((a) => studioModules.some((m) => m.startsWith(a))),
  );
  const besideInPublic = commuterModules.filter((m) => BESIDE_RULE.includes(m));
  check(
    'public page loads none of the beside rule (stops-along, beside-rule, beside-file, geo/beside*) nor the bound rule it asks (bound-rule): it reads its line files and links',
    besideInPublic.length === 0,
    besideInPublic.join(', '),
  );
  check(
    'studio chunks hold the beside rule, which the studio registers — the search finds it',
    studioModules.includes('src/features/routes/model/stops-along.ts'),
  );
  // What's new (vite.config.ts, `whats-new`): the update card comes once a version waits and the
  // changelog page's versions once it opens, with the notes' list both draw. A chunk group that
  // took a module the opening shares would make the page open with all of it.
  const WHATS_NEW_ON_NEED = [
    'src/features/published-map/update-card.tsx',
    'src/features/published-map/whats-new-versions.tsx',
    'src/features/published-map/release-notes-list.tsx',
  ];
  const commuterFirstLoad = build.sourceModules(
    build.chunksOf('index.html', { isStaticOnly: true }),
  );
  check(
    "the update card and the changelog page's versions are fetched on need, never in the public page's first load",
    WHATS_NEW_ON_NEED.every((m) => commuterModules.includes(m)) &&
      !WHATS_NEW_ON_NEED.some((m) => commuterFirstLoad.includes(m)),
    WHATS_NEW_ON_NEED.filter((m) => commuterFirstLoad.includes(m)).join(', '),
  );

  // Go here's search, its list, its fares and a way's trip wait for the first "Go here" on a place's
  // card, and what its rows share with place search's for either: the commuter who only looks at the
  // map never loads them. How a distance is said (walk-words.ts) is not among them: the cards of
  // the routes near say theirs.
  const GO_HERE_ON_NEED = [
    'src/features/routes/cards/go-here-body.tsx',
    'src/features/routes/cards/go-here-trip.tsx',
    'src/features/routes/cards/option-fare.ts',
    'src/features/routes/cards/start-from-ask.tsx',
    'src/features/routes/map/go-here-way-map.tsx',
    'src/features/routes/model/one-ride-options.ts',
    'src/features/routes/search/box-kind.ts',
    'src/features/routes/search/search-icons.tsx',
    'src/features/routes/search/use-start-search.ts',
  ];
  check(
    "Go here's search, list, fares and trip are fetched on need, never in the public page's first load",
    GO_HERE_ON_NEED.every((m) => commuterModules.includes(m)) &&
      !GO_HERE_ON_NEED.some((m) => commuterFirstLoad.includes(m)),
    GO_HERE_ON_NEED.filter((m) => commuterFirstLoad.includes(m)).join(', '),
  );

  // The OSM routes page (.scratch/osm-routes-page) is a chunk of its own: the studio fetches it
  // ahead 3 s after it opens (StudioPages) or when the address asks for it, never in its first load.
  const OSM_ROUTES_PAGE = 'src/features/studio/osm-routes/osm-routes-view.tsx';
  const studioFirstLoad = build.sourceModules(
    build.chunksOf('studio/index.html', { isStaticOnly: true }),
  );
  check(
    'the OSM routes page is its own chunk, fetched after the studio opens, never in its first load',
    studioModules.includes(OSM_ROUTES_PAGE) && !studioFirstLoad.includes(OSM_ROUTES_PAGE),
  );

  // Signing in to the studio needs neither the map nor a tool: the workshop is a chunk of its own
  // (lazy-workshop-room.tsx), fetched behind the door. One import of a tool or of the map by the
  // door's files, or a chunk group in vite.config.ts that holds both, would bring them back. (The
  // page's head still asks ahead for the map's dressings, 2 kB, which no import here shows.)
  const WORKSHOP = 'src/app/studio/workshop.tsx';
  const DOOR_AREAS = [
    'src/app/studio/',
    'src/features/studio/auth/',
    'src/features/studio/common/',
    'src/features/studio/data/',
    'src/shared/',
    'src/design-system/',
    'src/styles/',
    'workers/site/src/hosts.ts',
  ];
  const doorFiles = build.chunksOf('studio/index.html', { isStaticOnly: true });
  const doorStrays = [
    ...studioFirstLoad.filter((m) => m === WORKSHOP || !DOOR_AREAS.some((a) => m.startsWith(a))),
    ...build.packageModules(doorFiles.filter((f) => /\/maplibre/.test('/' + f))),
  ];
  check(
    "the studio's door opens without the workshop, a tool, the map or MapLibre",
    studioModules.includes(WORKSHOP) && doorStrays.length === 0,
    doorStrays.slice(0, 5).join(', '),
  );

  // The contributors' page (contribute/index.html) is a third front door. The
  // public page loads none of its code (leakedModules above already fails any
  // module outside PUBLIC_AREAS; this names it), and it loads none of the
  // studio's and no Supabase client: a recording stays on the phone.
  check(
    'contribute chunks hold src/app/contribute/ and src/features/contribute/ modules — the module search works',
    CONTRIBUTE_AREAS.every((a) => contributeModules.some((m) => m.startsWith(a))),
  );
  const contributeLeaked = commuterModules.filter((m) =>
    CONTRIBUTE_AREAS.some((a) => m.startsWith(a)),
  );
  check(
    'public page loads no contribute code',
    contributeLeaked.length === 0,
    contributeLeaked.join(', '),
  );
  // The contributors' page draws the ride on the public map's own view, so it
  // loads MapLibre and the shared chunk; but only the chunks the public page
  // already loads, never a copy of its own, and its own code carries no package
  // of MapLibre's.
  const contributeMapChunks = contributeFiles.filter((f) => /\/(maplibre|shared)/.test('/' + f));
  check(
    'contribute page loads MapLibre and the shared code only as the public page loads them, with no copy of its own',
    contributeMapChunks.length > 0 &&
      contributeMapChunks.every((f) => commuterFiles.includes(f)) &&
      !packageModules(contributeOnlyFiles).some((p) => p.startsWith('maplibre-gl')),
    contributeOnlyFiles.join(', '),
  );
  // Its first screen, sign-in or Start, is drawn before the map's code is asked for: MapLibre and
  // `shared` are most of what the page weighs (features/contribute/map/use-map-code.ts).
  const mapInOpening = chunksOf('contribute/index.html', { isStaticOnly: true }).filter((f) =>
    contributeMapChunks.includes(f),
  );
  const mapPreloads = contributeMapChunks.filter((f) => html('contribute/index.html').includes(f));
  check(
    "contribute page's opening loads no MapLibre and no map code, nor preloads it",
    mapInOpening.length === 0 && mapPreloads.length === 0,
    [...new Set([...mapInOpening, ...mapPreloads])].join(', '),
  );
  // A ride is recorded and saved whether or not MapLibre came: none of the screens it goes through
  // may need its code to be drawn.
  const rideScreens = [
    'screens/recording-screen',
    'screens/unfinished-screen',
    'screens/save-form',
    'screens/flag-stop-button',
    'history/saved-card',
  ];
  const withMap = rideScreens.filter((name) =>
    chunksOf(`src/features/contribute/${name}.tsx`, { isStaticOnly: true }).some((f) =>
      contributeMapChunks.includes(f),
    ),
  );
  check(
    `contribute page records and saves with no map code: ${rideScreens.join(', ')} load none`,
    withMap.length === 0,
    withMap.join(', '),
  );
  const studioInContribute = contributeModules.filter((m) =>
    STUDIO_AREAS.some((a) => m.startsWith(a)),
  );
  check(
    'contribute page loads no studio code',
    studioInContribute.length === 0,
    studioInContribute.join(', '),
  );
}
