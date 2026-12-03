/**
 * Ghép bản đồ offline với quyền GPS và các điều khiển tương tác.
 * GPS chỉ được dùng để hiển thị vị trí, không quyết định việc nạp PMTiles.
 */
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/hooks/use-theme";
import { useUserLocation } from "@/hooks/use-user-location";
import { usePublicPois } from "@/hooks/use-public-pois";
import { isWithinRequiredMap } from "@/features/offline/constants/requiredMap";

import { BOTTOM_SHEET_COLLAPSED_HEIGHT } from "../constants/map-bottom-sheet";
import { useMapCamera } from "../hooks/useMapCamera";
import MapPoiBottomSheet from "./MapPoiBottomSheet";
import { FocusLocationButton } from "./FocusLocationButton";
import { MapLibreMap } from "./MapLibreMap";

/**
 * Điều phối dữ liệu của màn hình Map: GPS, public POI, camera và bottom sheet.
 * Đây là nơi ghép các hook/service; component bản đồ con chỉ chịu trách nhiệm render.
 */
export default function MapController() {
  const theme = useTheme();
  const { location, permission } = useUserLocation();
  const { cameraRef, focusLocation } = useMapCamera();

  let latitude: number | undefined;
  let longitude: number | undefined;
  let canFocus = false;

  if (location !== null) {
    latitude = location.coords.latitude;
    longitude = location.coords.longitude;
    canFocus = isWithinRequiredMap(latitude, longitude);
  }

  // Chỉ truyền tọa độ cho danh sách POI khi GPS đã có đủ hai giá trị.
  let currentLocation: { latitude: number; longitude: number } | null = null;
  if (latitude !== undefined && longitude !== undefined) {
    currentLocation = { latitude, longitude };
  }
  const { pois, errorMessage, isLoading } = usePublicPois(currentLocation);

  /** Đưa camera về vị trí người dùng khi tọa độ nằm trong phạm vi PMTiles đã đóng gói. */
  function focusOnCurrentPosition(): void {
    if (!canFocus || latitude === undefined || longitude === undefined) {
      return;
    }

    focusLocation(latitude, longitude);
  }

  return (
    <View style={styles.container}>
      <MapLibreMap
        latitude={latitude}
        longitude={longitude}
        cameraRef={cameraRef}
        pois={pois}
      />

      {permission === LocationPermissionDenied && (
        <Text
          style={[
            styles.permissionNotice,
            {
              color: theme.colors.textPrimary,
              backgroundColor: theme.colors.card,
            },
          ]}
        >
          Bạn vẫn xem được bản đồ offline; bật GPS để xác định vị trí của mình.
        </Text>
      )}

      {canFocus && (
        <View
          style={[
            styles.controls,
            {
              right: theme.spacing.md + theme.spacing.xs,
              bottom: BOTTOM_SHEET_COLLAPSED_HEIGHT + theme.spacing.md,
            },
          ]}
        >
          <FocusLocationButton onPress={focusOnCurrentPosition} />
        </View>
      )}

      <MapPoiBottomSheet
        errorMessage={errorMessage}
        isLoading={isLoading}
        pois={pois}
      />
    </View>
  );
}

const LocationPermissionDenied = "denied";

const styles = StyleSheet.create({
  container: { flex: 1 },
  controls: { position: "absolute", zIndex: 1 },
  permissionNotice: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 10,
    zIndex: 1,
  },
});
