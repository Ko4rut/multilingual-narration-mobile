/** Preference dùng chung quyết định narration có được tự động kích hoạt hay không. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { DEFAULT_SETTINGS_PREFERENCES } from "../constants/preferences";

const STORAGE_KEY = "mnr.narration.autoplayEnabled";

type AutoplayPreference = {
  isEnabled: boolean;
  isReady: boolean;
  setEnabled(enabled: boolean): void;
};

const AutoplayPreferenceContext = createContext<AutoplayPreference | null>(null);

/** Khôi phục autoplay đã lưu và cung cấp cho Settings lẫn trigger engine. */
export function AutoplayPreferenceProvider({ children }: { children: ReactNode }) {
  const [isEnabled, setIsEnabled] = useState<boolean>(
    DEFAULT_SETTINGS_PREFERENCES.autoplayEnabled,
  );
  const [isReady, setIsReady] = useState(false);

  useEffect(function restoreAutoplayPreference() {
    let active = true;

    async function restore(): Promise<void> {
      try {
        const savedValue = await AsyncStorage.getItem(STORAGE_KEY);
        if (active && savedValue !== null) {
          setIsEnabled(savedValue === "true");
        }
      } catch (cause) {
        console.warn("Unable to restore narration autoplay preference.", cause);
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    }

    void restore();
    return function stopRestoringPreference() {
      active = false;
    };
  }, []);

  const setEnabled = useCallback(function updateAutoplayPreference(enabled: boolean) {
    setIsEnabled(enabled);
    void AsyncStorage.setItem(STORAGE_KEY, String(enabled)).catch(
      function reportPreferenceSaveFailure(cause: unknown) {
        console.warn("Unable to save narration autoplay preference.", cause);
      },
    );
  }, []);

  return (
    <AutoplayPreferenceContext.Provider value={{ isEnabled, isReady, setEnabled }}>
      {children}
    </AutoplayPreferenceContext.Provider>
  );
}

/** Truy cập preference autoplay trong các feature đã được provider bao bọc. */
export function useAutoplayPreference(): AutoplayPreference {
  const preference = useContext(AutoplayPreferenceContext);
  if (preference === null) {
    throw new Error("useAutoplayPreference requires AutoplayPreferenceProvider");
  }
  return preference;
}
