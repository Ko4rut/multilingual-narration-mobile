/**
 * Gọi API công khai để tìm POI và audio đã publish từ mã QR.
 * Service chỉ xử lý network và chuyển DTO; không giữ React state hay mở player.
 */
import type {
  QrResolveRequest,
  ResolvedQrAudio,
} from "../types/qr-scan.types";
import {
  getLocalNarrationWithLanguageFallback,
  getLocalPois,
} from "@/features/offline/services/offline-packages";
import {
  getApiBaseUrl,
  normalizeBackendAssetUrl,
} from "@/services/api-base-url";

const POI_QR_PATTERN = /^mnr:\/\/pois\/(poi-\d{6}-[a-z0-9]{8})$/;
const QR_RESOLVE_TIMEOUT_MILLISECONDS = 15_000;
const NARRATION_NOT_FOUND_DETAIL =
  "No published narration with usable audio is available";

class QrResolveHttpError extends Error {
  readonly allowsOfflineFallback: boolean;

  constructor(message: string, allowsOfflineFallback: boolean) {
    super(message);
    this.name = "QrResolveHttpError";
    this.allowsOfflineFallback = allowsOfflineFallback;
  }
}

/** Kiểm tra JSON object trước khi đọc field từ response chưa tin cậy. */
function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object") {
    return false;
  }

  if (value === null) {
    return false;
  }

  if (Array.isArray(value)) {
    return false;
  }

  return true;
}

/**
 * Địa chỉ backend phải đến từ môi trường chạy Mobile.
 * Không được dùng localhost khi điện thoại thật kết nối tới backend trên PC.
 */
/** Trích lỗi backend thành thông báo dễ hiểu, không coi mọi lỗi là lỗi QR. */
async function getRequestError(response: Response): Promise<QrResolveHttpError> {
  let serverDetail = "";

  try {
    const rawBody: unknown = await response.json();

    if (isRecord(rawBody)) {
      if (typeof rawBody.detail === "string") {
        serverDetail = rawBody.detail;
      }
    }
  } catch (cause) {
    // Backend hoặc proxy có thể trả HTML/text khi lỗi; vẫn giữ mã HTTP.
    serverDetail = "";
  }

  // Luồng QR 05 — Cùng là 404 nhưng chỉ lỗi thiếu bài thuyết minh cho phép thử offline.
  // Nếu máy chủ xác nhận POI không còn hoạt động hoặc không tồn tại, báo lỗi để quét lại.
  if (response.status === 404) {
    if (serverDetail === NARRATION_NOT_FOUND_DETAIL) {
      return new QrResolveHttpError(
        "Không có audio online phù hợp.",
        true,
      );
    }
    return new QrResolveHttpError(
      "Không tìm thấy POI đang hoạt động.",
      false,
    );
  } else if (response.status === 422) {
    return new QrResolveHttpError(
      "Mã QR không hợp lệ: " + serverDetail,
      false,
    );
  } else if (response.status >= 500) {
    return new QrResolveHttpError(
      "Máy chủ đang gặp lỗi. Vui lòng thử lại.",
      true,
    );
  } else {
    return new QrResolveHttpError(
      "Resolve QR thất bại (HTTP " + response.status + "): " + serverDetail,
      false,
    );
  }
}

/**
 * Backend dev có thể lưu audio_url ở localhost:8000.
 * Khi Mobile gọi API qua IP LAN, đổi riêng host local của audio sang host API.
 * Không sửa URL HTTPS/CDN thật của production.
 */
function normalizeAudioUrl(rawAudioUrl: string, apiBaseUrl: string): string {
  try {
    return normalizeBackendAssetUrl(rawAudioUrl, apiBaseUrl);
  } catch (cause) {
    throw new Error("Backend trả về audio_url không hợp lệ.");
  }
}

function parsePoiId(qrCode: string): string | null {
  const match = POI_QR_PATTERN.exec(qrCode);
  if (match === null) {
    return null;
  }
  return match[1];
}

// Luồng QR 05 — Đọc ID từ mã QR và tìm đúng POI trong các gói đã tải về máy.
async function resolveOfflineQrAudio(
  qrCode: string,
  requestedLanguageCode: string,
  apiBaseUrl: string,
): Promise<ResolvedQrAudio> {
  const poiId = parsePoiId(qrCode);
  if (poiId === null) {
    throw new Error("Mã QR không đúng định dạng của hệ thống.");
  }

  const pois = await getLocalPois(apiBaseUrl);
  let matchedPoi = null;
  for (const poi of pois) {
    if (poi.id === poiId) {
      matchedPoi = poi;
      break;
    }
  }
  if (matchedPoi === null) {
    throw new Error(
      "Không thể kết nối Backend và POI này chưa có trong gói offline.",
    );
  }

  const narration = await getLocalNarrationWithLanguageFallback(
    apiBaseUrl,
    poiId,
    requestedLanguageCode,
  );
  if (narration === null) {
    throw new Error(
      "Không thể kết nối Backend và chưa tải narration offline phù hợp.",
    );
  }

  return {
    qrCode,
    poiId,
    poiName: matchedPoi.name,
    contentId: narration.contentId,
    narrationTitle: narration.title,
    languageCode: narration.languageCode,
    requestedLanguageCode,
    isFallback: narration.isFallback,
    audioUrl: narration.audioUrl,
    durationSeconds: narration.durationSeconds,
  };
}

