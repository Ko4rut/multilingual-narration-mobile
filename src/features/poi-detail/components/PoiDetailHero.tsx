/** Ảnh bìa và nút quay lại của màn hình chi tiết POI. */
import { SymbolView } from "expo-symbols";
import { Image, Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "@/hooks/use-theme";

type PoiDetailHeroProps = {
  imageUrl: string;
  poiName: string;
  onBack(): void;
};

export function PoiDetailHero({
  imageUrl,
  poiName,
  onBack,
}: PoiDetailHeroProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <Image
        accessibilityLabel={`Photo of ${poiName}`}
        resizeMode="cover"
        source={{ uri: imageUrl }}
        style={styles.image}
      />

      <Pressable
        accessibilityLabel="Go back"
        accessibilityRole="button"
        hitSlop={12}
        onPress={onBack}
        style={[
          styles.backButton,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            shadowColor: theme.colors.shadow,
          },
        ]}
      >
        <SymbolView
          name={{
            ios: "chevron.left",
            android: "arrow_back",
            web: "arrow_back",
          }}
          size={24}
          tintColor={theme.colors.textPrimary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 280,
    position: "relative",
    width: "100%",
  },
  image: {
    height: "100%",
    width: "100%",
  },
  backButton: {
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    elevation: 4,
    height: 44,
    justifyContent: "center",
    left: 16,
    position: "absolute",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    top: 32,
    width: 44,
  },
});
