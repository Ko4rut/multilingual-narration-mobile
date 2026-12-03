/** Đóng gói snap points, pan gesture và animated style của bottom sheet. */
import { useEffect } from "react";
import {
  Gesture,
  type GestureStateChangeEvent,
  type GestureUpdateEvent,
  type PanGestureHandlerEventPayload,
} from "react-native-gesture-handler";
import {
  clamp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import {
  BOTTOM_SHEET_COLLAPSED_HEIGHT,
  BOTTOM_SHEET_EXPANDED_HEIGHT_RATIO,
  BOTTOM_SHEET_SPRING_CONFIG,
  BOTTOM_SHEET_VELOCITY_THRESHOLD,
} from "../constants/map-bottom-sheet";

/**
 * Quản lý vị trí, pan gesture và animation đóng/mở của map bottom sheet.
 * Trả về style động, gesture, chiều cao sheet và hàm chuyển trạng thái.
 */
export function useMapBottomSheet(screenHeight: number) {
  const sheetHeight = Math.round(
    screenHeight * BOTTOM_SHEET_EXPANDED_HEIGHT_RATIO,
  );
  const collapsedOffset = Math.max(
    sheetHeight - BOTTOM_SHEET_COLLAPSED_HEIGHT,
    0,
  );
  const translateY = useSharedValue(collapsedOffset);
  const gestureStartY = useSharedValue(collapsedOffset);

  /** Đưa sheet về trạng thái thu gọn khi kích thước màn hình thay đổi. */
  useEffect(function synchronizeCollapsedOffset() {
    translateY.value = collapsedOffset;
    gestureStartY.value = collapsedOffset;
  }, [collapsedOffset, gestureStartY, translateY]);

  /** Chạy spring animation tới offset dọc được yêu cầu. */
  function snapTo(position: number) {
    "worklet";

    translateY.value = withSpring(position, BOTTOM_SHEET_SPRING_CONFIG);
  }

  /** Ghi lại vị trí bắt đầu để translation của gesture được tính tương đối. */
  function handleGestureBegin() {
    "worklet";

    gestureStartY.value = translateY.value;
  }

  /** Cập nhật vị trí sheet trong giới hạn từ mở hoàn toàn đến thu gọn. */
  function handleGestureUpdate(
    event: GestureUpdateEvent<PanGestureHandlerEventPayload>,
  ) {
    "worklet";

    translateY.value = clamp(
      gestureStartY.value + event.translationY,
      0,
      collapsedOffset,
    );
  }

  /** Chọn snap point dựa trên vận tốc vuốt, sau đó mới xét vị trí hiện tại. */
  function handleGestureEnd(
    event: GestureStateChangeEvent<PanGestureHandlerEventPayload>,
  ) {
    "worklet";

    if (event.velocityY < -BOTTOM_SHEET_VELOCITY_THRESHOLD) {
      snapTo(0);
      return;
    }

    if (event.velocityY > BOTTOM_SHEET_VELOCITY_THRESHOLD) {
      snapTo(collapsedOffset);
      return;
    }

    if (translateY.value < collapsedOffset / 2) {
      snapTo(0);
      return;
    }
    snapTo(collapsedOffset);
  }

  const panGesture = Gesture.Pan()
    .onBegin(handleGestureBegin)
    .onUpdate(handleGestureUpdate)
    .onEnd(handleGestureEnd);

  const animatedSheetStyle = useAnimatedStyle(function buildAnimatedSheetStyle() {
    return {
      transform: [{ translateY: translateY.value }],
    };
  });

  /** Chuyển qua lại giữa trạng thái mở rộng và thu gọn. */
  function toggleSheet() {
    if (translateY.value < collapsedOffset / 2) {
      snapTo(collapsedOffset);
      return;
    }
    snapTo(0);
  }

  return {
    animatedSheetStyle,
    panGesture,
    sheetHeight,
    toggleSheet,
  };
}
