/** Quản lý các lựa chọn và trạng thái picker của màn hình Settings. */
import { useState } from "react";
import { Appearance, useColorScheme } from "react-native";

import { DEFAULT_SETTINGS_PREFERENCES } from "../constants/preferences";
import { useLanguagePreference } from "../context/LanguagePreferenceContext";
import type {
  LanguageOption,
} from "../types/settings.types";

export function useSettingsPreferences() {
  const colorScheme = useColorScheme();
  const {
    selectedLanguageId,
    languageCode,
    languages,
    isLoadingLanguages,
    languageError,
    setSelectedLanguageId,
    refreshLanguages,
  } = useLanguagePreference();
  const [isAutoplayEnabled, setIsAutoplayEnabled] = useState<boolean>(
    DEFAULT_SETTINGS_PREFERENCES.autoplayEnabled,
  );
  const [isLanguagePickerVisible, setIsLanguagePickerVisible] = useState(false);

  function openLanguagePicker() {
    setIsLanguagePickerVisible(true);
    void refreshLanguages();
  }

  function closeLanguagePicker() {
    setIsLanguagePickerVisible(false);
  }

  function selectLanguage(language: LanguageOption) {
    setSelectedLanguageId(language.id);
    closeLanguagePicker();
  }

  function setDarkModeEnabled(enabled: boolean) {
    // Appearance là nguồn theme toàn ứng dụng; hook chỉ chuyển đổi boolean của Switch.
    Appearance.setColorScheme(enabled ? "dark" : "light");
  }

  return {
    appearance: {
      isDarkModeEnabled: colorScheme === "dark",
      setDarkModeEnabled,
    },
    autoplay: {
      isEnabled: isAutoplayEnabled,
      setEnabled: setIsAutoplayEnabled,
    },
    language: {
      closePicker: closeLanguagePicker,
      isPickerVisible: isLanguagePickerVisible,
      openPicker: openLanguagePicker,
      select: selectLanguage,
      selected: languages.find(function find(language) {
        return language.id === selectedLanguageId;
      }) ?? { id: "", code: languageCode, label: languageCode.toUpperCase() },
      selectedId: selectedLanguageId,
      options: languages,
      isLoading: isLoadingLanguages,
      error: languageError,
    },
  };
}
