/** Vùng đệm buộc người dùng ra xa hơn trước khi POI có thể kích hoạt lại. */
export const NARRATION_EXIT_HYSTERESIS_METERS = 15;

/** Thời gian phải liên tục ở trong vùng trigger trước khi mở narration. */
export const NARRATION_ENTRY_DEBOUNCE_MILLISECONDS = 3_000;

/** Khoảng nghỉ của mỗi POI sau một lần tự động kích hoạt. */
export const NARRATION_POI_COOLDOWN_MILLISECONDS = 5 * 60 * 1_000;

/** Các mẫu GPS có sai số lớn hơn ngưỡng này không được dùng. */
export const NARRATION_MAXIMUM_GPS_ACCURACY_METERS = 50;

/** Thời gian hiển thị cảnh báo khi không chuẩn bị được nguồn POI tự động. */
export const AUTOMATIC_NARRATION_ALERT_DURATION_MILLISECONDS = 5_000;
