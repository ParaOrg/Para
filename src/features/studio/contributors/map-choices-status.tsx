import type { MapChoicesProps } from './map-choices';
import { PanelNote } from '../common/panel-note';

type MapChoicesStatusProps = Pick<MapChoicesProps, 'isReading' | 'hasFailed' | 'onRetry'>;

/** How the hintos and the stops asked for are getting on; nothing once they are on the map. */
export function MapChoicesStatus({ isReading, hasFailed, onRetry }: MapChoicesStatusProps) {
  if (isReading) return <PanelNote tone="busy">Reading them…</PanelNote>;
  if (!hasFailed) return null;
  return (
    <PanelNote tone="warning" action={{ label: 'Try again', onPress: onRetry }}>
      They could not be read.
    </PanelNote>
  );
}
