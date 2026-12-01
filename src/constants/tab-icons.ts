/** Native system symbols used by the five primary navigation tabs. */
export const tabIcons = {
  index: {
    ios: "safari.fill",
    android: "explore",
    web: "explore",
  },
  map: {
    ios: "map.fill",
    android: "map",
    web: "map",
  },
  "qr-scan": {
    ios: "qrcode.viewfinder",
    android: "qr_code_scanner",
    web: "qr_code_scanner",
  },
  offline: {
    ios: "arrow.down.circle.fill",
    android: "download_for_offline",
    web: "download_for_offline",
  },
  settings: {
    ios: "gearshape.fill",
    android: "settings",
    web: "settings",
  },
} as const;

export type TabName = keyof typeof tabIcons;
