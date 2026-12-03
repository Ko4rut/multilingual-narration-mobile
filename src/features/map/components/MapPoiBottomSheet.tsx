/** Bottom sheet tìm kiếm và hiển thị các POI gần khu vực bản đồ. */
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from "react-native";

import { SymbolView } from "expo-symbols";

import { GestureDetector } from "react-native-gesture-handler";

import Animated from "react-native-reanimated";
import type { ReactElement } from "react";

import { useTheme } from "@/hooks/use-theme";

import { useMapBottomSheet } from "../hooks/useMapBottomSheet";
import { useMapPoiSearch } from "../hooks/useMapPoiSearch";
import type { PointOfInterest } from "../types/map.types";
import { MapPoiCard } from "./MapPoiCard";

type MapPoiBottomSheetProps = {
  pois: PointOfInterest[];
  errorMessage: string | null;
  isLoading: boolean;
  onPoiPress?(poi: PointOfInterest): void;
};

/** Tạo khoảng cách đồng nhất giữa hai POI card trong FlatList. */
function PoiSeparator() {
  const theme = useTheme();

  return <View style={{ height: theme.spacing.sm + theme.spacing.xs }} />;
}

/**
 * Hiển thị panel trượt chứa ô tìm kiếm, trạng thái tải/lỗi và danh sách POI.
 * Component chỉ quản lý phần trình bày; tìm kiếm và chuyển động được giao cho hook.
 */
export default function MapPoiBottomSheet({
  pois,
  errorMessage,
  isLoading,
  onPoiPress,
}: MapPoiBottomSheetProps) {
  const theme = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const { animatedSheetStyle, panGesture, sheetHeight, toggleSheet } =
    useMapBottomSheet(screenHeight);
  const { clearSearch, filteredPois, searchQuery, setSearchQuery } =
    useMapPoiSearch(pois);

  /** Trả về khóa ổn định để FlatList tái sử dụng đúng POI card. */
  function getPoiKey(poi: PointOfInterest) {
    return poi.id;
  }

  /** Chuyển một POI thành card và truyền callback mở chi tiết nếu được cung cấp. */
  function renderPoi({ item }: ListRenderItemInfo<PointOfInterest>) {
    return <MapPoiCard poi={item} onPress={onPoiPress} />;
  }

  let clearSearchButton: ReactElement | null = null;
  if (searchQuery.length > 0) {
    clearSearchButton = (
      <Pressable
        accessibilityLabel="Clear search"
        accessibilityRole="button"
        hitSlop={12}
        onPress={clearSearch}
      >
        <SymbolView
          name={{
            ios: "xmark.circle.fill",
            android: "cancel",
            web: "cancel",
          }}
          size={20}
          tintColor={theme.colors.textMuted}
        />
      </Pressable>
    );
  }

  let emptyStateTitle = "No points of interest found";
  let emptyStateMessage = "Try searching for another name or category.";
  if (errorMessage !== null) {
    emptyStateTitle = "Unable to load points of interest";
    emptyStateMessage = errorMessage;
  }

  let emptyListContent: ReactElement = (
    <View
      style={[
        styles.emptyState,
        { paddingBottom: theme.spacing.lg + theme.spacing.xs },
      ]}
    >
      <SymbolView
        name={{
          ios: "mappin.slash",
          android: "location_off",
          web: "location_off",
        }}
        size={28}
        tintColor={theme.colors.textMuted}
      />
      <Text
        style={[
          theme.typography.bodyStrong,
          { marginTop: theme.spacing.sm },
          { color: theme.colors.textPrimary },
        ]}
      >
        {emptyStateTitle}
      </Text>
      <Text
        style={[
          theme.typography.caption,
          { marginTop: theme.spacing.xs },
          { color: theme.colors.textSecondary },
        ]}
      >
        {emptyStateMessage}
      </Text>
    </View>
  );
  if (isLoading) {
    emptyListContent = (
      <ActivityIndicator color={theme.colors.primary} size="large" />
    );
  }

  return (
    <Animated.View
      style={[
        styles.sheet,
        {
          height: sheetHeight,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderTopLeftRadius: theme.radius.lg,
          borderTopRightRadius: theme.radius.lg,
          shadowColor: theme.colors.shadow,
        },
        theme.shadows.floating,
        animatedSheetStyle,
      ]}
    >
      {/* Thanh kéo: hỗ trợ cả thao tác pan và nhấn để đóng và mở. */}
      <GestureDetector gesture={panGesture}>
        <Pressable
          accessibilityHint="Expands or collapses the nearby places list"
          accessibilityLabel="Nearby points of interest"
          accessibilityRole="button"
          onPress={toggleSheet}
          style={[styles.dragArea, { height: theme.spacing.xl }]}
        >
          <View
            style={[
              styles.handle,
              {
                backgroundColor: theme.colors.textPrimary,
                borderRadius: theme.radius.pill,
              },
            ]}
          />
        </Pressable>
      </GestureDetector>

      {/* Ô tìm kiếm luôn nằm phía trên danh sách POI. */}
      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: theme.colors.card,
            borderRadius: theme.radius.md,
            gap: theme.spacing.sm,
            marginHorizontal: theme.spacing.md + theme.spacing.xs,
            marginBottom: theme.spacing.sm + theme.spacing.xs,
            paddingHorizontal: theme.spacing.sm + theme.spacing.xs,
          },
        ]}
      >
        <SymbolView
          name={{ ios: "magnifyingglass", android: "search", web: "search" }}
          size={20}
          tintColor={theme.colors.textSecondary}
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
        {clearSearchButton}
      </View>

      {/* FlatList chỉ render các card đang hiển thị, phù hợp khi số POI tăng lớn. */}
      <FlatList
        contentContainerStyle={[
          {
            paddingHorizontal: theme.spacing.md + theme.spacing.xs,
            paddingBottom: theme.spacing.lg,
          },
          filteredPois.length === 0 && styles.emptyListContent,
        ]}
        data={filteredPois}
        ItemSeparatorComponent={PoiSeparator}
        keyboardShouldPersistTaps="handled"
        keyExtractor={getPoiKey}
        ListEmptyComponent={emptyListContent}
        nestedScrollEnabled
        renderItem={renderPoi}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 2,
  },
  dragArea: {
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 64,
    height: 4,
    opacity: 0.9,
  },
  searchBox: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    height: "100%",
    paddingVertical: 0,
  },
  list: {
    flex: 1,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
