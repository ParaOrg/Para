import type { ErrorNote } from './error-report-schema';

type Device = ErrorNote['device'];

function pixelRatioClass(ratio: number): Device['pixelRatio'] {
  if (ratio < 1.25) return '1';
  if (ratio < 1.75) return '1.5';
  return ratio < 2.5 ? '2' : '3';
}

/** The memory in GB as the browser rounds it, in three sizes. Safari and Firefox don't say. */
function memoryClass(): Device['memory'] {
  const memory: unknown = 'deviceMemory' in navigator ? navigator.deviceMemory : null;
  if (typeof memory !== 'number') return 'unknown';
  if (memory <= 2) return '≤2';
  return memory <= 4 ? '4' : '≥8';
}

/** This device in coarse sizes, for an error report: never its model. */
export function deviceClass(): Device {
  return {
    pixelRatio: pixelRatioClass(window.devicePixelRatio),
    pointer: window.matchMedia('(pointer: coarse)').matches ? 'coarse' : 'fine',
    memory: memoryClass(),
    gpu: 'unknown',
    isInstalled: window.matchMedia('(display-mode: standalone)').matches,
  };
}
