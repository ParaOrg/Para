import type { LibraryWay } from './library-way';
import { PanelNote } from '../common/panel-note';

/** What the window has to say of the route it was opened from: why its switches can't be used, or what one refused. */
export function CollectionWayNote({ way }: { way: LibraryWay }) {
  return (
    <>
      {way.problem && <PanelNote tone="problem">{way.problem}</PanelNote>}
      {way.lockedReason && <PanelNote tone="locked">{way.lockedReason}</PanelNote>}
      {way.status === 'loading' && (
        <PanelNote tone="busy">Reading this route’s signboards…</PanelNote>
      )}
      {way.status === 'failed' && (
        <PanelNote tone="problem" action={{ label: 'Try again', onPress: way.retry }}>
          Couldn’t read this route’s signboards, so none can be switched.
        </PanelNote>
      )}
    </>
  );
}
