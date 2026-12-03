/** Cấu hình kích thước, ngưỡng gesture và spring của POI bottom sheet trên Map. */
/** Phần chiều cao còn nhìn thấy khi bottom sheet đang thu gọn. */
export const BOTTOM_SHEET_COLLAPSED_HEIGHT = 28;
/** Tỷ lệ chiều cao màn hình mà bottom sheet chiếm khi mở rộng. */
export const BOTTOM_SHEET_EXPANDED_HEIGHT_RATIO = 0.54;
/** Vận tốc vuốt tối thiểu để quyết định mở hoặc đóng mà không xét vị trí. */
export const BOTTOM_SHEET_VELOCITY_THRESHOLD = 500;

/** Tham số spring giữ chuyển động snap nhanh nhưng không rung quá lâu. */
export const BOTTOM_SHEET_SPRING_CONFIG = {
  damping: 22,
  stiffness: 240,
  mass: 0.85,
} as const;
