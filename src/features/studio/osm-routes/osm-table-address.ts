import * as z from 'zod/mini';

import { isDay } from './osm-dates';
import {
  DEFAULT_QUERY,
  DEFAULT_SORT,
  EDITED_PRESETS,
  IN_PARA,
  MODE_TABS,
  NEEDS_WORK,
  SORT_KEYS,
  type EditedFilter,
  type InPara,
  type NeedsWork,
  type OsmTableQuery,
  type OsmTableSort,
} from './osm-table-query';

/*
 * The OSM routes table in the address, so a link, a reload and Back show the same table:
 * `q` the search, `mode`, `edited` (30d, 90d, year, or 2026-09-01..2026-11-30), `work` (gaps,
 * no-stops, clipped), `network` once per network, `in-para` (yes, no), `sort` (name, or -name for
 * Z to A), `page`, and `route`, the relation whose drawer is open. Each is checked as it is read: a hand-edited address
 * that makes no sense reads as the default.
 */

const PARAMS = [
  'q',
  'mode',
  'edited',
  'work',
  'network',
  'in-para',
  'sort',
  'page',
  'route',
] as const;

const modeSchema = z.enum(MODE_TABS);
const presetSchema = z.enum(EDITED_PRESETS);
const needsWorkSchema = z.enum(NEEDS_WORK);
const inParaSchema = z.enum(IN_PARA);
const sortKeySchema = z.enum(SORT_KEYS);
/** A page number as typed: 1 to 999999. */
const pageSchema = z.string().check(z.regex(/^[1-9]\d{0,5}$/));
/** A relation id: a whole number from 1. */
const routeIdSchema = z.string().check(z.regex(/^[1-9]\d{0,11}$/));

function editedFrom(text: string | null): EditedFilter {
  const preset = presetSchema.safeParse(text);
  if (preset.success) return { kind: 'preset', preset: preset.data };
  const [from = '', to = ''] = (text ?? '').split('..');
  if (isDay(from) && isDay(to))
    return from <= to ? { kind: 'range', from, to } : { kind: 'range', from: to, to: from };
  return { kind: 'any' };
}

function editedText(edited: EditedFilter): string | null {
  if (edited.kind === 'any') return null;
  return edited.kind === 'preset' ? edited.preset : `${edited.from}..${edited.to}`;
}

function sortFrom(text: string | null): OsmTableSort {
  const isDescending = text?.startsWith('-') ?? false;
  const key = sortKeySchema.safeParse(isDescending ? text?.slice(1) : text);
  return key.success ? { key: key.data, direction: isDescending ? 'desc' : 'asc' } : DEFAULT_SORT;
}

const sortText = ({ key, direction }: OsmTableSort) => `${direction === 'desc' ? '-' : ''}${key}`;

/** The table the address asks for. */
export function queryFromSearch(search: string): OsmTableQuery {
  const params = new URLSearchParams(search);
  const mode = modeSchema.safeParse(params.get('mode'));
  const page = pageSchema.safeParse(params.get('page'));
  const routeId = routeIdSchema.safeParse(params.get('route'));
  const needsWork = (params.get('work') ?? '').split(',').flatMap((reason): NeedsWork[] => {
    const parsed = needsWorkSchema.safeParse(reason);
    return parsed.success ? [parsed.data] : [];
  });
  const inPara = (params.get('in-para') ?? '').split(',').flatMap((answer): InPara[] => {
    const parsed = inParaSchema.safeParse(answer);
    return parsed.success ? [parsed.data] : [];
  });
  return {
    search: params.get('q') ?? '',
    mode: mode.success ? mode.data : DEFAULT_QUERY.mode,
    edited: editedFrom(params.get('edited')),
    needsWork: NEEDS_WORK.filter((reason) => needsWork.includes(reason)),
    networks: [...new Set(params.getAll('network'))],
    inPara: IN_PARA.filter((answer) => inPara.includes(answer)),
    sort: sortFrom(params.get('sort')),
    page: page.success ? Number(page.data) : 1,
    routeId: routeId.success ? Number(routeId.data) : null,
  };
}

/** The query string for a table, every parameter of the page's own left as it was. */
export function searchWithQuery(search: string, query: OsmTableQuery): string {
  const params = new URLSearchParams(search);
  for (const name of PARAMS) params.delete(name);
  const set = (name: (typeof PARAMS)[number], value: string | null) => {
    if (value !== null && value !== '') params.set(name, value);
  };
  set('q', query.search);
  set('mode', query.mode === 'all' ? null : query.mode);
  set('edited', editedText(query.edited));
  set('work', query.needsWork.join(','));
  for (const network of query.networks) params.append('network', network);
  set('in-para', query.inPara.join(','));
  const isDefaultSort =
    query.sort.key === DEFAULT_SORT.key && query.sort.direction === DEFAULT_SORT.direction;
  set('sort', isDefaultSort ? null : sortText(query.sort));
  set('page', query.page > 1 ? String(query.page) : null);
  set('route', query.routeId === null ? null : String(query.routeId));
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}
