const STEPS = [
  { unit: 'day', seconds: 86_400 },
  { unit: 'hour', seconds: 3_600 },
  { unit: 'minute', seconds: 60 },
] as const;

const AGO = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

/** How long ago an ISO time was: "just now", "2 hours ago"; null when it cannot be read. */
export function agoWords(iso: string, now: number): string | null {
  const seconds = (now - Date.parse(iso)) / 1000;
  if (Number.isNaN(seconds)) return null;
  const step = STEPS.find((s) => seconds >= s.seconds);
  return step ? AGO.format(-Math.floor(seconds / step.seconds), step.unit) : 'just now';
}
