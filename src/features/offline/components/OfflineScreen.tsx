/** Màn hình quản lý dữ liệu thuyết minh tải về để sử dụng ngoại tuyến. */
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/hooks/use-theme";
import { useDeviceStorage } from "../hooks/useDeviceStorage";
import { DeviceStorageCard } from "./DeviceStorageCard";
import { OfflinePackagesPanel } from "./OfflinePackagesPanel";

export default function OfflineScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const deviceStorage = useDeviceStorage();

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{
        paddingTop: insets.top + theme.spacing.lg,
        paddingBottom: insets.bottom + theme.spacing.xl,
        paddingHorizontal: theme.spacing.lg,
      }}>
        <ThemedText style={theme.typography.title}>Offline Package</ThemedText>
        <ThemedText color="textSecondary" style={styles.description}>
          Manage narration packages and data stored on this device.
        </ThemedText>
        <DeviceStorageCard storage={deviceStorage.storage} isLoading={deviceStorage.isLoading} />
        <OfflinePackagesPanel onStorageChanged={deviceStorage.refresh} />
      </ScrollView>
    </ThemedView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1 },
  description: { marginTop: 8 },
});
