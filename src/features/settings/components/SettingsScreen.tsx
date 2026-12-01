/** Màn hình ghép hook preferences với các nhóm UI cài đặt ứng dụng. */
import {
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/hooks/use-theme";

import {
    SETTINGS_PICKER_COPY,
} from "../constants/preferences";
import { useSettingsPreferences } from "../hooks/useSettingsPreferences";
import { DemoApiSettings } from "./DemoApiSettings";
import { SettingsOptionPickerModal } from "./SettingsOptionPickerModal";
import { SettingsRow } from "./SettingsRow";
import { SettingsSection } from "./SettingsSection";

export default function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { appearance, autoplay, language } =
    useSettingsPreferences();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      {/* ScrollView giúp giao diện vẫn sử dụng được trên màn hình có chiều cao nhỏ. */}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            // Kết hợp safe area để nội dung không bị che bởi status bar và cạnh dưới.
            paddingHorizontal: theme.spacing.md + theme.spacing.xs,
            paddingTop: insets.top + theme.spacing.lg,
            paddingBottom: insets.bottom + theme.spacing.lg + theme.spacing.xs,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.header, { marginBottom: theme.spacing.md }]}>
          <Text
            style={[
              theme.typography.heading,
              { color: theme.colors.textPrimary },
            ]}
          >
            App Settings
          </Text>

          <Text
            style={[
              theme.typography.supporting,
              { marginTop: theme.spacing.xs },
              { color: theme.colors.textSecondary },
            ]}
          >
            Configure your sound narration triggers
          </Text>
        </View>

        {/* Nhóm các tùy chọn mà người dùng có thể thay đổi. */}
        <SettingsSection title="Preferences">
          <SettingsRow
            icon={{ ios: "globe", android: "language", web: "language" }}
            label="Default Language"
            onPress={language.openPicker}
            showChevron
            value={language.isLoading ? "Loading..." : language.selected.label}
          />

          {/* Truyền Switch qua control để SettingsRow có thể tái sử dụng với nhiều loại input. */}
          <SettingsRow
            control={
              <Switch
                accessibilityLabel="Narration Autoplay"
                ios_backgroundColor={theme.colors.border}
                onValueChange={autoplay.setEnabled}
                thumbColor={theme.colors.white}
                trackColor={{
                  false: theme.colors.border,
                  true: theme.colors.primary,
                }}
                value={autoplay.isEnabled}
              />
            }
            icon={{
              ios: "bell.and.waves.left.and.right.fill",
              android: "notifications_active",
              web: "notifications_active",
            }}
            label="Narration Autoplay"
          />
        </SettingsSection>

        {/* Theme được áp dụng cho toàn ứng dụng thông qua Appearance API. */}
        <SettingsSection title="Appearance">
          <SettingsRow
            control={
              <Switch
                accessibilityLabel="Dark Mode"
                ios_backgroundColor={theme.colors.border}
                onValueChange={appearance.setDarkModeEnabled}
                thumbColor={theme.colors.white}
                trackColor={{
                  false: theme.colors.border,
                  true: theme.colors.primary,
                }}
                value={appearance.isDarkModeEnabled}
              />
            }
            icon={{
              ios: "moon.fill",
              android: "dark_mode",
              web: "dark_mode",
            }}
            label="Dark Mode"
          />
        </SettingsSection>

        {/* Cho phép điện thoại dùng IP LAN của laptop khi demo. */}
        <SettingsSection title="API Settings for Demo">
          <DemoApiSettings />
        </SettingsSection>
      </ScrollView>

      <SettingsOptionPickerModal
        accessibilityLabel={SETTINGS_PICKER_COPY.language.accessibilityLabel}
        description={SETTINGS_PICKER_COPY.language.description}
        emptyMessage={language.error ?? "No supported languages are available."}
        onClose={language.closePicker}
        onSelect={language.select}
        options={language.options}
        selectedOptionId={language.selectedId}
        title={SETTINGS_PICKER_COPY.language.title}
        visible={language.isPickerVisible}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {},
});
