/** Giá trị mặc định và thông tin tĩnh của màn hình Settings. */
export const DEFAULT_SETTINGS_PREFERENCES = {
  autoplayEnabled: true,
  languageCode: "en",
} as const;

export const SETTINGS_PICKER_COPY = {
  language: {
    accessibilityLabel: "language picker",
    description: "Select the language used for narration and transcripts.",
    title: "Choose Language",
  },
} as const;
