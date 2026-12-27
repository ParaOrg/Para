const PROBE_KEY = 'para.studio.probe';

/**
 * Whether this browser lets the studio keep a choice: storage that is blocked (private mode, a
 * browser's setting) or full takes nothing, and the choice lasts only until the studio is closed.
 */
export function canKeep(): boolean {
  try {
    localStorage.setItem(PROBE_KEY, '1');
    localStorage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}
