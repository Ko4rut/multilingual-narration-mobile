/** Hiển thị các POI ACTIVE trên bản đồ theo tọa độ API. */
import { GeoJSONSource, Layer, Marker } from "@maplibre/maplibre-react-native";
import { Image } from "expo-image";
import type { Feature, FeatureCollection, Polygon, Position } from "geojson";
import type { ReactElement } from "react";
import { StyleSheet, Text, View } from "react-native";

import { isWithinRequiredMap } from "@/features/offline/constants/requiredMap";
import { useTheme } from "@/hooks/use-theme";

import { MAP_ASSETS } from "../constants/map-assets";
import {
  EARTH_RADIUS_METERS,
  TRIGGER_RADIUS_CIRCLE_SEGMENTS,
} from "../constants/map-marker";
import type { PointOfInterest } from "../types/map.types";

type MapPoiMarkersProps = {
  pois: PointOfInterest[];
};

/**
 * Tạo polygon tròn theo mét trên bề mặt Trái Đất.
 * Polygon giữ bán kính thật khi camera thay đổi mức zoom.
 */
function createTriggerRadiusFeature(poi: PointOfInterest): Feature<Polygon> {
  const latitudeRadians = poi.latitude * Math.PI / 180;
  const longitudeRadians = poi.longitude * Math.PI / 180;
  const angularDistance = poi.triggerRadiusMeters / EARTH_RADIUS_METERS;
  const coordinates: Position[] = [];

  for (let index = 0; index <= TRIGGER_RADIUS_CIRCLE_SEGMENTS; index += 1) {
    const bearing = 2 * Math.PI * index / TRIGGER_RADIUS_CIRCLE_SEGMENTS;
    const destinationLatitude = Math.asin(
      Math.sin(latitudeRadians) * Math.cos(angularDistance) +
      Math.cos(latitudeRadians) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const destinationLongitude = longitudeRadians + Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitudeRadians),
      Math.cos(angularDistance) -
        Math.sin(latitudeRadians) * Math.sin(destinationLatitude),
    );
    coordinates.push([
      destinationLongitude * 180 / Math.PI,
      destinationLatitude * 180 / Math.PI,
    ]);
  }

  return {
    type: "Feature",
    properties: { poiId: poi.id },
    geometry: { type: "Polygon", coordinates: [coordinates] },
  };
}

/**
 * Chuyển danh sách POI thành marker MapLibre dùng asset SVG chung.
 * POI ngoài phạm vi bản đồ offline bị loại bỏ để không hiển thị trên nền trống.
 */
export function MapPoiMarkers({ pois }: MapPoiMarkersProps) {
  const theme = useTheme();
  const markers: ReactElement[] = [];
  const radiusFeatures: Feature<Polygon>[] = [];

  for (const poi of pois) {
    if (!isWithinRequiredMap(poi.latitude, poi.longitude)) {
      continue;
    }

    radiusFeatures.push(createTriggerRadiusFeature(poi));

    markers.push(
      <Marker
        anchor="bottom"
        id={`poi-marker-${poi.id}`}
        key={poi.id}
        lngLat={[poi.longitude, poi.latitude]}
      >
        <View
          accessible
          accessibilityLabel={poi.name}
          accessibilityRole="image"
          style={styles.markerContainer}
        >
          {/* Tên nằm trên marker nhưng toàn bộ cụm vẫn neo đáy tại tọa độ POI. */}
          <Text
            numberOfLines={2}
            style={[
              theme.typography.bodyStrong,
              styles.label,
              { color: "#EF4444" },
            ]}
          >
            {poi.name}
          </Text>
          <Image contentFit="contain" source={MAP_ASSETS.poiMarker} style={styles.marker} />
        </View>
      </Marker>,
    );
  }

  const triggerRadiusCollection: FeatureCollection<Polygon> = {
    type: "FeatureCollection",
    features: radiusFeatures,
  };

  return (
    <>
      {/* Vùng trigger được render trước để luôn nằm dưới marker. */}
      <GeoJSONSource id="poi-trigger-radius-source" data={triggerRadiusCollection}>
        <Layer
          id="poi-trigger-radius-fill"
          type="fill"
          paint={{
            "fill-color": "#F59E0B",
            "fill-opacity": 0.3,
            "fill-outline-color": "#F59E0B",
          }}
        />
      </GeoJSONSource>
      {markers}
    </>
  );
}

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: "center",
  },
  label: {
    width: 150,
    marginBottom: 2,
    textAlign: "center",
  },
  marker: {
    width: 32,
    height: 42,
  },
});
