/** Màn hình chi tiết POI, nhận điều hướng từ route và render dữ liệu feature. */
import { SymbolView } from "expo-symbols";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { ReactNode } from "react";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { NarrationAudioPlayer } from "./NarrationAudioPlayer";
import { useLanguagePreference } from "@/features/settings/context/LanguagePreferenceContext";
import { useTheme } from "@/hooks/use-theme";
import {
  useActivePoi,
  usePublishedPoiNarration,
} from "@/hooks/use-active-pois";
import { formatDistance } from "@/utils/format-distance";

import { AutomaticNarrationAudioPlayer } from "./AutomaticNarrationAudioPlayer";
import { PoiDetailHero } from "./PoiDetailHero";
import { QrAudioPlayer } from "./QrAudioPlayer";

type PoiDetailScreenProps = {
  poiId: string;
  sourceQrCode?: string;
  sourceNarrationLanguageCode?: string;
  sourceRequestedLanguageCode?: string;
  isAutomaticNarration?: boolean;
  onBack(): void;
};

export default function PoiDetailScreen({
  poiId,
  sourceQrCode,
  sourceNarrationLanguageCode,
  sourceRequestedLanguageCode,
  isAutomaticNarration = false,
  onBack,
}: PoiDetailScreenProps) {
  const theme = useTheme();
  const { languageCode } = useLanguagePreference();
  let narrationLanguageCode = languageCode;
  if (
    sourceQrCode !== undefined &&
    sourceNarrationLanguageCode !== undefined
  ) {
    narrationLanguageCode = sourceNarrationLanguageCode;
  }
  // Luồng QR 06 — POI Detail tải lại địa điểm và bài thuyết minh theo ngôn ngữ đã tìm được.
  // Hai yêu cầu có thể thất bại riêng nên mỗi phần có thông báo lỗi riêng.
  const { poi, errorMessage, isLoading } = useActivePoi(poiId);
  const {
    narration,
    errorMessage: narrationError,
    isLoading: isNarrationLoading,
  } = usePublishedPoiNarration(poiId, narrationLanguageCode);

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, styles.notFound]}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </ThemedView>
    );
  }

  if (!poi) {
    return (
      <ThemedView style={[styles.container, styles.notFound]}>
        <ThemedText color="textPrimary" style={theme.typography.heading}>
          {errorMessage ?? "Không tìm thấy địa điểm!"}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.notFoundBackButton}
        >
          <Text
            style={[
              theme.typography.bodyStrong,
              { color: theme.colors.primaryDark },
            ]}
          >
            Quay lại
          </Text>
        </Pressable>
      </ThemedView>
    );
  }

  let distanceBadge: ReactNode = null;
  if (poi.distanceMeters !== null) {
    distanceBadge = (
      <View
        style={[
          styles.distanceBadge,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <SymbolView
          name={{
            ios: "mappin.circle.fill",
            android: "location_on",
            web: "location_on",
          }}
          size={14}
          tintColor={theme.colors.primaryDark}
        />
        <Text
          style={[
            theme.typography.label,
            { color: theme.colors.primaryDark },
          ]}
        >
          {formatDistance(poi.distanceMeters)}
        </Text>
      </View>
    );
  }

  let narrationContent: ReactNode;
  if (isNarrationLoading) {
    narrationContent = (
      <View style={styles.audioFeedback}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
        <ThemedText color="textSecondary">
          Loading published narration...
        </ThemedText>
      </View>
    );
  } else if (narration === null) {
    let message = "No published narration is available.";
    if (narrationError !== null) {
      message = narrationError;
    }
    narrationContent = (
      <View
        style={[
          styles.audioFeedback,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <ThemedText color="textSecondary">{message}</ThemedText>
      </View>
    );
  } else {
    let requestedNarrationLanguageCode = narration.requestedLanguageCode;
    if (
      sourceQrCode !== undefined &&
      sourceRequestedLanguageCode !== undefined
    ) {
      requestedNarrationLanguageCode = sourceRequestedLanguageCode;
    }
    const isFallback =
      requestedNarrationLanguageCode.toLowerCase() !==
      narration.languageCode.toLowerCase();

    let fallbackNotice: ReactNode = null;
    if (isFallback) {
      fallbackNotice = (
        <ThemedText color="textSecondary" style={styles.fallbackNotice}>
          The {requestedNarrationLanguageCode} narration is unavailable.
          Playing {narration.languageCode} instead.
        </ThemedText>
      );
    }

    let player: ReactNode = (
      <NarrationAudioPlayer
        key={narration.contentId}
        audioUrl={narration.audioUrl}
        durationSeconds={narration.durationSeconds}
      />
    );
    if (isAutomaticNarration) {
      player = (
        <AutomaticNarrationAudioPlayer
          key={narration.contentId}
          poiId={poi.id}
          contentId={narration.contentId}
          audioUrl={narration.audioUrl}
          durationSeconds={narration.durationSeconds}
        />
      );
    }
    // Luồng QR 07 — Dùng ID của bài thực sự sắp phát để ghi lượt nghe từ mã QR.
    if (sourceQrCode !== undefined) {
      player = (
        <QrAudioPlayer
          key={narration.contentId}
          qrCode={sourceQrCode}
          contentId={narration.contentId}
          audioUrl={narration.audioUrl}
          durationSeconds={narration.durationSeconds}
        />
      );
    }

    narrationContent = (
      <>
        <ThemedText
          color="textPrimary"
          style={[theme.typography.sectionTitle, styles.narrationTitle]}
        >
          {narration.title}
        </ThemedText>
        {fallbackNotice}
        {player}
      </>
    );
  }

  let narrationScript = poi.description;
  if (narration !== null) {
    narrationScript = narration.script;
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <PoiDetailHero
          imageUrl={poi.imageUrl}
          onBack={onBack}
          poiName={poi.name}
        />

        <View style={styles.contentContainer}>
          <View style={styles.headerRow}>
            <View style={styles.titleContainer}>
              <ThemedText
                color="textPrimary"
                style={[theme.typography.heading, styles.title]}
              >
                {poi.name}
              </ThemedText>
              <ThemedText
                color="textSecondary"
                numberOfLines={1}
                style={theme.typography.supporting}
              >
                {poi.categories.join(" • ")}
              </ThemedText>
            </View>

            {distanceBadge}
          </View>

          {narrationContent}

          <View style={styles.scriptSection}>
            <ThemedText
              color="textPrimary"
              style={[theme.typography.sectionTitle, styles.scriptTitle]}
            >
              Narration Script
            </ThemedText>
            <ThemedText
              color="textSecondary"
              style={[theme.typography.body, styles.scriptParagraph]}
            >
              {narrationScript}
            </ThemedText>
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  notFound: {
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundBackButton: {
    marginTop: 20,
  },
  contentContainer: {
    paddingBottom: 40,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  headerRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25,
  },
  titleContainer: {
    flex: 1,
    paddingRight: 15,
  },
  title: {
    marginBottom: 6,
  },
  distanceBadge: {
    alignItems: "center",
    borderRadius: 16,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scriptSection: {
    marginTop: 10,
  },
  audioFeedback: {
    alignItems: "center",
    borderRadius: 16,
    gap: 12,
    marginTop: 16,
    padding: 20,
  },
  narrationTitle: {
    marginTop: 8,
  },
  fallbackNotice: {
    marginTop: 6,
  },
  scriptTitle: {
    fontSize: 20,
    marginBottom: 15,
  },
  scriptParagraph: {
    marginBottom: 15,
  },
});
