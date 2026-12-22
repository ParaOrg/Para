// The values an error report's fixed fields can hold, as the page and the Worker write them
// (src/shared/lib/error-report-schema.ts, workers/site/src/browser-family.ts). Written again here
// because the workflow checks out this folder alone; tests/unit/error-text-test.mjs holds the two
// together.

export const ERROR_PAGES = ['public-map', 'studio'];

export const ERROR_KINDS = [
  'error',
  'rejection',
  'boundary',
  'preload',
  'webgl-none',
  'map-style',
  'webgl-lost',
  'map-timeout',
  'data',
  'query',
];

export const BROWSERS = [
  'Facebook in-app',
  'Samsung Internet',
  'Edge',
  'Opera',
  'Firefox',
  'Android WebView',
  'Chrome',
  'Safari',
  'other',
];

export const SYSTEMS = ['iOS', 'Android', 'Windows', 'ChromeOS', 'macOS', 'Linux', 'other'];

export const PIXEL_RATIOS = ['1', '1.5', '2', '3'];
export const POINTERS = ['coarse', 'fine'];
export const MEMORIES = ['≤2', '4', '≥8', 'unknown'];

export const GPU_FAMILIES = [
  'Adreno',
  'Mali',
  'PowerVR',
  'Intel',
  'AMD',
  'NVIDIA',
  'Apple',
  'SwiftShader',
  'other',
  'unknown',
];
