/** The ride being recorded, for the parts that show it outside its own screen. */
export interface RideClock {
  state: 'recording' | 'paused';
  /** Time recorded so far, pauses left out. */
  elapsedSeconds: number;
}

const wholeSeconds = (seconds: number) => Math.max(0, Math.floor(seconds));

const counted = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** A ride's time as a clock: 0:07, 12:04, and 1:02:03 from an hour on. */
export function rideClockTime(elapsedSeconds: number): string {
  const total = wholeSeconds(elapsedSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, '0');
  if (hours === 0) return `${minutes}:${seconds}`;
  return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
}

/** A ride's time in words, to the minute: a name made of it changes once a minute, not every second. */
export function rideTimeInWords(elapsedSeconds: number): string {
  const minutes = Math.floor(wholeSeconds(elapsedSeconds) / 60);
  if (minutes === 0) return 'under a minute';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && counted(hours, 'hour'), rest > 0 && counted(rest, 'minute')]
    .filter(Boolean)
    .join(' ');
}
