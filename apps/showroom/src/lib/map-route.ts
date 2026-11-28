import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { LatLng } from "@synapse/domain";

const SOURCE = "poi-route";
const FIT_PADDING = 80;

function lineOf(from: LatLng, to: LatLng) {
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: [[from.lng, from.lat], [to.lng, to.lat]] },
  };
}

/** Dashed straight line from the development to a point of interest, framed in view. */
export function showRoute(map: MapLibreMap, from: LatLng, to: LatLng): void {
  const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
  if (source) source.setData(lineOf(from, to));
  else {
    map.addSource(SOURCE, { type: "geojson", data: lineOf(from, to) });
    map.addLayer({
      id: SOURCE,
      type: "line",
      source: SOURCE,
      layout: { "line-cap": "round" },
      paint: { "line-color": "#0b1220", "line-width": 3, "line-dasharray": [2, 2] },
    });
  }
  map.fitBounds(
    [
      [Math.min(from.lng, to.lng), Math.min(from.lat, to.lat)],
      [Math.max(from.lng, to.lng), Math.max(from.lat, to.lat)],
    ],
    { padding: FIT_PADDING, maxZoom: 15, duration: 600 },
  );
}

export function clearRoute(map: MapLibreMap): void {
  if (map.getLayer(SOURCE)) map.removeLayer(SOURCE);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}
