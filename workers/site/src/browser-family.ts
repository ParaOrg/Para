/**
 * The browser and system a request came from, as a family and a major version. The user-agent string
 * itself is read here and dropped: it is never stored or logged.
 */
export interface BrowserFamily {
  browser: string;
  /** Digits, or empty where the browser doesn't say. */
  browserMajor: string;
  os: string;
  osMajor: string;
}

type Family = readonly [name: string, pattern: RegExp];

/**
 * In order, the first that fits: nearly every browser also names Chrome or Safari, so those come
 * last. A pattern's first group is the major version.
 */
const BROWSERS: readonly Family[] = [
  ['Facebook in-app', /FB(?:AV|SV)\/(\d{1,5})/],
  ['Facebook in-app', /FBAN|FB_IAB/],
  ['Samsung Internet', /SamsungBrowser\/(\d{1,5})/],
  ['Edge', /Edg(?:e|A|iOS)?\/(\d{1,5})/],
  ['Opera', /(?:OPR|OPT|OPiOS|Opera Mini|Opera)\/(\d{1,5})/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d{1,5})/],
  ['Android WebView', /; wv\).*Chrome\/(\d{1,5})/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d{1,5})/],
  ['Safari', /Version\/(\d{1,5}).*Safari\//],
];

/** iOS says "like Mac OS X", and Android says Linux, so each comes before the other. */
const SYSTEMS: readonly Family[] = [
  ['iOS', /(?:iPhone|iPad|iPod).*? OS (\d{1,5})/],
  ['Android', /Android (\d{1,5})/],
  ['Android', /Android/],
  ['Windows', /Windows NT (\d{1,5})/],
  ['ChromeOS', /CrOS \S+ (\d{1,5})/],
  ['macOS', /Mac OS X (\d{1,5})/],
  ['Linux', /Linux/],
];

function familyOf(userAgent: string, families: readonly Family[]): [name: string, major: string] {
  for (const [name, pattern] of families) {
    const match = pattern.exec(userAgent);
    if (match) return [name, match[1] ?? ''];
  }
  return ['other', ''];
}

export function browserFamily(userAgent: string): BrowserFamily {
  const [browser, browserMajor] = familyOf(userAgent, BROWSERS);
  const [os, osMajor] = familyOf(userAgent, SYSTEMS);
  return { browser, browserMajor, os, osMajor };
}

/**
 * Whether a user-agent names itself a bot, crawler, spider or headless browser, or is empty. Cubot
 * is a make of budget Android phone, not a bot.
 */
export function isBot(userAgent: string): boolean {
  return !userAgent.trim() || /(?<!cu)bot|crawl|spider|headless/i.test(userAgent);
}
