import type { Diagnosis } from './diagnose';

export interface MapFailureDiagnosticsProps {
  /** What went wrong, as MapLibre or the load's clock said it. */
  message: string;
  /** What the device and the style's address answered. */
  diagnosis: Diagnosis;
  /** What the map's container held when the load failed. */
  dom: string;
  /** How far the map got: its events, in order, each with its time. */
  trace: readonly string[];
  /** The style the map was asked to draw. */
  styleUrl: string;
}

/**
 * An editor's account of a map that did not load, under the loader's failure words and Try again
 * in the studio: the raw error, what the device answered, the container and the events. A
 * commuter never sees it (map-diagnostics.tsx).
 */
export function MapFailureDiagnostics({
  message,
  diagnosis,
  dom,
  trace,
  styleUrl,
}: MapFailureDiagnosticsProps) {
  return (
    <div className="w-full text-left text-xs text-text-secondary">
      <p className="break-words">{message}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="font-medium">WebGL</dt>
        <dd>{diagnosis.webgl}</dd>
        <dt className="font-medium">Renderer</dt>
        <dd className="break-words">{diagnosis.renderer ?? '(hidden)'}</dd>
        <dt className="font-medium">Style fetch</dt>
        <dd className="break-words">{diagnosis.styleFetch}</dd>
        <dt className="font-medium">DOM</dt>
        <dd className="break-words">{dom}</dd>
        <dt className="font-medium">Events</dt>
        <dd className="break-words">{trace.length ? trace.join(' → ') : '(none fired)'}</dd>
      </dl>
      <p className="mt-2">
        Tile source: <code className="break-all">{styleUrl}</code>
      </p>
    </div>
  );
}
