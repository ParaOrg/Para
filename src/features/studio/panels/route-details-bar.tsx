import { routeFormWords } from './form-small-words';
import { MODES } from './mode-labels';
import type { useSavePanel } from './use-save-panel';
import { SheetBar } from '../common/sheet-bar';

interface RouteDetailsBarProps {
  panel: Pick<ReturnType<typeof useSavePanel>, 'ends' | 'mode' | 'isLoop' | 'signboard'>;
}

/** The small bar of a route's details: its two ends, or an ikot's name, and what rides it. */
export function RouteDetailsBar({
  panel: { ends, mode, isLoop, signboard },
}: RouteDetailsBarProps) {
  const { title, line } = routeFormWords({
    origin: ends.headPlace?.label ?? null,
    destination: ends.tailPlace?.label ?? null,
    ikotName: isLoop ? signboard : null,
    vehicle: MODES.find(({ value }) => value === mode)?.label ?? null,
  });
  return <SheetBar title={title} detail={line} hasFull />;
}
