/**
 * Ghép QR Scanner, QR Resolve hook và phần hiển thị audio đã tìm được.
 * UI không thực hiện fetch trực tiếp; camera chỉ hoạt động ở trạng thái idle.
 */
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/hooks/use-theme";
import { useLanguagePreference } from "@/features/settings/context/LanguagePreferenceContext";

import { useQrResolution } from "../hooks/useQrResolution";
import { useQrScan } from "../hooks/useQrScan";
import { QrScanInstructions } from "./QrScanInstructions";
import { QrScanViewfinder } from "./QrScanViewfinder";

export default function QrScanScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { languageCode } = useLanguagePreference();
  const navigationStartedRef = useRef(false);

  const {
    status,
    resolvedAudio,
    errorMessage,
    resolveScannedQr,
    resetResolution,
  } = useQrResolution();

  const handleQrCodeScanned = useCallback(
    function handleQrCodeScanned(qrCode: string): void {
      navigationStartedRef.current = false;
      // Luồng QR 03 — Gửi mã vừa quét cùng ngôn ngữ du khách chọn trong Settings.
      void resolveScannedQr(qrCode, languageCode);
    },
    [languageCode, resolveScannedQr],
  );

  const {
    hasPermission,
    requestPermission,
    handleBarcodeScanned,
    resetScan,
  } = useQrScan(handleQrCodeScanned);

  useEffect(function openResolvedPoiDetail() {
    if (
      status !== "success" ||
      resolvedAudio === null ||
      navigationStartedRef.current
    ) {
      return;
    }

    // Luồng QR 06 — Chỉ mở POI Detail khi đã tìm được bài thuyết minh.
    // Truyền cả hai mã ngôn ngữ để màn hình biết khi nào cần báo đã dùng bản dự phòng.
    navigationStartedRef.current = true;
    router.push({
      pathname: "/poi/[id]",
      params: {
        id: resolvedAudio.poiId,
        narrationLanguageCode: resolvedAudio.languageCode,
        qrCode: resolvedAudio.qrCode,
        requestedLanguageCode: resolvedAudio.requestedLanguageCode,
      },
    });

    // Màn hình QR phía sau phải sẵn sàng quét lại khi người dùng quay về.
    resetResolution();
    resetScan();
  }, [resetResolution, resetScan, resolvedAudio, router, status]);

  function handleScanAgain(): void {
    // Luồng QR 05 — Khi du khách bấm “Quét lại”, xóa lỗi rồi mở khóa camera.
    resetResolution();
    resetScan();
  }

  function renderScreenContent() {
    if (status === "idle") {
      return (
        <QrScanViewfinder
          hasPermission={hasPermission}
          requestPermission={requestPermission}
          handleBarcodeScanned={handleBarcodeScanned}
        />
      );
    } else if (status === "loading") {
      return (
        <View style={styles.feedbackArea}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <ThemedText style={styles.message}>
            Đang xác minh mã QR và tìm audio đã xuất bản...
          </ThemedText>
        </View>
      );
    } else if (status === "error") {
      return (
        <View style={styles.feedbackArea}>
          <View style={[styles.errorPanel, { backgroundColor: theme.colors.card }]}>
            <ThemedText style={[theme.typography.sectionTitle, styles.message]}>
              Không thể xác định audio
            </ThemedText>
            <ThemedText color="textSecondary" style={styles.message}>
              {errorMessage}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={handleScanAgain}
              style={[styles.retryButton, { backgroundColor: theme.colors.primary }]}
            >
              <ThemedText style={[styles.retryButtonText, { color: theme.colors.white }]}>
                Quét lại
              </ThemedText>
            </Pressable>
          </View>
        </View>
      );
    } else if (status === "success") {
      return (
        <View style={styles.feedbackArea}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <ThemedText style={styles.message}>
            Đang mở chi tiết địa điểm...
          </ThemedText>
        </View>
      );
    } else {
      return (
        <View style={styles.feedbackArea}>
          <ThemedText>Trạng thái quét QR không hợp lệ.</ThemedText>
        </View>
      );
    }
  }

  function renderInstructions() {
    if (status === "idle") {
      return <QrScanInstructions />;
    } else {
      return null;
    }
  }

  return (
    <ThemedView style={styles.container}>
      {renderScreenContent()}
      {renderInstructions()}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  feedbackArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  errorPanel: {
    borderRadius: 18,
    padding: 20,
    width: "100%",
    gap: 12,
  },
  message: {
    textAlign: "center",
    lineHeight: 23,
  },
  retryButton: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 8,
    alignItems: "center",
  },
  retryButtonText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
