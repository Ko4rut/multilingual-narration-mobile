/** Shared narration-language preference backed by the public backend catalog. */
import { File, Paths } from "expo-file-system";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";

import { DEFAULT_SETTINGS_PREFERENCES } from "../constants/preferences";
import { getSupportedLanguages } from "../services/languages.api";
import type { LanguageOption } from "../types/settings.types";

const STORAGE_KEY = "mnr.narration.languageCode";
const LEGACY_STORAGE_KEY = "mnr.narration.languageId";
const STORAGE_FILE = "mnr-narration-language.txt";

type LanguagePreference = {
  selectedLanguageId: string;
  languageCode: string;
  languages: LanguageOption[];
  isLoadingLanguages: boolean;
  languageError: string | null;
  setSelectedLanguageId: (languageId: string) => void;
  refreshLanguages: () => Promise<void>;
  isReady: boolean;
};

const LanguagePreferenceContext = createContext<LanguagePreference | null>(null);

async function loadSavedLanguage(): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") {
      return null;
    }
    return window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
  }

  const file = new File(Paths.document, STORAGE_FILE);
  return file.exists ? (await file.text()).trim() : null;
}

async function saveLanguageCode(languageCode: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, languageCode);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    return;
  }

  const file = new File(Paths.document, STORAGE_FILE);
  if (!file.exists) {
    file.create();
  }
  await file.write(languageCode);
}

function selectInitialLanguage(languages: LanguageOption[], savedValue: string | null): LanguageOption | null {
  if (savedValue !== null) {
    const saved = languages.find(function matches(option) {
      return option.code === savedValue.toLowerCase() || option.id === savedValue;
    });
    if (saved !== undefined) {
      return saved;
    }
  }

  return languages.find(function isDefault(option) {
    return option.code === DEFAULT_SETTINGS_PREFERENCES.languageCode;
  }) ?? languages[0] ?? null;
}

export function LanguagePreferenceProvider({ children }: { children: ReactNode }) {
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [selectedLanguageId, setLanguageId] = useState("");
  const [languageCode, setLanguageCode] = useState<string>(DEFAULT_SETTINGS_PREFERENCES.languageCode);
  const [isLoadingLanguages, setIsLoadingLanguages] = useState(true);
  const [languageError, setLanguageError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const selectedCodeRef = useRef<string>(languageCode);

  const applyLanguages = useCallback(function applyLanguages(options: LanguageOption[], savedValue: string | null): void {
    setLanguages(options);
    const selected = selectInitialLanguage(options, savedValue ?? selectedCodeRef.current);
    if (selected !== null) {
      setLanguageId(selected.id);
      setLanguageCode(selected.code);
      selectedCodeRef.current = selected.code;
    }
  }, []);

  const refreshLanguages = useCallback(async function refreshLanguages(): Promise<void> {
    setIsLoadingLanguages(true);
    setLanguageError(null);
    try {
      applyLanguages(await getSupportedLanguages(), null);
    } catch (cause) {
      setLanguageError(cause instanceof Error ? cause.message : "Unable to load supported languages.");
    } finally {
      setIsLoadingLanguages(false);
    }
  }, [applyLanguages]);

  useEffect(function initializeLanguagePreference() {
    let active = true;
    const controller = new AbortController();

    async function initialize(): Promise<void> {
      try {
        const savedValue = await loadSavedLanguage();
        if (savedValue !== null && /^[a-z]{2,3}$/i.test(savedValue)) {
          const savedCode = savedValue.toLowerCase();
          setLanguageCode(savedCode);
          selectedCodeRef.current = savedCode;
        }
        const options = await getSupportedLanguages(controller.signal);
        if (active) {
          applyLanguages(options, savedValue);
        }
      } catch (cause) {
        if (active) {
          setLanguageError(cause instanceof Error ? cause.message : "Unable to load supported languages.");
        }
      } finally {
        if (active) {
          setIsLoadingLanguages(false);
          setIsReady(true);
        }
      }
    }

    void initialize();
    return function cleanup() {
      active = false;
      controller.abort();
    };
  }, [applyLanguages]);

  const setSelectedLanguageId = useCallback(function selectLanguage(languageId: string) {
    const selected = languages.find(function matches(option) {
      return option.id === languageId;
    });
    if (selected === undefined) {
      return;
    }

    setLanguageId(selected.id);
    setLanguageCode(selected.code);
    selectedCodeRef.current = selected.code;
    saveQueue.current = saveQueue.current
      .then(function save() { return saveLanguageCode(selected.code); })
      .catch(function warn(error: unknown) {
        console.warn("Unable to save narration language:", error);
      });
  }, [languages]);

  return (
    <LanguagePreferenceContext.Provider value={{
      selectedLanguageId,
      languageCode,
      languages,
      isLoadingLanguages,
      languageError,
      setSelectedLanguageId,
      refreshLanguages,
      isReady,
    }}>
      {children}
    </LanguagePreferenceContext.Provider>
  );
}

export function useLanguagePreference(): LanguagePreference {
  const preference = useContext(LanguagePreferenceContext);
  if (preference === null) {
    throw new Error("useLanguagePreference requires LanguagePreferenceProvider");
  }
  return preference;
}
