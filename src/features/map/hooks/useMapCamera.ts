/** Sở hữu MapLibre camera ref và thao tác focus camera theo tọa độ. */
import { useRef } from "react";

import type { CameraRef } from "@maplibre/maplibre-react-native";

/** Cung cấp camera ref dùng chung và thao tác focus theo tọa độ bản đồ. */
export function useMapCamera() {
  const cameraRef = useRef<CameraRef>(null);

  /** Di chuyển camera tới tọa độ, tăng zoom và tạo chuyển động ngắn. */
  function focusLocation(latitude: number, longitude: number) {
    cameraRef.current?.easeTo({
      center: [longitude, latitude],
      zoom: 16,
      duration: 500,
    });
  }

  return {
    cameraRef,
    focusLocation,
  };
}
