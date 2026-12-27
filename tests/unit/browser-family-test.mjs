// The browser and system families an error report is kept with, read from the user-agent
// (workers/site/src/browser-family.ts), and which user-agents name themselves a bot.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/browser-family-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { browserFamily, isBot } from '../../workers/site/src/browser-family.ts';

const ANDROID = 'Mozilla/5.0 (Linux; Android';
const KHTML = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

const PEOPLE = {
  [`${ANDROID} 10; K) ${KHTML} Chrome/131.0.0.0 Mobile Safari/537.36`]: 'Chrome 131, Android 10',
  [`${ANDROID} 12; CUBOT NOTE 30) ${KHTML} Chrome/120.0.0.0 Mobile Safari/537.36`]:
    'Chrome 120, Android 12',
  [`${ANDROID} 14; SAMSUNG SM-A155F) ${KHTML} SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36`]:
    'Samsung Internet 27, Android 14',
  [`${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`]: 'Safari 18, iOS 18',
  [`${IPHONE} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`]: 'Chrome 131, iOS 18',
  [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${KHTML} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0`]:
    'Edge 131, Windows 10',
  [`${ANDROID} 13; Infinix X6525 Build/TP1A; wv) ${KHTML} Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/489.0.0.66.81;]`]:
    'Facebook in-app 489, Android 13',
  [`${IPHONE} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.38.109;FBBV/1;]`]:
    'Facebook in-app 490, iOS 18',
  [`${ANDROID} 11; RMX3231 Build/RP1A; wv) ${KHTML} Version/4.0 Chrome/119.0.0.0 Mobile Safari/537.36`]:
    'Android WebView 119, Android 11',
  [`${ANDROID} 13; K) ${KHTML} Chrome/130.0.0.0 Mobile Safari/537.36 OPR/86.0.0.0`]:
    'Opera 86, Android 13',
  'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0': 'Firefox 133, Android 14',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15':
    'Safari 18, macOS 10',
  [`Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${KHTML} Chrome/131.0.0.0 Safari/537.36`]:
    'Chrome 131, ChromeOS 14541',
  'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0': 'Firefox 133, Linux ',
  'curl/8.5.0': 'other , other ',
};

const BOTS = [
  '',
  ' ',
  `${ANDROID} 6.0.1; Nexus 5X) ${KHTML} Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)`,
  `Mozilla/5.0 (X11; Linux x86_64) ${KHTML} HeadlessChrome/131.0.0.0 Safari/537.36`,
  'Mozilla/5.0 (compatible; Baiduspider/2.0)',
  'Some-Crawler/1.0',
];

test("a person's browser is its family and major version, and no bot", () => {
  for (const [userAgent, expected] of Object.entries(PEOPLE)) {
    const { browser, browserMajor, os, osMajor } = browserFamily(userAgent);
    assert.equal(`${browser} ${browserMajor}, ${os} ${osMajor}`, expected);
    assert.equal(isBot(userAgent), false, userAgent);
  }
});

test('a user-agent that names itself a bot, or is empty, is one', () => {
  for (const userAgent of BOTS) assert.equal(isBot(userAgent), true, userAgent);
});
