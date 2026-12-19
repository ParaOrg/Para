// The walk suite (.scratch/walking-router/README.md, "How we prove it works"): asks a running
// osrm-routed, built with router/para-foot.lua, for every case in router/walk-cases.json, and
// checks the owner's rules on each walk and the case's own bounds. Exits 1 when any case fails.
//
// Every walk: found; never along a trunk road (at most ALONG_TRUNK_METRES on its ways, for ways
// drawn on top of one another, and no stretch over BESIDE_TRUNK_METRES within 3 m of its line); no
// mid-block ground crossing of a trunk or primary road; and not one the walk Worker would refuse
// (its weight no more than NO_WALK_SECONDS over its walking time). A case may add:
//   maxMetres         a bound from the spike's run, about 25% over
//   maxSnapMetres     [start, end]: how far OSRM may move each end onto the map
//   maxStraightRatio  the walk's length over the straight line's
//   footbridge        a name the walk's footbridges must include
//   passesNear        { name, metres }: the walk passes that near the middle of the way so named
//   crossesOnce       roads crossed on the ground exactly once, at a junction or signals
//   crossesNever      roads never crossed on the ground (the footbridge cases)
//   signalledBetween  roads crossed at signals with no junction within 30 m
//   neverAlong        roads whose line the walk never steps along
//
// With a folder, it also writes each walk there as <id>.json: OSRM's answer, the crossings found,
// and the ways between each pair of its nodes, for reading a walk that fails.
//
//   node scripts/router/check-walks.mjs <osrm url> <walk-cases.json> <ways.opl> [summary.md] [folder]
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { metres, readWaysFile } from './road-facts.mjs';
import { analyseWalk, withRoadFacts } from './walk-crossings.mjs';
import { longestBesideTrunk, metresFromMiddleOf } from './walk-geometry.mjs';

export const ALONG_TRUNK_METRES = 10;
export const BESIDE_TRUNK_METRES = 20;
export const NO_WALK_SECONDS = 1800;
const SNAP_RADIUS_METRES = 150;

/** The route request the walk Worker makes too. */
export const walkQuery = (from, to) =>
  `/route/v1/foot/${from.join(',')};${to.join(',')}` +
  `?overview=full&geometries=geojson&annotations=nodes&exclude=trunk` +
  `&radiuses=${SNAP_RADIUS_METRES};${SNAP_RADIUS_METRES}`;

/** What is wrong with one walk, by the rules and the case's bounds: an empty list when nothing. */
export function problemsOf(testCase, answer, analysis) {
  const route = answer.routes?.[0];
  if (answer.code !== 'Ok' || !route) return [`no walk (${answer.code})`];
  const problems = [];
  if (analysis.alongTrunkMetres > ALONG_TRUNK_METRES) {
    problems.push(`${analysis.alongTrunkMetres} m along a trunk road`);
  }
  if (analysis.besideTrunkMetres > BESIDE_TRUNK_METRES) {
    problems.push(`${analysis.besideTrunkMetres} m beside a trunk road's line`);
  }
  for (const crossing of analysis.crossings.filter((c) => c.isMidBlock)) {
    problems.push(`crosses ${crossing.road} mid-block`);
  }
  if (route.weight - route.duration > NO_WALK_SECONDS) problems.push('the Worker would refuse it');
  if (testCase.maxMetres && route.distance > testCase.maxMetres) {
    problems.push(`${Math.round(route.distance)} m, over ${testCase.maxMetres} m`);
  }
  (testCase.maxSnapMetres ?? []).forEach((most, end) => {
    const moved = answer.waypoints?.[end]?.distance ?? Infinity;
    if (moved > most) problems.push(`end ${end + 1} moved ${Math.round(moved)} m, over ${most} m`);
  });
  if (testCase.maxStraightRatio) {
    const ratio = route.distance / metres(testCase.from, testCase.to);
    if (ratio > testCase.maxStraightRatio) {
      problems.push(`${ratio.toFixed(1)}× the straight line, over ${testCase.maxStraightRatio}×`);
    }
  }
  if (testCase.footbridge && !analysis.footbridges.some((n) => n.includes(testCase.footbridge))) {
    problems.push(`does not take the ${testCase.footbridge}`);
  }
  if (testCase.passesNear) {
    const { name, metres: most } = testCase.passesNear;
    const away = analysis.middleMetres;
    if (away === null || away === undefined) problems.push(`no way named ${name}`);
    else if (away > most)
      problems.push(`passes ${away} m from the ${name}'s middle, over ${most} m`);
  }
  const crossingsOf = (road) => analysis.crossings.filter((c) => c.road === road);
  for (const road of testCase.crossesOnce ?? []) {
    const times = crossingsOf(road).length;
    if (times !== 1) problems.push(`crosses ${road} ${times} times, not once`);
  }
  for (const road of testCase.crossesNever ?? []) {
    if (crossingsOf(road).length) problems.push(`crosses ${road} on the ground`);
  }
  for (const road of testCase.signalledBetween ?? []) {
    const isThere = crossingsOf(road).some((c) => c.isSignalled && c.toJunction === null);
    if (!isThere) problems.push(`does not cross ${road} at its signals between junctions`);
  }
  for (const road of testCase.neverAlong ?? []) {
    const along = analysis.alongMetres?.[road] ?? 0;
    if (along > 0) problems.push(`${along} m along ${road}'s line`);
  }
  return problems;
}

