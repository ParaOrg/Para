import type { PublicationState, PublicationSubject } from '../data/publication';

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** When the map was published: "26 Nov 2026, 12:46 AM". */
export function publishedWords(publishedAt: string): string {
  const at = new Date(publishedAt);
  return `${DAY.format(at)}, ${CLOCK.format(at)}`;
}

/** How much is on the published map: each route once, and each signboard picture once. */
export function publishedCounts({ directions, hotspots }: PublicationState['published']) {
  return [
    { count: new Set(directions.map((direction) => direction.routeId)).size, one: 'route' },
    { count: hotspots.length, one: 'hotspot' },
    {
      count: new Set(directions.flatMap((direction) => direction.signboards ?? [])).size,
      one: 'signboard',
    },
  ].map(({ count, one }) => ({ count, label: count === 1 ? one : `${one}s` }));
}

/** What waits, by what tonight's publish does to it. */
export function byEffect(waiting: readonly PublicationSubject[]) {
  return {
    reaching: waiting.filter((subject) => subject.status === 'approved'),
    leaving: waiting.filter((subject) => subject.status === 'taken_down'),
  };
}

/** "2 reach the map, 1 leaves it"; one side alone when the other has none. */
export function waitingWords(waiting: readonly PublicationSubject[]): string {
  const { reaching, leaving } = byEffect(waiting);
  const reach = `${reaching.length} ${reaching.length === 1 ? 'reaches' : 'reach'} the map`;
  const leave = `${leaving.length} ${leaving.length === 1 ? 'leaves' : 'leave'}`;
  if (leaving.length === 0) return reach;
  return reaching.length === 0 ? `${leave} the map` : `${reach}, ${leave} it`;
}
