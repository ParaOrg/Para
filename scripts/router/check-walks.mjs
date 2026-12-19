// The walk suite (.scratch/walking-router/README.md, "How we prove it works"): asks a running
// osrm-routed, built with router/para-foot.lua, for every case in router/walk-cases.json, and
// checks the owner's rules on each walk and the case's own bounds. Exits 1 when any case fails.
//
// Every walk: found; never along a trunk road (at most ALONG_TRUNK_METRES, for ways drawn on top of
// one another); no mid-block ground crossing of a trunk or primary road; and not one the walk
// Worker would refuse (its weight no more than NO_WALK_SECONDS over its walking time).
// A case may add: maxMetres (a bound from the spike's run, about 25% over), maxSnapMetres
// ([start, end]), footbridge (a name the walk's footbridges must include) and crossesOnce (roads
// crossed at most once).
//
//   node scripts/router/check-walks.mjs <osrm url> <walk-cases.json> <ways.opl> [summary.md]
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { analyseWalk, readWaysFile } from './walk-crossings.mjs';

export const ALONG_TRUNK_METRES = 10;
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
  if (testCase.footbridge && !analysis.footbridges.some((n) => n.includes(testCase.footbridge))) {
    problems.push(`does not take the ${testCase.footbridge}`);
  }
  for (const road of testCase.crossesOnce ?? []) {
    const times = analysis.crossings.filter((c) => c.road === road).length;
    if (times > 1) problems.push(`crosses ${road} ${times} times`);
  }
  return problems;
}

const describe = ({ road, toJunction, isSignalled, isMidBlock, halves }) => {
  const where = isMidBlock ? 'mid-block' : isSignalled ? 'signals' : `junction, ${toJunction} m`;
  return `${road} (${where}${halves > 1 ? `, ${halves} halves` : ''})`;
};

async function main([base, casesFile, waysFile, summaryFile]) {
  const cases = JSON.parse(readFileSync(casesFile, 'utf8'));
  const index = await readWaysFile(waysFile);
  const rows = [
    '| Walk | Result | Walk m | Seconds | Ground crossings | Footbridges |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  let failed = 0;
  for (const testCase of cases) {
    const answer = await (await fetch(base + walkQuery(testCase.from, testCase.to))).json();
    const nodes = (answer.routes?.[0]?.legs ?? []).flatMap((leg) => leg.annotation?.nodes ?? []);
    const analysis = analyseWalk(
      index,
      nodes.filter((node, i) => node !== nodes[i - 1]),
    );
    const problems = problemsOf(testCase, answer, analysis);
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
