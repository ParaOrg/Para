import type { Contribution } from '../data/contributions-read';

const MANILA_DATE_TIME = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** A time as the studio reads it, in Manila: "Oct 19, 8:00 AM". */
export const manilaTime = (ms: number): string => MANILA_DATE_TIME.format(ms);

const MANILA_CLOCK = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  hour: 'numeric',
  minute: '2-digit',
});

/** A time of day in Manila: "8:14 AM". */
export const manilaClock = (ms: number): string => MANILA_CLOCK.format(ms);

/** From one time of day to another in Manila: "8:04 to 9:16 AM", "11:50 AM to 12:20 PM". */
export function manilaClockSpan(from: number, to: number): string {
  const [first, last] = [manilaClock(from), manilaClock(to)];
  const half = last.slice(-3);
  return `${first.endsWith(half) ? first.slice(0, -half.length) : first} to ${last}`;
}

const MANILA_DATE = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** A day in Manila: "Jan 25, 2026". */
export const manilaDate = (ms: number): string => MANILA_DATE.format(ms);

export const kilometres = (metres: number): string => `${(metres / 1000).toFixed(1)} km`;

/** A distance to the nearest 10 m, with no more figures than it needs: "2.6 km", "2.65 km". */
export const exactKilometres = (metres: number): string => `${exactKm(metres)} km`;
export const exactKm = (metres: number): string => String(Number((metres / 1000).toFixed(2)));

/** A hinto's length: "2 min". */
export const minutes = (seconds: number): string => `${Math.round(seconds / 60)} min`;

/** A length of time: "58 min" under an hour, "1h 05m" from one on. */
export function duration(ms: number): string {
  const total = Math.round(ms / 60_000);
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

/** A fare as it was paid, with its centavos only when it has any: "₱35", "₱13.50". */
export const pesos = (amount: number): string =>
  `₱${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

/** The two ends its contributor named, in order; one where they named one, none where none. */
export const namedEnds = (c: Contribution): string[] => [c.startName, c.endName].filter(Boolean);

/** What a recording is called: its places, or when it was. */
export const contributionName = (c: Contribution): string =>
  namedEnds(c).join(' to ') || `Recorded ${manilaTime(c.startedAt)}`;

/** The kinds contribution.vehicle allows, as its check lists them (migration contribution_fare). */
export const CONTRIBUTION_VEHICLES = [
  'jeep',
  'e_jeep',
  'uv_express',
  'bus',
  'train',
  'ferry',
  'tricycle',
  'other',
] as const;
export type ContributionVehicle = (typeof CONTRIBUTION_VEHICLES)[number];

const VEHICLE: Record<ContributionVehicle, string> = {
  jeep: 'Jeep',
  e_jeep: 'E-Jeep',
  uv_express: 'UV Express',
  bus: 'Bus',
  train: 'Train',
  ferry: 'Ferry',
  tricycle: 'Tricycle',
  other: 'Other',
};

export const isContributionVehicle = (vehicle: string): vehicle is ContributionVehicle =>
  Object.hasOwn(VEHICLE, vehicle);

/** Whether its contributor said what they rode. */
export const isRideSaid = (vehicle: string | null): vehicle is string =>
  vehicle !== null && vehicle !== '';

/** A vehicle as the studio names it; a kind it does not know shows as stored. */
export const vehicleName = (vehicle: string | null): string => {
  if (!isRideSaid(vehicle)) return 'Not said';
  return isContributionVehicle(vehicle) ? VEHICLE[vehicle] : vehicle;
};
