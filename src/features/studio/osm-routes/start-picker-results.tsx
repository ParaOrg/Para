import { useEffect, useRef } from 'react';

import { ChevronLeftIcon } from '@/shared/ui/route-icons';

import { ModeTile } from './osm-route-modes';
import type { OsmRouteKind } from './osm-route-schema';
import { SearchIcon } from './osm-table-icons';
import { PanelEmpty } from '../common/panel-empty';
import { PanelNote } from '../common/panel-note';

/** A route a picker lists, OSM's or old Para's. */
export interface StartPickerRow {
  id: string;
  kind: OsmRouteKind;
  name: string;
  /** "Jeepney · T110 · 1 gap". */
  detail: string;
}

/** What a picker says instead of a list, in its own routes' words. */
export interface StartPickerWords {
  reading: string;
  failed: string;
  ask: string;
  none: string;
  noneDetail: string;
}

interface StartPickerResultsProps {
  /** The list's name to a screen reader. */
  label: string;
  words: StartPickerWords;
  status: 'pending' | 'error' | 'success';
  /** Something was searched for, or the map's centre was looked at. */
  isAsked: boolean;
  rows: readonly StartPickerRow[];
  /** The route just come back from, whose row takes the focus; null as the picker opens. */
  returnTo: string | null;
  onRetry: () => void;
  onChoose: (id: string) => void;
  /** The row a pointer or the focus is on, for the map to show its line; null as it leaves. */
  onPoint: (id: string | null) => void;
}

/** The routes a picker found, or what is happening instead: loading, failed, nothing asked, none found. */
export function StartPickerResults({
  label,
  words,
  status,
  isAsked,
  rows,
  returnTo,
  onRetry,
  onChoose,
  onPoint,
}: StartPickerResultsProps) {
  const returnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => returnRef.current?.focus(), []);
  if (status === 'pending') return <PanelNote tone="busy">{words.reading}</PanelNote>;
  if (status === 'error')
    return (
      <PanelNote tone="problem" action={{ label: 'Try again', onPress: onRetry }}>
        {words.failed}
      </PanelNote>
    );
  if (!isAsked) return <p className="text-sm/5 text-para-text-secondary">{words.ask}</p>;
  if (rows.length === 0)
    return <PanelEmpty icon={<SearchIcon />} title={words.none} detail={words.noneDetail} />;
  return (
    <ul aria-label={label} className="flex flex-col gap-1" onPointerLeave={() => onPoint(null)}>
      {rows.map(({ id, kind, name, detail }) => (
        <li key={id}>
          <button
            ref={id === returnTo ? returnRef : undefined}
            type="button"
            onClick={() => onChoose(id)}
            onPointerEnter={() => onPoint(id)}
            onFocus={() => onPoint(id)}
            onBlur={() => onPoint(null)}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left -outline-offset-2 hover:bg-para-surface-hover focus-visible:bg-para-surface-hover"
          >
            <ModeTile kind={kind} size="card" />
            <span className="min-w-0 flex-1 text-sm/5 wrap-anywhere">
              <span className="block font-semibold text-para-text-primary">{name}</span>
              <span className="block text-para-text-secondary">{detail}</span>
            </span>
            <span
              aria-hidden
              className="size-4 shrink-0 rotate-180 text-para-icon-secondary *:size-full"
            >
              <ChevronLeftIcon />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
