/**
 * Said over a map that did not come, on a page whose HTML draws no map loader: the contributor
 * page's, which keeps this box and its own retry (useMapReconnect). The public map and the studio
 * say it in their loader instead (page-loader.ts, MapFailureActions). Presentational: MapView
 * decides when.
 */
export function MapFailure() {
  return (
    <div className="absolute inset-x-0 top-0 z-30 m-4 rounded-lg bg-red-50 p-4 text-sm text-red-900 shadow ring-1 ring-red-200">
      <p className="font-medium">The map failed to load.</p>
    </div>
  );
}
