/** Kiểu tọa độ tối thiểu dùng cho các phép tính khoảng cách. */
export type GeoCoordinate = {
  latitude: number;
  longitude: number;
};

/** Chuyển giá trị độ sang radian. */
function toRadians(value: number): number {
  return value * (Math.PI / 180);
}

/** Tính khoảng cách theo mét giữa hai tọa độ bằng công thức Haversine. */
export function calculateDistanceMeters(
  from: GeoCoordinate,
  destination: GeoCoordinate,
): number {
  const earthRadiusMeters = 6_371_000;
  const latitudeDelta = toRadians(destination.latitude - from.latitude);
  const longitudeDelta = toRadians(destination.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const destinationLatitude = toRadians(destination.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(destinationLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return Math.round(
    2 * earthRadiusMeters * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)),
  );
}
