/** Biến thể thẻ POI dùng trong bottom sheet của bản đồ. */
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableStateCallbackType,
} from "react-native";
import type { ReactNode } from "react";

import { useCategoryMarquee } from "@/hooks/use-category-marquee";
import { useTheme } from "@/hooks/use-theme";
import { formatDistance } from "@/utils/format-distance";

import type { PointOfInterest } from "../types/map.types";

type MapPoiCardProps = {
  poi: PointOfInterest;
  onPress?(poi: PointOfInterest): void;
};

type CategoryMarqueeProps = {
  categories: string[];
};

type CategorySequenceProps = CategoryMarqueeProps & {
  onLayout?(event: LayoutChangeEvent): void;
};

/** Hiển thị một category dưới dạng badge và giữ nội dung trên một dòng. */
function CategoryBadge({ category }: { category: string }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.categoryBadge,
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.sm,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.xs,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          theme.typography.overline,
          { color: theme.colors.textSecondary },
        ]}
      >
        {category}
      </Text>
    </View>
  );
}

/** Tạo dãy category có thể đo chiều rộng và lặp lại khi chạy marquee. */
function CategorySequence({ categories, onLayout }: CategorySequenceProps) {
  const theme = useTheme();

  /** Chuyển từng tên category thành badge có key ổn định trong dãy hiện tại. */
  function renderCategory(category: string, index: number) {
    return <CategoryBadge category={category} key={`${category}-${index}`} />;
  }

  return (
    <View
      onLayout={onLayout}
      style={[styles.categorySequence, { gap: theme.spacing.xs }]}
    >
      {categories.map(renderCategory)}
    </View>
  );
}

/** Chạy marquee khi tổng chiều rộng category vượt quá viewport của card. */
function CategoryMarquee({ categories }: CategoryMarqueeProps) {
  const theme = useTheme();
  const marqueeGap = theme.spacing.xs;
  const {
    handleContentLayout,
    handleViewportLayout,
    isOverflowing,
    translateX,
  } = useCategoryMarquee(marqueeGap);
  let repeatedSequence: ReactNode = null;
  if (isOverflowing) {
    repeatedSequence = (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <CategorySequence categories={categories} />
      </View>
    );
  }

  return (
    <View onLayout={handleViewportLayout} style={styles.categoriesViewport}>
      <Animated.View
        style={[
          styles.categoriesTrack,
          {
            gap: marqueeGap,
            transform: [{ translateX }],
          },
        ]}
      >
        {/* Đo trực tiếp dãy badge không co lại để nhận đúng chiều rộng nội dung. */}
        <CategorySequence
          categories={categories}
          onLayout={handleContentLayout}
        />

        {/* Bản sao tạo chuyển động nối tiếp và được ẩn khỏi trình đọc màn hình. */}
        {repeatedSequence}
      </Animated.View>
    </View>
  );
}

/** Hiển thị ảnh, category, khoảng cách và thông tin tóm tắt của một POI. */
export function MapPoiCard({ poi, onPress }: MapPoiCardProps) {
  const theme = useTheme();
  let distanceLabel: string | null = null;
  if (poi.distanceMeters !== null) {
    distanceLabel = formatDistance(poi.distanceMeters);
  }

  let accessibilityLabel = poi.name;
  let distanceContent: ReactNode = null;
  if (distanceLabel !== null) {
    accessibilityLabel = `${poi.name}, ${distanceLabel} away`;
    distanceContent = (
      <View
        style={[
          styles.distance,
          {
            gap: theme.spacing.xs,
            paddingTop: theme.spacing.xs,
          },
        ]}
      >
        <SymbolView
          name={{
            ios: "mappin.circle.fill",
            android: "location_on",
            web: "location_on",
          }}
          size={16}
          tintColor={theme.colors.primaryDark}
        />
        <Text
          style={[
            theme.typography.overline,
            { color: theme.colors.primaryDark },
          ]}
        >
          {distanceLabel}
        </Text>
      </View>
    );
  }

  /** Chuyển POI đang hiển thị về callback của màn hình cha khi card được nhấn. */
  function handlePress() {
    onPress?.(poi);
  }

  /** Tạo style theo trạng thái nhấn để card có phản hồi trực quan. */
  function getCardStyle({ pressed }: PressableStateCallbackType) {
    let backgroundColor = theme.colors.card;
    if (pressed) {
      backgroundColor = theme.colors.cardHover;
    }
    return [
      styles.card,
      {
        backgroundColor,
        borderRadius: theme.radius.lg,
        padding: theme.spacing.sm + theme.spacing.xs,
      },
    ];
  }

  return (
    // Toàn bộ card là vùng nhấn để mở trang chi tiết POI.
    <Pressable
      accessibilityHint="Opens details and narration for this point of interest"
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={handlePress}
      style={getCardStyle}
    >
      {/* Ảnh đại diện của POI được crop để luôn lấp đầy khung vuông. */}
      <Image
        accessibilityLabel={`Photo of ${poi.name}`}
        contentFit="cover"
        source={{ uri: poi.imageUrl }}
        style={[
          styles.image,
          {
            backgroundColor: theme.colors.cardHover,
            borderRadius: theme.radius.md,
          },
        ]}
        transition={180}
      />

      <View
        style={[
          styles.details,
          { marginLeft: theme.spacing.sm + theme.spacing.xs },
        ]}
      >
        {/* Hàng metadata gồm nhiều category bên trái và khoảng cách bên phải. */}
        <View style={[styles.metaRow, { gap: theme.spacing.sm }]}>
          {/* Category giữ trên một dòng và tự chạy khi vượt quá chiều rộng khả dụng. */}
          <CategoryMarquee categories={poi.categories} />

          {distanceContent}
        </View>

        {/* Tên và mô tả giới hạn một dòng để các card giữ bố cục đồng đều. */}
        <Text
          numberOfLines={1}
          style={[
            theme.typography.sectionTitle,
            { marginTop: theme.spacing.sm },
            { color: theme.colors.textPrimary },
          ]}
        >
          {poi.name}
        </Text>

        <Text
          numberOfLines={1}
          style={[
            theme.typography.caption,
            { marginTop: theme.spacing.xs },
            { color: theme.colors.textSecondary },
          ]}
        >
          {poi.description}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 112,
    flexDirection: "row",
    alignItems: "center",
  },
  image: {
    width: 88,
    height: 88,
  },
  details: {
    flex: 1,
    alignSelf: "stretch",
    justifyContent: "center",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  categoriesViewport: {
    flex: 1,
    overflow: "hidden",
  },
  categoriesTrack: {
    alignSelf: "flex-start",
    flexDirection: "row",
  },
  categorySequence: {
    flexDirection: "row",
    flexShrink: 0,
  },
  categoryBadge: {
    maxWidth: 128,
  },
  distance: {
    flexDirection: "row",
    alignItems: "center",
  },
});
