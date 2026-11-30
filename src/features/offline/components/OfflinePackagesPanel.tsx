/** Hiển thị danh sách Package và điều khiển thao tác; nghiệp vụ nằm trong hook/service. */
import { useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { useOfflinePackages, type DownloadProgress } from "../hooks/useOfflinePackages";
import type { InstalledPackage, PublishedPackage } from "../types/packages";
import { PackageFilterControls } from "./PackageFilters";
import { EMPTY_FILTERS, buildPackageView } from "../services/package-filters";

function sizeLabel(bytes: number): string {
  if (bytes < 1048576) {
    return (bytes / 1024).toFixed(0) + " KiB";
  }
  return (bytes / 1048576).toFixed(1) + " MiB";
}

interface ActionProps {
  label: string;
  onPress(): void;
  disabled?: boolean;
  primary?: boolean;
}
function PackageAction({ label, onPress, disabled = false, primary = false }: ActionProps) {
  const theme = useTheme();
  let backgroundColor = theme.colors.surface;
  let textColor = theme.colors.textPrimary;
  let opacity = 1;
  if (primary) {
    backgroundColor = theme.colors.primary;
    textColor = theme.colors.white;
  }
  if (disabled) {
    opacity = 0.5;
  }
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[styles.action, { backgroundColor, opacity }]}>
      <ThemedText style={{ color: textColor }}>{label}</ThemedText>
    </Pressable>
  );
}

/** Tiến độ tính theo số tài nguyên đã xác minh, không giả lập phần trăm byte. */
function PackageProgress({ operation, record }: { operation: DownloadProgress | null; record: PublishedPackage }) {
  const theme = useTheme();
  if (operation === null || operation.id !== record.id) {
    return null;
  }
  if (operation.done === 0 || operation.total <= 0) {
    return <ThemedText color="textSecondary">Đang tải và kiểm tra manifest...</ThemedText>;
  }
  const percent = Math.round(operation.done / operation.total * 100);
  return (
    <View style={styles.progressBox}>
      <View style={[styles.track, { backgroundColor: theme.colors.cardHover }]}>
        <View style={[styles.fill, { backgroundColor: theme.colors.primary, width: `${percent}%` }]} />
      </View>
      <ThemedText color="textSecondary">{operation.done}/{operation.total} tài nguyên đã kiểm tra</ThemedText>
    </View>
  );
}

export function OfflinePackagesPanel({ onStorageChanged }: { onStorageChanged?: () => void }) {
  const theme = useTheme();
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const state = useOfflinePackages(onStorageChanged);
  const view = useMemo(function prepareView() {
    return buildPackageView(state.installed, state.catalog, filters);
  }, [state.installed, state.catalog, filters]);
  const disabled = state.busy || state.loading;

  function confirmRemove(pkg: InstalledPackage): void {
    Alert.alert("Xóa gói đã tải?", pkg.record.package_name + " sẽ không còn khả dụng ngoại tuyến.", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: function confirm() { void state.remove(pkg); } },
    ]);
  }

  // Dùng kết quả đã lọc và chỉ mục từ service; không lồng find/filter trong JSX.
  const installedCards: ReactNode[] = [];
  for (const row of view.installedRows) {
    const pkg = row.installed;
    const update = row.update;
    let updateAction: ReactNode = null;
    if (update !== null) {
      updateAction = (
        <PackageAction label={"Cập nhật v" + update.package_version} disabled={disabled} primary
          onPress={function startUpdate() { void state.download(update); }} />
      );
    }
    installedCards.push(
      <View key={pkg.directoryUri} style={[styles.card, { backgroundColor: theme.colors.card }]}>
        <ThemedText style={theme.typography.bodyStrong}>{pkg.record.package_name}</ThemedText>
        <ThemedText color="textSecondary">v{pkg.record.package_version} · {pkg.manifest.items.length} POI · {sizeLabel(pkg.installedBytes)}</ThemedText>
        <ThemedText color="textSecondary">Sẵn sàng ngoại tuyến</ThemedText>
        <View style={styles.actions}>
          {updateAction}
          <PackageAction label="Xóa gói" disabled={disabled} onPress={function deletePackage() { confirmRemove(pkg); }} />
        </View>
        <PackageProgress operation={state.operation} record={pkg.record} />
      </View>,
    );
  }

  const availableCards: ReactNode[] = [];
  for (const record of view.availableRows) {
    let label = "Tải xuống";
    if (state.operation?.id === record.id) {
      label = "Đang tải...";
    }
    let versionLabel = "v" + record.package_version;
    if (record.total_size !== null) {
      versionLabel += " · " + sizeLabel(record.total_size);
    }
    availableCards.push(
      <View key={record.id} style={[styles.card, { backgroundColor: theme.colors.card }]}>
        <ThemedText style={theme.typography.bodyStrong}>{record.package_name}</ThemedText>
        <ThemedText color="textSecondary">{versionLabel}</ThemedText>
        <PackageProgress operation={state.operation} record={record} />
        <PackageAction label={label} disabled={disabled} primary onPress={function start() { void state.download(record); }} />
      </View>,
    );
  }

  let installedTitle = "Đã tải";
  if (state.localReady) {
    installedTitle += " (" + view.installedRows.length + ")";
  }
  let installedNotice = "";
  if (state.localReady && state.installed.length === 0) {
    installedNotice = "Chưa tải gói nào.";
  } else if (state.localReady && view.installedRows.length === 0) {
    installedNotice = "Không có gói đã tải phù hợp bộ lọc.";
  }
  let availableNotice = "";
  if (!state.loading && state.catalog !== null) {
    if (view.availableCount === 0) {
      availableNotice = "Không có gói mới để tải.";
    } else if (view.availableRows.length === 0) {
      availableNotice = "Không có gói phù hợp bộ lọc.";
    }
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <ThemedText style={theme.typography.heading}>Gói thuyết minh</ThemedText>
        <PackageAction label="Làm mới" disabled={disabled} onPress={function reload() { void state.refresh(); }} />
      </View>
      <ThemedText color="textSecondary">Tải theo khu vực và ngôn ngữ để nghe khi không có mạng.</ThemedText>
      <PackageFilterControls records={view.records} value={filters} onChange={setFilters} />
      <View style={styles.header}>
        <ThemedText style={theme.typography.sectionTitle}>{installedTitle}</ThemedText>
        {state.localReady && <ThemedText color="textSecondary">{sizeLabel(view.totalBytes)}</ThemedText>}
      </View>
      {!!state.storageError && <ThemedText color="textSecondary">{state.storageError}</ThemedText>}
      {!!installedNotice && <ThemedText color="textSecondary">{installedNotice}</ThemedText>}
      {installedCards}
      <ThemedText style={theme.typography.sectionTitle}>Có thể tải</ThemedText>
      {state.loading && <ActivityIndicator color={theme.colors.primary} />}
      {!!state.catalogError && <ThemedText color="textSecondary">{state.catalogError}</ThemedText>}
      {!!availableNotice && <ThemedText color="textSecondary">{availableNotice}</ThemedText>}
      {availableCards}
      {!!state.message && <ThemedText accessibilityLiveRegion="polite" color="textSecondary">{state.message}</ThemedText>}
    </View>
  );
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
