// The Map Style card's Location Labels switch, driven the same way on the public map
// (commuter-test) and the contributor page (contribute-test): each page's default (on for the
// public map, off for the contributor page), the basemap's labels hidden and ours kept when off;
// on, they show with the establishments over them; the choice survives a basemap switch and a
// reload. A basemap label is a symbol layer from a source that is not GeoJSON (location-labels.ts).

/**
 * Labels as the map has them now: the basemap's, those of them shown, ours shown, and the
 * basemap's place icons (a poi layer with an icon), which keep their train stations with the
 * labels off: class railway, by their icon alone.
 */
export const labelsNow = (page) =>
  page.evaluate(() => {
    const style = window.__map.getStyle();
    const isOurs = (l) => style.sources[l.source]?.type === 'geojson';
    const isShown = (l) => l.layout?.visibility !== 'none';
    // The basemap's own places as markers (establishments-0, the malls, to -3), the places its
    // tiles lack, from Para's own files (establishments-extra and -overture, GeoJSON layers), and
    // OpenStreetMap's terminals (osm-terminals, GeoJSON too) and the big places named from city
    // zoom (map-landmarks, GeoJSON as well): all go with the labels.
    const isEstablishment = (l) => /^establishments-\d$/.test(l.id);
    const isExtra = (l) =>
      [
        'establishments-extra',
        'establishments-overture',
        'osm-terminals',
        'map-landmarks',
      ].includes(l.id);
    const isStation = (l) =>
      l['source-layer'] === 'poi' && l.layout?.['icon-image'] !== undefined && !isEstablishment(l);
    const symbols = style.layers.filter((l) => l.type === 'symbol');
    const basemap = symbols.filter((l) => !isOurs(l) && !isStation(l) && !isEstablishment(l));
    return {
      establishments: symbols.filter(isEstablishment).map((l) => l.id),
      // The GeoJSON place layers drawn: the pawnshops (E3b), Overture's places (E3c), the
      // terminals and the landmarks, 4 with the labels (3 where a page draws no terminals).
      extras: symbols.filter(isExtra).length,
      ids: style.layers.map((l) => l.id).join(','),
      // Where Monochrome's rail station names are, the highest establishment layer, the malls and
      // the town names, in drawing order: MapLibre places the later layer's names first.
      railAt: style.layers.findIndex((l) => l.id === 'detail-rail-stops'),
      tierOneAt: style.layers.findIndex((l) => l.id === 'establishments-1'),
      mallsAt: style.layers.findIndex((l) => l.id === 'establishments-0'),
      townsAt: style.layers.findIndex((l) => l.id === 'label_town'),
      mainRoadsAt: style.layers.findIndex((l) => l.id === 'highway-name-major'),
      districtsAt: style.layers.findIndex((l) => l.id === 'label_other'),
      // The places' layers, the rail station names and the anchor, in drawing order (PLACE_ORDER).
      placeOrder: style.layers
        .map((l) => l.id)
        .filter(
          (id) => /^establishments/.test(id) || ['detail-rail-stops', 'osm-terminals'].includes(id),
        ),
      basemap: basemap.map((l) => l.id),
      basemapShown: basemap.filter(isShown).map((l) => l.id),
      ours: symbols.filter((l) => isOurs(l) && !isExtra(l) && isShown(l)).map((l) => l.id),
      stations: symbols
        .filter((l) => !isOurs(l) && isStation(l))
        .map((l) => ({
          id: l.id,
          isShown: isShown(l),
          hasName: 'text-field' in l.layout,
          isRailwayOnly: JSON.stringify(l.filter ?? null).endsWith(
            '["==",["get","class"],"railway"]]',
          ),
        })),
    };
  });

/** Until the map's labels are as `holds` says, or `ms` passes; the last read either way. */
const labelsWhen = async (page, holds, ms = 15000) => {
  const end = Date.now() + ms;
  let now = await labelsNow(page);
  while (!holds(now) && Date.now() < end) {
    await page.waitForTimeout(100);
    now = await labelsNow(page);
  }
  return now;
};

/**
 * Whether the labels are all off: the basemap's hidden, the establishments' layers gone and the
 * GeoJSON place layers gone. A switch hides the basemap's labels and drops the establishments in
 * setStyle's diff, but the GeoJSON place layers ride across with Para's own (basemap.ts,
 * styleTransform) until their `styledata` listeners take them away, which MapLibre calls in its
 * next frame, before it draws: a read between the two sees them still there.
 */