/** Kiểm tra các field thực sự dùng cho việc xác định audio trước khi đưa cho UI. */
function mapResolvedAudio(
  rawResponse: unknown,
  scannedQrCode: string,
  apiBaseUrl: string,
): ResolvedQrAudio {
  if (!isRecord(rawResponse)) {
    throw new Error("Response QR không phải JSON object.");
  }

  if (!isRecord(rawResponse.poi)) {
    throw new Error("Response QR thiếu thông tin POI.");
  }

  if (!isRecord(rawResponse.narration)) {
    throw new Error("Response QR thiếu nội dung thuyết minh.");
  }

  const poi = rawResponse.poi;
  const narration = rawResponse.narration;

  if (!isRecord(narration.audio)) {
    throw new Error("Response QR thiếu audio đã xuất bản.");
  }

  const audio = narration.audio;

  if (typeof poi.id !== "string" || typeof poi.poi_name !== "string") {
    throw new Error("Thông tin POI từ backend không hợp lệ.");
  }

  if (poi.poi_status !== "ACTIVE") {
    throw new Error("POI này hiện không hoạt động.");
  }

  if (typeof narration.content_id !== "string" ||
      typeof narration.narration_title !== "string" ||
      typeof narration.language_code !== "string" ||
      typeof narration.requested_language_code !== "string" ||
      typeof narration.is_fallback !== "boolean") {
    throw new Error("Thông tin thuyết minh từ backend không hợp lệ.");
  }

  if (typeof audio.audio_url !== "string" ||
      typeof audio.audio_duration_sec !== "number") {
    throw new Error("Thông tin file âm thanh từ backend không hợp lệ.");
  }

  if (!Number.isFinite(audio.audio_duration_sec) || audio.audio_duration_sec < 0) {
    throw new Error("Thời lượng âm thanh từ backend không hợp lệ.");
  }

  if (audio.audio_source_type !== "TTS" && audio.audio_source_type !== "RECORD") {
    throw new Error("Nguồn âm thanh từ backend không được hỗ trợ.");
  }

  // Sử dụng trực tiếp các field đã kiểm tra ở trên, không ép kiểu JSON mù.
  const normalizedAudioUrl = normalizeAudioUrl(audio.audio_url, apiBaseUrl);

  return {
    qrCode: scannedQrCode,
    poiId: poi.id,
    poiName: poi.poi_name,
    contentId: narration.content_id,
    narrationTitle: narration.narration_title,
    languageCode: narration.language_code,
    requestedLanguageCode: narration.requested_language_code,
    isFallback: narration.is_fallback,
    audioUrl: normalizedAudioUrl,
    durationSeconds: audio.audio_duration_sec,
  };
}

/**
 * Một request trả về audio hợp lệ cho mã QR vừa quét.
 * AbortSignal cho phép hook hủy request khi người dùng rời màn hình/quét lại.
 */
export async function resolveQrAudio(
  payload: QrResolveRequest,
  signal: AbortSignal,
): Promise<ResolvedQrAudio> {
  const qrCode = payload.qr_code.trim();
  const languageCode = payload.language_code.trim().toLowerCase();

  if (qrCode.length === 0) {
    throw new Error("Camera chưa nhận được nội dung mã QR.");
  }

  if (!/^[a-z]{2,3}$/.test(languageCode)) {
    throw new Error("Mã ngôn ngữ phải gồm 2 hoặc 3 chữ cái, ví dụ vi hoặc en.");
  }

  const apiBaseUrl = await getApiBaseUrl();
  const requestBody: QrResolveRequest = {
    qr_code: qrCode,
    language_code: languageCode,
  };

  const requestController = new AbortController();
  function cancelRequest(): void {
    requestController.abort();
  }
  signal.addEventListener("abort", cancelRequest, { once: true });
  if (signal.aborted) {
    cancelRequest();
  }
  const timeout = setTimeout(
    cancelRequest,
    QR_RESOLVE_TIMEOUT_MILLISECONDS,
  );

  let response: Response;
  try {
    // Luồng QR 03 — API này tìm POI và bài thuyết minh. Lượt nghe được gửi sau khi phát.
    response = await fetch(apiBaseUrl + "/api/v1/pois/qr/resolve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: requestController.signal,
    });
  } catch (cause) {
    if (signal.aborted) {
      throw cause;
    }
    // Luồng QR 05 — Mất kết nối hoặc hết thời gian chờ thì thử gói offline.
    return resolveOfflineQrAudio(qrCode, languageCode, apiBaseUrl);
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancelRequest);
  }

  if (!response.ok) {
    // Lỗi máy chủ (5xx) hoặc thiếu bản online phù hợp cũng dẫn tới nhánh offline.
    const requestError = await getRequestError(response);
    if (requestError.allowsOfflineFallback) {
      return resolveOfflineQrAudio(qrCode, languageCode, apiBaseUrl);
    }
    throw requestError;
  }

  const rawResponse: unknown = await response.json();
  return mapResolvedAudio(rawResponse, qrCode, apiBaseUrl);
}
