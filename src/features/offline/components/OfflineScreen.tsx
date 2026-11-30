/** Offline packages first; bundled map diagnostics remain available on demand. */
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/hooks/use-theme";
import { REQUIRED_OFFLINE_MAP } from "../constants/requiredMap";
import { getBundledGlyphsStatus, type BundledGlyphsStatus } from "../services/bundledGlyphs";
import { getBundledMapStatus, type BundledMapStatus } from "../services/bundledMap";
import { useDeviceStorage } from "../hooks/useDeviceStorage";
import { DeviceStorageCard } from "./DeviceStorageCard";
import { OfflinePackagesPanel } from "./OfflinePackagesPanel";

interface InstalledMapState {
  map: BundledMapStatus;
  glyphs: BundledGlyphsStatus;
}

export default function OfflineScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const deviceStorage = useDeviceStorage();
  const [installed, setInstalled] = useState<InstalledMapState | null>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(function inspectFiles() {
    setInstalled({ map: getBundledMapStatus(), glyphs: getBundledGlyphsStatus() });
  }, []);

  let status = "Đang kiểm tra bản đồ...";
  if (installed !== null) {
    status = "Thiếu hoặc hỏng dữ liệu bản đồ";
    if (installed.map.available && installed.glyphs.complete) status = "Sẵn sàng sử dụng offline";
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{
        paddingTop: insets.top + theme.spacing.lg,
        paddingBottom: insets.bottom + theme.spacing.xl,
        paddingHorizontal: theme.spacing.lg,
      }}>
        <ThemedText style={theme.typography.title}>Ngoại tuyến</ThemedText>
        <ThemedText color="textSecondary" style={styles.description}>
          Quản lý gói thuyết minh và dữ liệu đã lưu trên thiết bị.
        </ThemedText>
        <DeviceStorageCard storage={deviceStorage.storage} isLoading={deviceStorage.isLoading} />
        <OfflinePackagesPanel onStorageChanged={deviceStorage.refresh} />
        <View style={[styles.mapCard, { backgroundColor: theme.colors.card, borderRadius: theme.radius.lg }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={function toggle() { setExpanded(!expanded); }}>
            <View style={styles.mapHeader}>
              <ThemedText style={theme.typography.sectionTitle}>Bản đồ nền TP.HCM</ThemedText>
              <ThemedText color="textSecondary">{expanded && "Thu gọn"}{!expanded && "Chi tiết"}</ThemedText>
            </View>
            <ThemedText color="textSecondary">{status}</ThemedText>
          </Pressable>
          {expanded && (
            <View style={styles.details}>
              <ThemedText color="textSecondary">{REQUIRED_OFFLINE_MAP.name}</ThemedText>
              <ThemedText color="textSecondary">Zoom: {REQUIRED_OFFLINE_MAP.minZoom}–{REQUIRED_OFFLINE_MAP.maxZoom}</ThemedText>
              {installed !== null && <>
                <ThemedText color="textSecondary">PMTiles: {(installed.map.installedBytes / 1048576).toFixed(2)} MiB</ThemedText>
                <ThemedText color="textSecondary">Font: {installed.glyphs.installedCount}/{installed.glyphs.totalCount}</ThemedText>
                <ThemedText color="textSecondary">Phiên bản: {installed.map.version}</ThemedText>
              </>}
              <ThemedText color="textSecondary">© OpenStreetMap contributors · Protomaps.</ThemedText>
            </View>
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1 },
  description: { marginTop: 8 },
  mapCard: { marginTop: 24, padding: 16 },
  mapHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 },
  details: { marginTop: 12, gap: 6 },
});
