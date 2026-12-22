// An entrance's sign: its full words (src/features/routes/model/entrance.ts), and the one picture
// the map and the cards both draw (src/features/routes/cards/entrance-sign-svg.ts), against the
// sizes and colours of Figma's set.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/entrance-sign-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entranceSignSvg } from '../../src/features/routes/cards/entrance-sign-svg.ts';
import { entranceName } from '../../src/features/routes/model/entrance.ts';

test('an entrance is named by its way in full, both ways, or the ferry', () => {
  assert.equal(entranceName({ line: 'LRT-1', way: 'Northbound' }), 'Northbound entrance');
  assert.equal(entranceName({ line: 'LRT-2', way: 'Westbound' }), 'Westbound entrance');
  assert.equal(entranceName({ line: 'MRT-3', way: 'Both' }), 'Entrance for both ways');
  assert.equal(entranceName({ line: 'PRFS', way: 'Both' }), 'Ferry station entrance');
});

test('each sign is as wide as Figma draws it, in its line’s colour', () => {
  const rows = [
    ['LRT-1', 'Northbound', 46, '#1d7739'],
    ['LRT-1', 'Southbound', 44, '#1d7739'],
    ['LRT-1', 'Both', 45, '#1d7739'],
    ['LRT-2', 'Eastbound', 44, '#4a3a6b'],
    ['LRT-2', 'Westbound', 49, '#4a3a6b'],
    ['LRT-2', 'Both', 45, '#4a3a6b'],
    ['MRT-3', 'Northbound', 48, '#edc319'],
    ['MRT-3', 'Southbound', 46, '#edc319'],
    ['MRT-3', 'Both', 47, '#edc319'],
    ['PRFS', 'Both', 45, '#003399'],
  ];
  for (const [line, way, width, colour] of rows) {
    const svg = entranceSignSvg({ line, way });
    assert.match(svg, new RegExp(`viewBox="0 0 ${width} 24"`), `${line} ${way}`);
    assert.ok(svg.includes(`fill="${colour}"`), `${line} ${way}`);
  }
});

test('a picture for the map is the same drawing at whole pixels', () => {
  const inside = (svg) => svg.slice(svg.indexOf('>') + 1);
  const entrance = { line: 'MRT-3', way: 'Both' };
  const card = entranceSignSvg(entrance);
  for (const height of [40, 48, 56]) {
    const picture = entranceSignSvg(entrance, height);
    assert.match(picture, new RegExp(`width="\\d+" height="${height}"`));
    assert.equal(inside(picture), inside(card));
  }
});
