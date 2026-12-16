/**
 * Chịu trách nhiệm xin quyền camera và nhận dữ liệu QR từ expo-camera.
 * Chống callback quét lặp cho tới khi người dùng chủ động chọn "Quét mã khác".
 * Hook này không gọi API và không xử lý audio.
 */
import { useCameraPermissions, type ScanningResult } from "expo-camera";
import { useCallback, useEffect, useRef } from "react";

export function useQrScan(onQrCodeScanned: (qrCode: string) => void) {
  const [permission, requestPermission] = useCameraPermissions();
  const requestedPermissionRef = useRef<boolean>(false);
  const scanLockedRef = useRef<boolean>(false);

  // Luồng QR 01 — Tự xin quyền một lần khi hệ điều hành còn cho phép hỏi.
  useEffect(function requestCameraPermissionEffect() {
    if (permission === null) {
      return;
    }

    if (permission.granted) {
      return;
    }

    if (!permission.canAskAgain) {
      return;
    }

    if (requestedPermissionRef.current) {
      return;
    }

    requestedPermissionRef.current = true;
    void requestPermission();
  }, [permission, requestPermission]);

  const handleBarcodeScanned = useCallback(
    function handleBarcodeScanned(result: ScanningResult): void {
      if (scanLockedRef.current) {
        return;
      }

      const scannedValue = result.data.trim();

      if (scannedValue.length === 0) {
        return;
      }

      // Luồng QR 02 — Khóa ngay sau mã đầu tiên có dữ liệu để các khung hình sau
      // không gửi thêm yêu cầu trong khi ứng dụng đang xử lý mã này.
      scanLockedRef.current = true;
      onQrCodeScanned(scannedValue);
    },
    [onQrCodeScanned],
  );

  const resetScan = useCallback(function resetScan(): void {
    // Chỉ mở khóa khi màn hình đã sẵn sàng nhận một QR mới.
    scanLockedRef.current = false;
  }, []);

  let hasPermission = false;

  if (permission !== null) {
    if (permission.granted) {
      hasPermission = true;
    } else {
      hasPermission = false;
    }
  }

  return {
    hasPermission,
    requestPermission,
    handleBarcodeScanned,
    resetScan,
  };
}