const areAllOff = (now) =>
  now.basemapShown.length === 0 && now.establishments.length === 0 && now.extras === 0;

const card = (page) => page.getByRole('dialog', { name: 'Map Style' });
const labelsSwitch = (page) => card(page).getByRole('switch', { name: 'Location Labels' });

/** The card, opened from its button unless it is open. */
export const openCard = async (page) => {
  if ((await card(page).count()) === 0) await page.getByTestId('basemap').click();
  await card(page).waitFor();
};

/** A design picked on the card, once its style has replaced the one before. */
export const pick = async (page, label) => {
  const before = (await labelsNow(page)).ids;
  await card(page).getByRole('button', { name: label, exact: true }).click();
  return labelsWhen(page, (now) => now.ids !== before);
};

const sameIds = (a, b) => [...a].sort().join() === [...b].sort().join();

/**
 * The map close enough for the places, where it stood further out: the establishments' layers come
 * only once a map nears their zooms (establishment-loader.ts), the public map's at its first idle,
 * and the terminals' file from 500 m in (NAMES_FROM, zoom 13.89), closer than it opens.
 */
const nearPlaces = (page) =>
  page.evaluate(() => {
    if (window.__map.getZoom() < 14) window.__map.jumpTo({ zoom: 14 });
  });

/**
 * A check's parts as `[name, holds, seen]`: whether they all hold, and a message that names each
 * part that failed with what the map showed, so a failure says which one broke.
 */
const partsHold = (parts) => parts.every(([, holds]) => holds);
const partsFailed = (parts) => {
  const failed = parts
    .filter(([, holds]) => !holds)
    .map(([name, , seen]) => `${name}: saw ${seen}`);
  return failed.length > 0 ? `FAILED PARTS: ${failed.join(' | ')}` : 'all parts held';
};
const listed = (ids) => ids.join(', ') || 'none';

/**
 * Whether Monochrome's rail station names are drawn over the establishments of label tiers 4 and 5
 * and over its main road and district names, and under the malls, tier 2, and the malls under the
 * town names, tier 1 (establishment-order.ts), so each placed before the one under it. False when
 * the rail names or an establishment layer is missing: it is read only on Monochrome, labels on.
 * The design's names are compared where its style has them: the contributor page's stand-in
 * Positron has none.
 */
const inLabelTiers = (now) =>
  now.railAt >= 0 &&
  now.tierOneAt >= 0 &&
  now.tierOneAt < now.railAt &&
  now.mainRoadsAt < now.railAt &&
  now.districtsAt < now.railAt &&
  now.railAt < now.mallsAt &&
  (now.townsAt < 0 || now.mallsAt < now.townsAt);
const tierOrder = (now) =>
  `rail names at ${now.railAt}, establishments-1 at ${now.tierOneAt}, main road names at ${now.mainRoadsAt}, district names at ${now.districtsAt}, the malls at ${now.mallsAt}, the town names at ${now.townsAt}`;

/**
 * The places' layers as a map opened on a design draws them, bottom to top, by their label tiers
 * (establishment-order.ts): Overture's under the basemap's least, the pawnshops over them, the rail
 * station names over the schools and big places, the malls higher, among the town names, and
 * OpenStreetMap's terminals over them all, under the anchor. Coloured, which draws none of the
 * basemap's, has the rest in the same order.
 */
const PLACE_ORDER = [
  'establishments-overture',
  'establishments-3',
  'establishments-extra',
  'establishments-2',
  'establishments-1',
  'detail-rail-stops',
  'establishments-0',
  'osm-terminals',
  'establishments',
];
/** Whether the places' layers are drawn in PLACE_ORDER, as on a map opened on the design. */
const inPlaceOrder = (now) =>
  now.placeOrder.join() === PLACE_ORDER.filter((id) => now.placeOrder.includes(id)).join();

/**
 * The page's default, then off and on, a basemap switch, a reload, off again and another switch,
 * each read off the map. `prefix` starts each check's name; `waitForMap` waits for a reloaded
 * page's map; `isOnByDefault` and `key` are the page's own (location-labels.ts); `extras` is how
 * many GeoJSON place layers it draws with the labels: 3 on a page without OpenStreetMap's terminals.
 */
