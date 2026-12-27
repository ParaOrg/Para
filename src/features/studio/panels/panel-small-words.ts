import type { Hotspot } from '@/features/routes/model/hotspots';

import { KIND_WORD } from './place-summary';
import { counted, type SmallWords } from '../common/small-words';
import { lockMessage, OTHER_EDITOR, type DraftLock } from '../data/draft-lock';

interface RouteListRead {
  /** The way most of them go; null where none has one. */
  going: string | null;
  isLoading: boolean;
  hasFailed: boolean;
}

/** Under how many routes are on a road: the way they go, or why there is none to say. */
export function routeListLine({ going, isLoading, hasFailed }: RouteListRead): string {
  if (going) return going;
  if (isLoading) return 'Reading the saved routes…';
  return hasFailed ? 'Routes didn’t load' : 'Pick one to see where it goes';
}

/** "Hintuan · 5 routes here". */
export const hotspotLine = (hotspot: Pick<Hotspot, 'kind'>, routes: number): string =>
  `${KIND_WORD[hotspot.kind]} · ${counted(routes, 'route')} here`;

interface DraftsRead {
  /** Undefined until they are read. */
  counts: { yours: number; others: number } | undefined;
  hasFailed: boolean;
}

/** "2 drafts" over "1 yours · 1 another editor’s". */
export function draftsWords({ counts, hasFailed }: DraftsRead): SmallWords {
  if (!counts)
    return { title: 'Drafts', line: hasFailed ? 'Drafts didn’t load' : 'Reading the drafts…' };
  const { yours, others } = counts;
  if (yours + others === 0) return { title: 'Drafts', line: 'No drafts' };
  const whose = [
    yours > 0 && `${yours} yours`,
    others > 0 && `${others} ${others === 1 ? 'another editor’s' : 'other editors’'}`,
  ];
  return { title: counted(yours + others, 'draft'), line: whose.filter(Boolean).join(' · ') };
}

/** Who holds a draft, in its name's place; its name until that is known. */
export function heldWords(lock: DraftLock, name: string): SmallWords {
  if (lock.state !== 'other') return { title: name, line: lockMessage(lock) };
  return {
    title: `Being changed by ${lock.name ?? OTHER_EDITOR}`,
    line: 'You can look at it, but not change it.',
  };
}
