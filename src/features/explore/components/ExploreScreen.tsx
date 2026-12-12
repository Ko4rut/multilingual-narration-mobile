/** Màn hình khám phá: hiển thị danh sách POI và điều hướng tới trang chi tiết. */
import { useRouter } from "expo-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/hooks/use-theme";
import { useActivePois } from "@/hooks/use-active-pois";
import { useUserLocation } from "@/hooks/use-user-location";

import { EXPLORE_IMAGES } from "../constants/explore-assets";
import type { ExplorePointOfInterest } from "../types/explore.types";
import { ExplorePoiCard } from "./ExplorePoiCard";

export default function ExploreScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { location } = useUserLocation();
  const [searchQuery, setSearchQuery] = useState("");
  let currentLocation: { latitude: number; longitude: number } | null = null;
  if (location !== null) {
    currentLocation = { latitude: location.coords.latitude, longitude: location.coords.longitude };
  }
  const { pois, errorMessage, isLoading, reload } = useActivePois(currentLocation);
  const filteredPois = useMemo(function filterPois() {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase("en");

    if (normalizedQuery.length === 0) {
      return pois;
    }

    const matches = [];
    for (const poi of pois) {
      if (poi.name.toLocaleLowerCase("en").includes(normalizedQuery)) {
        matches.push(poi);
      }
    }
    return matches;
  }, [pois, searchQuery]);

  function handlePoiPress(poi: ExplorePointOfInterest) {
    router.push({
      pathname: "/poi/[id]",
      params: { id: poi.id },
    });
  }

  // Tách ba trạng thái hiển thị để không lồng điều kiện trong JSX.
  let listContent: ReactNode;
  if (isLoading) {
    listContent = <ActivityIndicator color={theme.colors.primary} size="large" />;
  } else if (errorMessage !== null) {
    listContent = (
      <View>
        <ThemedText color="textSecondary" style={styles.feedbackText}>{errorMessage}</ThemedText>
        <Pressable accessibilityRole="button" onPress={reload} style={[styles.retryButton, { backgroundColor: theme.colors.card }]}>
          <ThemedText color="textPrimary">Retry</ThemedText>
        </Pressable>
      </View>
    );
  } else if (filteredPois.length === 0) {
    let emptyMessage = "No points of interest are available right now.";
    if (searchQuery.trim().length > 0) {
      emptyMessage = "Try searching for another point of interest.";
    }
    listContent = (
      <View style={styles.emptyState}>
        <ThemedText color="textPrimary" style={theme.typography.bodyStrong}>
          No points of interest found
        </ThemedText>
        <ThemedText color="textSecondary" style={styles.emptyStateMessage}>
          {emptyMessage}
        </ThemedText>
      </View>
    );
  } else {
    const cards: ReactNode[] = [];
    for (const poi of filteredPois) {
      cards.push(<ExplorePoiCard key={poi.id} poi={poi} onPress={handlePoiPress} />);
    }
    listContent = <View style={styles.listItems}>{cards}</View>;
  }

  return (
    <ThemedView style={styles.container}>
      {/* Header đứng yên; chỉ danh sách POI bên dưới được phép cuộn. */}
      <ImageBackground
        resizeMode="cover"
        source={EXPLORE_IMAGES.banner}
        style={styles.headerContainer}
      >
        <View style={styles.bannerContent}>
          <ThemedText
            color="textPrimary"
            style={[theme.typography.heroTitle, styles.bannerTitle]}
          >
            Multilingual{"\n"}
            Automatic{"\n"}
            Narration System
          </ThemedText>
        </View>
      </ImageBackground>

      <View style={styles.fixedContent}>
        <View
          style={[
            styles.searchContainer,
            {
              backgroundColor: theme.colors.card,
              borderRadius: theme.radius.md,
              gap: theme.spacing.sm,
              paddingHorizontal: theme.spacing.sm + theme.spacing.xs,
            },
          ]}
        >
          <Image
            source={EXPLORE_IMAGES.search}
            style={[
              styles.searchIconImage,
              { tintColor: theme.colors.textSecondary },
            ]}
          />
          <TextInput
            accessibilityLabel="Search points of interest"
            onChangeText={setSearchQuery}
            placeholder="Search point of interest..."
            placeholderTextColor={theme.colors.textSecondary}
            returnKeyType="search"
            style={[
              theme.typography.supporting,
              styles.searchInput,
              { color: theme.colors.textPrimary },
            ]}
            value={searchQuery}
          />
        </View>

        <View style={styles.sectionHeader}>
          <ThemedText
            color="textPrimary"
            style={[
              theme.typography.heading,
              { marginBottom: theme.spacing.xs },
            ]}
          >
            Points of Interest near you
          </ThemedText>
          <ThemedText color="textSecondary" style={theme.typography.subtitle}>
            Narrations trigger automatically as you walk
          </ThemedText>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        style={styles.listScroll}
      >
        {listContent}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerContainer: {
    height: 240,
    width: "100%",
  },
  bannerContent: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  bannerTitle: {
    marginTop: 50,
    letterSpacing: 0.5,
  },
  fixedContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  searchContainer: {
    alignItems: "center",
    flexDirection: "row",
    height: 48,
    marginBottom: 25,
  },
  searchIconImage: {
    height: 20,
    width: 20,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    paddingVertical: 0,
  },
  sectionHeader: {
    marginBottom: 15,
  },
  listScroll: {
    flex: 1,
  },
  listContainer: {
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  listItems: {
    gap: 15,
  },
  retryButton: { alignSelf: "center", paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  feedbackText: {
    paddingVertical: 24,
    textAlign: "center",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  emptyStateMessage: {
    marginTop: 8,
    textAlign: "center",
  },
});
