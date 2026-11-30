import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { getPublishedPackages, installPackage, listInstalledPackages, removeInstalledPackage } from "../services/offline-packages";
import type { InstalledPackage, PublishedPackage } from "../types/packages";
import { PackageFilterControls } from "./PackageFilters";
import { EMPTY_FILTERS, matchesPackage } from "../services/package-filters";

function sizeLabel(bytes: number): string {
  if (bytes < 1048576) return (bytes / 1024).toFixed(0) + " KiB";
  return (bytes / 1048576).toFixed(1) + " MiB";
}
function samePackage(pkg: InstalledPackage, origin: string, record: PublishedPackage): boolean {
  return pkg.origin === origin && pkg.record.id === record.id;
}
function needsUpdate(pkg: InstalledPackage, record: PublishedPackage): boolean {
  return record.package_version > pkg.record.package_version ||
    (record.package_version === pkg.record.package_version && record.package_checksum_sha256 !== pkg.record.package_checksum_sha256);
}

export function OfflinePackagesPanel({ onStorageChanged }: { onStorageChanged?: () => void }) {
  const theme = useTheme();
  const [filters,setFilters] = useState({...EMPTY_FILTERS});
  const [installed, setInstalled] = useState<InstalledPackage[]>([]);
  const [catalog, setCatalog] = useState<{ origin: string; packages: PublishedPackage[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [localReady, setLocalReady] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [message, setMessage] = useState("");
  const [operation, setOperation] = useState<{ id: string; done: number; total: number } | null>(null);

  const refresh = useCallback(async function refresh() {
    if (busyRef.current) return;
    setLoading(true); setCatalogError(""); setCatalog(null);
    try {
      setInstalled(await listInstalledPackages());
      setLocalReady(true);
    } catch (cause) {
      console.warn("Offline storage:", cause);
      setLocalReady(false);
      setCatalogError("Không đọc được dữ liệu đã lưu trên thiết bị.");
    }
    try { setCatalog(await getPublishedPackages()); }
    catch (cause) {
      console.warn("Offline catalog:", cause);
      setCatalogError("Không tải được danh sách gói. Kiểm tra mạng hoặc địa chỉ API trong Cài đặt.");
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(function focused() { void refresh(); }, [refresh]));

  async function reloadInstalled() {
    try { setInstalled(await listInstalledPackages()); setLocalReady(true); onStorageChanged?.(); }
    catch (cause) { console.warn("Offline storage:", cause); setLocalReady(false); }
  }
  async function download(record: PublishedPackage) {
    if (busyRef.current || catalog === null) return;
    busyRef.current = true; setBusy(true); setMessage("");
    setOperation({ id: record.id, done: 0, total: 0 });
    try {
      await installPackage(catalog.origin, record, function report(done, total) { setOperation({ id: record.id, done, total }); });
      setMessage("Đã tải " + record.package_name + ".");
    } catch (cause) {
      console.warn("Offline download:", cause);
      setMessage(cause instanceof Error ? cause.message : "Không tải được gói. Vui lòng thử lại.");
    } finally {
      await reloadInstalled();
      busyRef.current = false; setBusy(false); setOperation(null);
    }
  }
  async function remove(pkg: InstalledPackage) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setMessage("");
    try { await removeInstalledPackage(pkg); setMessage("Đã xóa " + pkg.record.package_name + "."); }
    catch (cause) { console.warn("Offline delete:", cause); setMessage("Không xóa được gói. Vui lòng thử lại."); }
    finally { await reloadInstalled(); busyRef.current = false; setBusy(false); }
  }
  function confirmRemove(pkg: InstalledPackage) {
    Alert.alert("Xóa gói đã tải?", pkg.record.package_name + " sẽ không còn khả dụng ngoại tuyến.", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: function confirm() { void remove(pkg); } },
    ]);
  }
  function action(label: string, onPress: () => void, disabled = false, primary = false) {
    return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[styles.action, { backgroundColor: primary ? theme.colors.primary : theme.colors.surface, opacity: disabled ? 0.5 : 1 }]}>
      <ThemedText color={primary ? "white" : "textPrimary"}>{label}</ThemedText>
    </Pressable>;
  }
  function progressFor(record: PublishedPackage) {
    if (operation === null || operation.id !== record.id) return null;
    if (operation.done === 0) return <ThemedText color="textSecondary">Đang tải và kiểm tra manifest...</ThemedText>;
    const percent = Math.round(operation.done / operation.total * 100);
    return <View style={styles.progressBox}>
      <View style={[styles.track, { backgroundColor: theme.colors.cardHover }]}>
        <View style={[styles.fill, { backgroundColor: theme.colors.primary, width: percent + "%" as `${number}%` }]} />
      </View>
      <ThemedText color="textSecondary">{operation.done}/{operation.total} tài nguyên đã kiểm tra</ThemedText>
    </View>;
  }
  const available = (catalog?.packages ?? []).filter(function notInstalled(record) {
    return !installed.some(function match(pkg) { return catalog !== null && samePackage(pkg, catalog.origin, record); });
  });
  const records = [...installed.map(p=>p.record), ...(catalog?.packages ?? [])];
  const filteredInstalled = installed.filter(pkg => {
    const remote = catalog?.packages.find(record=>catalog !== null && samePackage(pkg,catalog.origin,record));
    const metadata = remote ? {...pkg.record, region_name:remote.region_name ?? pkg.record.region_name, language_name:remote.language_name ?? pkg.record.language_name, included_categories:remote.included_categories ?? pkg.record.included_categories} : pkg.record;
    return matchesPackage(metadata, remote && needsUpdate(pkg,remote) ? "update" : "installed", filters);
  });
  const filteredAvailable = available.filter(record=>matchesPackage(record,"available",filters));
  const totalBytes = installed.reduce(function sum(total, pkg) { return total + pkg.installedBytes; }, 0);
  return <View style={styles.panel}>
    <View style={styles.header}>
      <ThemedText style={theme.typography.heading}>Gói thuyết minh</ThemedText>
      {action("Làm mới", function reload() { void refresh(); }, busy || loading)}
    </View>
    <ThemedText color="textSecondary">Tải theo khu vực và ngôn ngữ để nghe khi không có mạng.</ThemedText>
    <PackageFilterControls records={records} value={filters} onChange={setFilters} />
    <View style={styles.header}>
      <ThemedText style={theme.typography.sectionTitle}>Đã tải{localReady && " (" + filteredInstalled.length + ")"}</ThemedText>
      {localReady && <ThemedText color="textSecondary">{sizeLabel(totalBytes)}</ThemedText>}
    </View>
    {localReady && installed.length === 0 && <ThemedText color="textSecondary">Chưa tải gói nào.</ThemedText>}
    {localReady && installed.length > 0 && filteredInstalled.length === 0 && <ThemedText color="textSecondary">Không có gói đã tải phù hợp bộ lọc.</ThemedText>}
    {filteredInstalled.map(function renderInstalled(pkg) {
      const update = catalog?.packages.find(function match(record) { return catalog !== null && samePackage(pkg, catalog.origin, record) && needsUpdate(pkg, record); });
      return <View key={pkg.directoryUri} style={[styles.card, { backgroundColor: theme.colors.card }]}>
        <ThemedText style={theme.typography.bodyStrong}>{pkg.record.package_name}</ThemedText>
        <ThemedText color="textSecondary">v{pkg.record.package_version} · {pkg.manifest.items.length} POI · {sizeLabel(pkg.installedBytes)}</ThemedText>
        <ThemedText color="textSecondary">Sẵn sàng ngoại tuyến</ThemedText>
        <View style={styles.actions}>
          {update && action("Cập nhật v" + update.package_version, function start() { void download(update); }, busy, true)}
          {action("Xóa gói", function deletePackage() { confirmRemove(pkg); }, busy)}
        </View>
        {progressFor(pkg.record)}
      </View>;
    })}
    <ThemedText style={theme.typography.sectionTitle}>Có thể tải</ThemedText>
    {loading && <ActivityIndicator color={theme.colors.primary} />}
    {!!catalogError && <ThemedText color="textSecondary">{catalogError}</ThemedText>}
    {!loading && catalog !== null && available.length === 0 && <ThemedText color="textSecondary">Không có gói mới để tải.</ThemedText>}
    {!loading && available.length > 0 && filteredAvailable.length === 0 && <ThemedText color="textSecondary">Không có gói phù hợp bộ lọc.</ThemedText>}
    {filteredAvailable.map(function renderPackage(record) {
      return <View key={record.id} style={[styles.card, { backgroundColor: theme.colors.card }]}>
        <ThemedText style={theme.typography.bodyStrong}>{record.package_name}</ThemedText>
        <ThemedText color="textSecondary">v{record.package_version}{record.total_size !== null && " · " + sizeLabel(record.total_size)}</ThemedText>
        {progressFor(record)}
        {action(operation?.id === record.id ? "Đang tải..." : "Tải xuống", function start() { void download(record); }, busy, true)}
      </View>;
    })}
    {!!message && <ThemedText accessibilityLiveRegion="polite" color="textSecondary">{message}</ThemedText>}
  </View>;
}
const styles = StyleSheet.create({
  panel: { marginTop: 24, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  card: { padding: 16, borderRadius: 12, gap: 8 },
  action: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  progressBox: { gap: 6 },
  track: { height: 5, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%" },
});
