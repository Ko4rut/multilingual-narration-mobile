/** Các kiểu tọa độ, map props và POI được chia sẻ trong feature Map. */
import type { CameraRef } from "@maplibre/maplibre-react-native";

export type MapCoordinate = {
  /** Vĩ độ theo hệ tọa độ WGS84. */
  latitude: number;
  /** Kinh độ theo hệ tọa độ WGS84. */
  longitude: number;
};

/** Dữ liệu đầu vào cần thiết để render bản đồ, camera, GPS và POI. */
export type MapProps = {
  latitude?: number;
  longitude?: number;
  cameraRef: React.RefObject<CameraRef | null>;
  pois: PointOfInterest[];

};

/** Tọa độ dùng để vẽ marker vị trí hiện tại của người dùng. */
export type UserLocationMarkerProps = MapCoordinate;

/** POI đã được chuẩn hóa từ public API để dùng chung cho marker và card. */
export type PointOfInterest = MapCoordinate & {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  distanceMeters: number | null;
  categories: string[];
  /** Bán kính kích hoạt thuyết minh quanh POI, tính bằng mét. */
  triggerRadiusMeters: number;
};
