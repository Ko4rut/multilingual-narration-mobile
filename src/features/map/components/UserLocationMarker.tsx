/** Chuyển tọa độ người dùng thành GeoJSON source và circle layer trên MapLibre. */
import { GeoJSONSource, Layer } from "@maplibre/maplibre-react-native";

import type { UserLocationMarkerProps } from "../types/map.types";

/** Vẽ vị trí GPS bằng circle layer màu xanh tại đúng cặp longitude/latitude. */
export function UserLocationMarker({
  latitude,
  longitude,
}: UserLocationMarkerProps) {
  return (
    <GeoJSONSource
      id="user-location-source"
      data={{
        type: "Feature",
        properties: {},

        geometry: {
          type: "Point",
          coordinates: [longitude, latitude],
        },
      }}
    >
      <Layer
        id="user-location-marker"
        type="circle"
        paint={{
          "circle-radius": 10,
          "circle-color": "#2563eb",
          "circle-stroke-width": 3,
          "circle-stroke-color": "white",
        }}
      />
    </GeoJSONSource>
  );
}
