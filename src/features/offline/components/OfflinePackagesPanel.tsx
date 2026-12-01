/** Hiển thị danh sách Package và điều khiển thao tác; nghiệp vụ nằm trong hook/service. */
import { useMemo, useState, type ReactNode } from "react";
import { SymbolView } from "expo-symbols";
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
    return <ThemedText color="textSecondary">Downloading and verifying the manifest...</ThemedText>;
  }
  const percent = Math.round(operation.done / operation.total * 100);
  return (
    <View style={styles.progressBox}>
      <View style={[styles.track, { backgroundColor: theme.colors.cardHover }]}>
        <View style={[styles.fill, { backgroundColor: theme.colors.primary, width: `${percent}%` }]} />
      </View>
      <ThemedText color="textSecondary">{operation.done}/{operation.total} resources verified</ThemedText>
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
  const hasRequiredDownloadFilters = filters.region !== "" && filters.language !== "";
  const hasActiveFilters = filters.region !== "" || filters.language !== "" || filters.category !== "";
  const disabled = state.busy || state.loading;

  function confirmRemove(pkg: InstalledPackage): void {
    Alert.alert("Remove downloaded package?", pkg.record.package_name + " will no longer be available offline.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: function confirm() { void state.remove(pkg); } },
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
        <PackageAction label={"Update to v" + update.package_version} disabled={disabled} primary
          onPress={function startUpdate() { void state.download(update); }} />
      );
    }
    installedCards.push(
      <View key={pkg.directoryUri} style={[styles.card, { backgroundColor: theme.colors.card }]}>
        <ThemedText style={theme.typography.bodyStrong}>{pkg.record.package_name}</ThemedText>
        <ThemedText color="textSecondary">v{pkg.record.package_version} · {pkg.manifest.items.length} POI · {sizeLabel(pkg.installedBytes)}</ThemedText>
        <ThemedText color="textSecondary">Ready offline</ThemedText>
        <View style={styles.actions}>
          {updateAction}
          <PackageAction label="Remove package" disabled={disabled} onPress={function deletePackage() { confirmRemove(pkg); }} />
        </View>
        <PackageProgress operation={state.operation} record={pkg.record} />
      </View>,
    );
  }

  const availableCards: ReactNode[] = [];
  let availableRows: PublishedPackage[] = [];
  if (hasRequiredDownloadFilters) {
    availableRows = view.availableRows;
  }
  for (const record of availableRows) {
    const isDownloading = state.operation?.id === record.id;
    let downloadOpacity = 1;
    if (disabled && !isDownloading) {
      downloadOpacity = 0.5;
    }
    let downloadControl: ReactNode = (
      <SymbolView
        name={{ ios: "arrow.down", android: "download", web: "download" }}
        size={20}
        tintColor={theme.colors.white}
      />
    );
    if (isDownloading) {
      downloadControl = <ActivityIndicator color={theme.colors.white} size="small" />;
    }
    let packageDetails = `${record.poi_count} POI`;
    if (record.total_size !== null) {
      packageDetails += " · " + sizeLabel(record.total_size);
    } else {
      packageDetails += " · Size unavailable";
    }
    availableCards.push(
      <View key={record.id} style={[styles.availableCard, { backgroundColor: theme.colors.card }]}>
        <View style={styles.availableSummary}>
          <ThemedText numberOfLines={1} style={theme.typography.bodyStrong}>
            {record.package_name} · v{record.package_version}
          </ThemedText>
          <ThemedText color="textSecondary">{packageDetails}</ThemedText>
        </View>
        <Pressable
          accessibilityLabel={`Download ${record.package_name}`}
          accessibilityRole="button"
          disabled={disabled}
          onPress={function start() { void state.download(record); }}
          style={[
            styles.downloadButton,
            {
              backgroundColor: theme.colors.primary,
              opacity: downloadOpacity,
            },
          ]}
        >
          {downloadControl}
        </Pressable>
      </View>,
    );
  }

  let installedTitle = "Downloaded";
  if (state.localReady) {
    installedTitle += " (" + view.installedRows.length + ")";
  }
  let installedNotice = "";
  if (state.localReady && state.installed.length === 0) {
    installedNotice = "No packages have been downloaded yet.";
  } else if (state.localReady && view.installedRows.length === 0) {
    installedNotice = "No downloaded packages match the filters.";
  }
  let availableNotice = "";
  if (hasRequiredDownloadFilters && !state.loading && state.catalog !== null) {
    if (view.availableCount === 0) {
      availableNotice = "No new packages are available to download.";
    } else if (view.availableRows.length === 0) {
      availableNotice = "No packages match the filters.";
    }
  }
  let resetOpacity = 0.5;
  if (hasActiveFilters) {
    resetOpacity = 1;
  }

  return (
    <View style={styles.panel}>
      <View style={styles.filterRow}>
        <View style={styles.filters}>
          <PackageFilterControls records={view.records} value={filters} onChange={setFilters} />
        </View>
        <Pressable
          accessibilityLabel="Reset package filters"
          accessibilityRole="button"
          disabled={!hasActiveFilters}
          onPress={function resetFilters() { setFilters({ ...EMPTY_FILTERS }); }}
          style={[
            styles.resetButton,
            {
              backgroundColor: theme.colors.card,
              opacity: resetOpacity,
            },
          ]}
        >
          <SymbolView
            name={{ ios: "arrow.clockwise", android: "refresh", web: "refresh" }}
            size={20}
            tintColor={theme.colors.textPrimary}
          />
        </Pressable>
      </View>
      <View style={styles.header}>
        <ThemedText style={theme.typography.sectionTitle}>{installedTitle}</ThemedText>
        {state.localReady && <ThemedText color="textSecondary">{sizeLabel(view.totalBytes)}</ThemedText>}
      </View>
      {!!state.storageError && <ThemedText color="textSecondary">{state.storageError}</ThemedText>}
      {!!installedNotice && <ThemedText color="textSecondary">{installedNotice}</ThemedText>}
      {installedCards}
      {!hasRequiredDownloadFilters && (
        <ThemedText color="textSecondary">
          Select a region and language to view available packages.
        </ThemedText>
      )}
      {hasRequiredDownloadFilters && (
        <>
          <ThemedText style={theme.typography.sectionTitle}>Available to Download</ThemedText>
          {state.loading && <ActivityIndicator color={theme.colors.primary} />}
          {!!state.catalogError && <ThemedText color="textSecondary">{state.catalogError}</ThemedText>}
          {!!availableNotice && <ThemedText color="textSecondary">{availableNotice}</ThemedText>}
          {availableCards}
        </>
      )}
      {!!state.message && <ThemedText accessibilityLiveRegion="polite" color="textSecondary">{state.message}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: 16, gap: 12 },
  filterRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  filters: { flex: 1 },
  resetButton: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  card: { padding: 16, borderRadius: 12, gap: 8 },
  availableCard: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  availableSummary: { flex: 1, minWidth: 0, gap: 2 },
  downloadButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  action: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  progressBox: { gap: 6 },
  track: { height: 5, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%" },
});
