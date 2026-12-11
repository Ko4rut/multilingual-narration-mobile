/**
 * Root layout chỉ mở điều hướng khi tài nguyên UI và bản đồ offline đã sẵn sàng.
 *
 * Hai quy trình khởi tạo độc lập:
 * - useStartup: font và hình ảnh giao diện;
 * - useOfflineResources: PMTiles và Noto Sans glyphs được đóng gói trong APK.
 */
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { Button, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { ThemedText } from "@/components/themed-text";
import { useAutomaticNarrationTrigger } from "@/features/explore/hooks/useAutomaticNarrationTrigger";
import { useTheme } from "@/hooks/use-theme";
import { BundledMapUriContext } from "@/features/offline/context/BundledMapContext";
import { LanguagePreferenceProvider, useLanguagePreference } from "@/features/settings/context/LanguagePreferenceContext";
import { AutoplayPreferenceProvider, useAutoplayPreference } from "@/features/settings/context/AutoplayPreferenceContext";
import { useOfflineResources } from "@/features/offline/hooks/useOfflineResources";
import AppSplash from "@/features/startup/components/AppSplash";
import { useStartup } from "@/features/startup/hooks/useStartup";

void SplashScreen.preventAutoHideAsync().catch(console.warn);

function ReadyNavigation({
  resources,
  backgroundColor,
}: {
  resources: NonNullable<ReturnType<typeof useOfflineResources>["resources"]>;
  backgroundColor: string;
}) {
  const theme = useTheme();
  const { isReady } = useLanguagePreference();
  const autoplay = useAutoplayPreference();
  const preferencesReady = isReady && autoplay.isReady;
  const automaticNarrationError = useAutomaticNarrationTrigger(
    preferencesReady && autoplay.isEnabled,
  );

  // Do not mount QR Scanner or Settings until the saved language has been restored.
  if (!preferencesReady) {
    return <AppSplash />;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <BundledMapUriContext.Provider value={resources}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor },
          }}
        />
        {automaticNarrationError !== null && (
          <View
            accessibilityRole="alert"
            pointerEvents="none"
            style={[
              styles.automaticNarrationAlert,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.warning,
                borderRadius: theme.radius.md,
                padding: theme.spacing.md,
              },
            ]}
          >
            <ThemedText style={theme.typography.supporting}>
              {automaticNarrationError}
            </ThemedText>
          </View>
        )}
      </BundledMapUriContext.Provider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const startup = useStartup();
  const offline = useOfflineResources();
  const theme = useTheme();

  useEffect(function hideNativeSplashWhenReady() {
    if (startup.ready || startup.error) {
      SplashScreen.hide();
    }
  }, [startup.ready, startup.error]);

  useEffect(function synchronizeSystemBackground() {
    async function applyBackgroundColor(): Promise<void> {
      try {
        await SystemUI.setBackgroundColorAsync(theme.colors.background);
      } catch (cause) {
        console.warn("Không thể cập nhật màu nền ứng dụng.", cause);
      }
    }

    void applyBackgroundColor();
  }, [theme.colors.background]);

  function retryInitialization(): void {
    if (startup.error) {
      startup.retry();
      return;
    }

    offline.retry();
  }

  function getInitializationError(): string | null {
    if (startup.error) {
      return startup.error.message;
    }

    return offline.errorMessage;
  }

  const errorMessage = getInitializationError();

  if (errorMessage !== null) {
    return (
      <View
        style={[
          styles.errorScreen,
          {
            padding: theme.spacing.lg,
            backgroundColor: theme.colors.background,
          },
        ]}
      >
        <ThemedText accessibilityRole="alert">
          Không thể chuẩn bị ứng dụng: {errorMessage}
        </ThemedText>
        <Button title="Thử lại" onPress={retryInitialization} color={theme.colors.primary} />
      </View>
    );
  }

  if (!startup.ready || offline.phase !== "ready" || offline.resources === null) {
    return <AppSplash />;
  }

  return (
    <LanguagePreferenceProvider>
      <AutoplayPreferenceProvider>
        <ReadyNavigation
          resources={offline.resources}
          backgroundColor={theme.colors.background}
        />
      </AutoplayPreferenceProvider>
    </LanguagePreferenceProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  automaticNarrationAlert: {
    position: "absolute",
    right: 16,
    bottom: 96,
    left: 16,
    borderWidth: 1,
    zIndex: 10,
  },
  errorScreen: {
    flex: 1,
    justifyContent: "center",
    gap: 16,
  },
});
