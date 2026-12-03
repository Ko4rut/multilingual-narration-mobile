/** Nút điều khiển yêu cầu camera bản đồ quay về vị trí người dùng. */
import { Image, Pressable, StyleSheet } from "react-native";

import { MAP_ASSETS } from "../constants/map-assets";
type Props = {
  onPress: () => void;
};

/** Gọi callback focus để đưa camera bản đồ về tọa độ GPS hiện tại. */
export function FocusLocationButton({ onPress }: Props) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Image source={MAP_ASSETS.targetIcon} style={styles.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },

  icon: {
    width: 28,
    height: 28,
  },
});
