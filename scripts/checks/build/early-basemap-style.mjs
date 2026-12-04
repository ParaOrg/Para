// 8b. The opening design's style asked for as the root page is read
//     (basemapStyleEarly in scripts/node/vite-plugins/basemap-style-early.ts):
//     index.html carries the plain script that asks the host its preconnect
//     names, this build's basemap host, and leaves the request under
//     EARLY_STYLE (early-style.ts), after that preconnect and ahead of its
//     module script, preloads and stylesheets; the studio's and the
//     contributor page's have none. Without it the app asks for the style
//     itself once its script has run, and the map opens all the same, only
//     later: no suite would say so.
import { EARLY_STYLE } from '../../../src/features/routes/map/early-style.ts';

export function proveEarlyBasemapStyle(build, check) {
  const { html, basemapHost } = build;
  const head = html('index.html').slice(0, html('index.html').indexOf('</head>'));
  // Any case, and an end tag with spaces or junk before its `>`, as a browser reads them.
  const early = [...head.matchAll(/<script>([\s\S]*?)<\/script[^>]*>/gi)].find((m) =>
    m[1].includes(`window.${EARLY_STYLE}=`),
  );
  const preconnects = [...head.matchAll(/<link rel="preconnect" href="([^"]*)"/g)];
  check(
    `index.html has one preconnect, to this build's basemap host, for the early style to read`,
    preconnects.length === 1 && preconnects[0][1] === basemapHost,
    preconnects.map((m) => m[1]).join(', ') || 'none',
  );
  const after = [
    ...head.matchAll(/<script type="module"|<link rel="modulepreload"|<link rel="stylesheet"/g),
  ].map((m) => m.index);
  check(
    `index.html asks its preconnect's host for the opening style as it is read: a plain script in its head, after the preconnect, ahead of its module script, preloads and stylesheets, leaving the request as window.${EARLY_STYLE}`,
    !!early &&
      early[1].includes("querySelector('link[rel=preconnect]')") &&
      early[1].includes('fetch(u)') &&
      preconnects.length > 0 &&
      preconnects[0].index < early.index &&
      after.length > 0 &&
      early.index < Math.min(...after),
    early
      ? `at ${early.index}, the preconnect at ${preconnects[0]?.index}, the first script or stylesheet at ${Math.min(...after)}`
      : 'no such script',
  );
  for (const page of ['studio/index.html', 'contribute/index.html']) {
    check(`${page} asks for no opening style of its own`, !html(page).includes(EARLY_STYLE));
  }
}