export async function checkLocationLabels(
  page,
  { check, prefix, waitForMap, isOnByDefault = false, key = 'para.location-labels.v1', extras = 4 },
) {
  const stored = () => page.evaluate((k) => localStorage.getItem(k), key);
  // What the phone keeps for each state: nothing for the default, the choice away from it.
  const keptOn = isOnByDefault ? null : 'shown';
  const keptOff = isOnByDefault ? 'hidden' : null;
  await nearPlaces(page);
  const atFirst = await labelsWhen(page, (now) =>
    isOnByDefault ? now.establishments.length > 0 : now.basemap.length > 0,
  );
  await openCard(page);
  check(
    `${prefix}: Location Labels is ${isOnByDefault ? 'on' : 'off'} by default, and the basemap's labels ${isOnByDefault ? 'show, with the rail station names among the establishments and the malls under the town names by label tier, and the places in their order' : 'are hidden'}`,
    (await labelsSwitch(page).getAttribute('aria-checked')) === String(isOnByDefault) &&
      atFirst.basemap.length > 0 &&
      (isOnByDefault
        ? atFirst.basemapShown.length > 0 &&
          atFirst.establishments.length === 4 &&
          inLabelTiers(atFirst) &&
          inPlaceOrder(atFirst) &&
          atFirst.extras === extras
        : atFirst.basemapShown.length === 0 &&
          atFirst.establishments.length === 0 &&
          atFirst.extras === 0) &&
      (await stored()) === null,
    `${atFirst.basemapShown.length} of ${atFirst.basemap.length} shown; establishments ${atFirst.establishments.join(', ') || 'none'}; ${tierOrder(atFirst)}; ${atFirst.placeOrder.join(', ') || 'no places'}`,
  );
  if (isOnByDefault) {
    await labelsSwitch(page).click();
    const offFirst = await labelsWhen(page, areAllOff);
    const offFirstStored = await stored();
    const offFirstParts = [
      [
        "the basemap's labels hidden (expected 0 shown)",
        offFirst.basemapShown.length === 0,
        `${offFirst.basemapShown.length} shown: ${listed(offFirst.basemapShown)}`,
      ],
      [
        'the establishment layers gone (expected none)',
        offFirst.establishments.length === 0,
        listed(offFirst.establishments),
      ],
      [
        'the GeoJSON place layers gone (expected 0)',
        offFirst.extras === 0,
        String(offFirst.extras),
      ],
      [
        `our own labels kept (expected ${listed(atFirst.ours)})`,
        sameIds(offFirst.ours, atFirst.ours),
        listed(offFirst.ours),
      ],
      [
        `the choice kept in ${key} (expected ${keptOff === null ? 'nothing stored' : keptOff})`,
        offFirstStored === keptOff,
        offFirstStored === null ? 'nothing stored' : offFirstStored,
      ],
    ];
    check(
      `${prefix}: off, the basemap's labels and the establishments go; ours stay, and the choice is kept`,
      partsHold(offFirstParts),
      `${partsFailed(offFirstParts)}; ${offFirst.basemapShown.length} shown; ours ${listed(offFirst.ours)}`,
    );
  }

  await labelsSwitch(page).click();
  const shown = await labelsWhen(
    page,
    (now) => now.basemapShown.length > 0 && now.establishments.length > 0,
  );
  check(
    `${prefix}: on, they show with the rail station names among the establishments and the malls under the town names by label tier; ours stay as they were, and the choice is kept on the phone`,
    (await labelsSwitch(page).getAttribute('aria-checked')) === 'true' &&
      shown.basemapShown.length > 0 &&
      shown.establishments.length === 4 &&
      inLabelTiers(shown) &&
      inPlaceOrder(shown) &&
      shown.extras === extras &&
      sameIds(shown.ours, atFirst.ours) &&
      (await stored()) === keptOn,
    `${shown.basemapShown.length} of ${shown.basemap.length} shown; ours ${shown.ours.join(', ') || 'none'}; ${tierOrder(shown)}; ${shown.placeOrder.join(', ')}`,
  );

  await pick(page, 'Coloured');
  // The layers the switch carried over go back to their places once the style has arrived.
  const colour = await labelsWhen(page, inPlaceOrder);
  check(
    `${prefix}: a switch to Coloured keeps them shown, with its own place icons, none of the basemap's establishments, Para's own, and the places' layers in a fresh map's order`,
    colour.basemapShown.length > 0 &&
      colour.establishments.length === 0 &&
      colour.extras === extras &&
      inPlaceOrder(colour) &&
      sameIds(colour.ours, atFirst.ours),
    `${colour.basemapShown.length} of ${colour.basemap.length} shown; ${colour.placeOrder.join(', ')}`,
  );

  await page.reload({ waitUntil: 'load' });
  await waitForMap(page);
  await nearPlaces(page);
  const reloaded = await labelsWhen(page, (now) => now.basemap.length > 0);
  await openCard(page);
  check(
    `${prefix}: after a reload they show from the first style, and the switch is on`,
    reloaded.basemapShown.length > 0 &&
      (await labelsSwitch(page).getAttribute('aria-checked')) === 'true',
    `${reloaded.basemapShown.length} of ${reloaded.basemap.length} shown`,
  );

  await labelsSwitch(page).click();
  const off = await labelsWhen(page, areAllOff);
  const stationParts = [
    [
      'labels on: station layers exist (expected at least 1)',
      reloaded.stations.length > 0,
      String(reloaded.stations.length),
    ],
    [
      'labels on: every station layer shown, named and not railway-only',
      reloaded.stations.every(
        (station) => station.isShown && station.hasName && !station.isRailwayOnly,
      ),
      JSON.stringify(reloaded.stations),
    ],
    [
      'labels off: the same station layers remain',
      off.stations.length === reloaded.stations.length,
      `${off.stations.length} remain of ${reloaded.stations.length}`,
    ],
    [
      'labels off: every station layer shown, without a name, railway-only',
      off.stations.every((station) => station.isShown && !station.hasName && station.isRailwayOnly),
      JSON.stringify(off.stations),
    ],
  ];
  check(
    `${prefix}: off on Coloured, its place icons stay for the train stations alone (class railway), with no names`,
    partsHold(stationParts),
    partsFailed(stationParts),
  );
  const dark = await pick(page, 'Dark');
  const fiordHidden = await labelsWhen(page, (now) => now.basemap.length > 0);
  const darkStored = await stored();
  const darkParts = [
    [
      'off on Coloured: the basemap had no labels shown (expected 0)',
      off.basemapShown.length === 0,
      `${off.basemapShown.length} shown: ${listed(off.basemapShown)}`,
    ],
    [
      'on Dark: the basemap has label layers (expected at least 1)',
      fiordHidden.basemap.length > 0,
      String(fiordHidden.basemap.length),
    ],
    [
      'on Dark: the basemap labels hidden (expected 0 shown)',
      fiordHidden.basemapShown.length === 0,
      `${fiordHidden.basemapShown.length} shown: ${listed(fiordHidden.basemapShown)}`,
    ],
    [
      'on Dark: the establishment layers gone (expected none)',
      fiordHidden.establishments.length === 0,
      listed(fiordHidden.establishments),
    ],
    [
      'on Dark: the GeoJSON place layers gone (expected 0)',
      fiordHidden.extras === 0,
      String(fiordHidden.extras),
    ],
    [
      `on Dark: our own labels kept (expected ${listed(atFirst.ours)})`,
      sameIds(fiordHidden.ours, atFirst.ours),
      listed(fiordHidden.ours),
    ],
    [
      `the choice kept in ${key} (expected ${keptOff === null ? 'nothing stored' : keptOff})`,
      darkStored === keptOff,
      darkStored === null ? 'nothing stored' : darkStored,
    ],
  ];
  check(
    `${prefix}: off again they hide, and a switch to Dark keeps them hidden; ours stay`,
    partsHold(darkParts),
    `${partsFailed(darkParts)}; ${dark.basemapShown.length} of ${dark.basemap.length} shown on Dark`,
  );

  await card(page).getByText('Location Labels', { exact: true }).click();
  check(
    `${prefix}: a tap on the words "Location Labels" flips the switch too`,
    (await labelsSwitch(page).getAttribute('aria-checked')) === 'true',
  );

  await pick(page, 'Monochrome');
  const back = await labelsWhen(page, (now) => now.establishments.length === 4 && now.railAt >= 0);
  check(
    `${prefix}: back on Monochrome, the establishments are drawn again in their label tiers, the rail station names among them, Overture's under the least and the terminals under the anchor, as on a fresh map`,
    inLabelTiers(back) && inPlaceOrder(back) && back.extras === extras,
    `${tierOrder(back)}; ${back.placeOrder.join(', ')}`,
  );
}
