/**
 * Xin quyền vị trí và theo dõi GPS.
 *
 * Hook dùng chung cho Explore, Map và tự động kích hoạt thuyết minh.
 */
import * as Location from "expo-location";
import { useEffect, useState } from "react";

/**
 * Xin quyền foreground location, đọc vị trí đầu tiên và đăng ký theo dõi GPS.
 * Hook luôn hủy subscription khi component unmount hoặc quá trình khởi tạo bị hủy.
 */
export function useUserLocation(enabled = true) {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [permission, setPermission] = useState<Location.PermissionStatus | null>(null);
  const [servicesEnabled, setServicesEnabled] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(function setupLocationTracking() {
    if (!enabled) {
      setLocation(null);
      setPermission(null);
      setServicesEnabled(null);
      setErrorMessage(null);
      return;
    }
    let active = true;
    let subscription: Location.LocationSubscription | null = null;

    /** Chỉ ghi nhận tọa độ mới khi component vẫn còn hoạt động. */
    function handlePositionUpdate(newLocation: Location.LocationObject): void {
      if (!active) {
        return;
      }

      setLocation(newLocation);
    }

    /** Xin quyền, kiểm tra dịch vụ GPS và bắt đầu watcher theo khoảng cách. */
    async function startTracking(): Promise<void> {
      try {
        setErrorMessage(null);
        const permissionResult = await Location.requestForegroundPermissionsAsync();

        if (!active) {
          return;
        }

        setPermission(permissionResult.status);

        if (permissionResult.status !== Location.PermissionStatus.GRANTED) {
          return;
        }

        const locationServicesEnabled = await Location.hasServicesEnabledAsync();

        if (!active) {
          return;
        }

        setServicesEnabled(locationServicesEnabled);
        if (!locationServicesEnabled) {
          return;
        }

        // Không bắt buộc có vị trí đầu tiên để vẽ bản đồ.
        try {
          const initialPosition = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });

          handlePositionUpdate(initialPosition);
        } catch (cause) {
          console.warn("Chưa lấy được vị trí GPS đầu tiên.", cause);
        }

        if (!active) {
          return;
        }

        const watcher = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 10,
          },
          handlePositionUpdate,
        );

        // Permission hoặc component có thể thay đổi khi await đang chạy.
        // Khi đó phải hủy watcher vừa tạo ngay để không rò rỉ subscription.
        if (!active) {
          watcher.remove();
          return;
        }

        subscription = watcher;
      } catch (cause) {
        if (active) {
          console.warn("Không thể khởi động theo dõi vị trí GPS.", cause);
          setErrorMessage("Unable to start location tracking.");
        }
      }
    }

    void startTracking();

    /** Ngăn callback bất đồng bộ cập nhật state và giải phóng GPS watcher. */
    return function stopLocationTracking() {
      active = false;

      if (subscription !== null) {
        subscription.remove();
        subscription = null;
      }
    };
  }, [enabled]);

  return { errorMessage, location, permission, servicesEnabled };
}
