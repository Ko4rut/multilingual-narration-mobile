import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { getPublishedPackages, installPackage, listInstalledPackages, removeInstalledPackage } from "../services/offline-packages";
import type { InstalledPackage, PublishedPackage } from "../types/packages";

export function OfflinePackagesPanel({ onStorageChanged }: { onStorageChanged?: () => void }) {
  const theme = useTheme();
  const [installed, setInstalled] = useState<InstalledPackage[]>([]);
  const [catalog, setCatalog] = useState<{ origin: string; packages: PublishedPackage[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState("");

  const refresh = useCallback(async function refresh() {
    setLoading(true);
    setMessage("");
    try {
      setInstalled(await listInstalledPackages());
      setCatalog(null);
      setCatalog(await getPublishedPackages());
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Không thể tải danh sách gói.");
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(function focused() { void refresh(); }, [refresh]));

  async function download(record: PublishedPackage) {
    if (busy || catalog === null) return;
    setBusy(true); setMessage(""); setProgress("Đang tải manifest...");
    try {
      await installPackage(catalog.origin, record, function report(done, total) { setProgress("Đã tải " + done + "/" + total + " tài nguyên"); });
      setMessage("Đã tải gói thành công.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Không tải được gói."); }
    finally {
      try { setInstalled(await listInstalledPackages()); onStorageChanged?.(); }
      finally { setBusy(false); setProgress(""); }
    }
  }
  async function remove(pkg: InstalledPackage) {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await removeInstalledPackage(pkg); setMessage("Đã xóa gói."); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Không xóa được gói."); }
    finally {
      try { setInstalled(await listInstalledPackages()); onStorageChanged?.(); }
      finally { setBusy(false); }
    }
  }
  function action(label: string, onPress: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[styles.action, { backgroundColor: theme.colors.surface, opacity: disabled ? 0.5 : 1 }]}>
      <ThemedText color="textPrimary">{label}</ThemedText>
    </Pressable>;
  }

  return <View style={styles.panel}>
    <ThemedText style={theme.typography.heading}>Gói thuyết minh ngoại tuyến</ThemedText>
    <ThemedText color="textSecondary">Tải toàn bộ địa điểm, bài thuyết minh và audio theo khu vực và ngôn ngữ.</ThemedText>
    {action("Làm mới danh sách", function reload() { void refresh(); }, busy || loading)}
    {loading && <ActivityIndicator color={theme.colors.primary} />}
    {!!message && <ThemedText color="textSecondary">{message}</ThemedText>}
    {!!progress && <ThemedText accessibilityLiveRegion="polite">{progress}</ThemedText>}
    <ThemedText style={theme.typography.heading}>Đã tải ({installed.length})</ThemedText>
    {installed.map(function renderInstalled(pkg) {
      return <View key={pkg.directoryUri} style={[styles.card, {backgroundColor: theme.colors.card}]}>
        <ThemedText>{pkg.record.package_name} · v{pkg.record.package_version}</ThemedText>
        <ThemedText color="textSecondary">{pkg.manifest.items.length} POI · {(pkg.installedBytes / 1048576).toFixed(1)} MiB</ThemedText>
        {action("Xóa gói", function deletePackage() { void remove(pkg); }, busy)}
      </View>;
    })}
    <ThemedText style={theme.typography.heading}>Gói có thể tải</ThemedText>
    {!loading && catalog !== null && catalog.packages.length === 0 && <ThemedText color="textSecondary">Chưa có gói được phát hành.</ThemedText>}
    {catalog?.packages.map(function renderPackage(record) {
      const local = installed.find(function match(p) { return p.origin === catalog.origin && p.record.id === record.id; });
      const ready = local !== undefined && local.record.package_version >= record.package_version &&
        (local.record.package_version > record.package_version || local.record.package_checksum_sha256 === record.package_checksum_sha256);
      let label = "Tải xuống";
      if (ready) label = "Đã tải";
      else if (local) label = "Cập nhật";
      return <View key={record.id} style={[styles.card, {backgroundColor: theme.colors.card}]}>
        <ThemedText>{record.package_name} · v{record.package_version}</ThemedText>
        <ThemedText color="textSecondary">{record.total_size === null ? "Chưa rõ dung lượng" : (record.total_size / 1048576).toFixed(1) + " MiB"}</ThemedText>
        {action(label, function start() { void download(record); }, busy || ready)}
      </View>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  panel: { marginTop: 24, gap: 12 },
  card: { padding: 16, borderRadius: 12, gap: 8 },
  action: { padding: 12, borderRadius: 8, alignItems: "center" },
});