const describe = ({ road, toJunction, isSignalled, isMidBlock, halves }) => {
  const where = isMidBlock ? 'mid-block' : isSignalled ? 'signals' : `junction, ${toJunction} m`;
  return `${road} (${where}${halves > 1 ? `, ${halves} halves` : ''})`;
};

/** The ways the walk goes along between each pair of its nodes. */
function waysBetween({ ways, waysOfNode }, walk) {
  return walk.slice(1).map((node, i) => ({
    from: walk[i],
    to: node,
    ways: (waysOfNode.get(walk[i]) ?? [])
      .map((index) => ways[index])
      .filter((way) => way.nodes.includes(node))
      .map(({ id, highway, name, isBridge }) => ({ id, highway, name, isBridge })),
  }));
}

async function main([base, casesFile, waysFile, summaryFile, folder]) {
  const cases = JSON.parse(readFileSync(casesFile, 'utf8'));
  const index = withRoadFacts(await readWaysFile(waysFile));
  const rows = [
    '| Walk | Result | Walk m | Seconds | Ground crossings | Footbridges |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  let failed = 0;
  if (folder) mkdirSync(folder, { recursive: true });
  for (const testCase of cases) {
    const answer = await (await fetch(base + walkQuery(testCase.from, testCase.to))).json();
    const nodes = (answer.routes?.[0]?.legs ?? []).flatMap((leg) => leg.annotation?.nodes ?? []);
    const walk = nodes.filter((node, i) => node !== nodes[i - 1]);
    const analysis = {
      ...analyseWalk(index, walk),
      besideTrunkMetres: longestBesideTrunk(index, walk),
      middleMetres: testCase.passesNear
        ? metresFromMiddleOf(index, testCase.passesNear.name, walk)
        : null,
    };
    const problems = problemsOf(testCase, answer, analysis);
    if (folder) {
      const record = { testCase, problems, analysis, answer, steps: waysBetween(index, walk) };
      writeFileSync(join(folder, `${testCase.id}.json`), JSON.stringify(record, null, 1));
    }
    if (problems.length) failed += 1;
    const route = answer.routes?.[0];
    rows.push(
      `| ${testCase.id} | ${problems.length ? `FAIL: ${problems.join('; ')}` : 'ok'} | ` +
        `${route ? Math.round(route.distance) : '-'} | ${route ? Math.round(route.duration) : '-'} | ` +
        `${analysis.crossings.map(describe).join('; ') || 'none'} | ${analysis.footbridges.join('; ') || 'none'} |`,
    );
  }
  const text = `${rows.join('\n')}\n\n${failed ? `${failed} of ${cases.length} walks failed.` : `All ${cases.length} walks pass.`}\n`;
  process.stdout.write(text);
  if (summaryFile) appendFileSync(summaryFile, text);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
