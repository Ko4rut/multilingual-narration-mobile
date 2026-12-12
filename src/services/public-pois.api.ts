/** API public dùng chung cho Explore và Map. */
import { getApiBaseUrl, normalizeBackendAssetUrl } from "./api-base-url";
import {
  getLocalNarrationWithLanguageFallback,
  getLocalPois,
} from "@/features/offline/services/offline-packages";

export type PublicPoi = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  latitude: number;
  longitude: number;
  categories: string[];
  distanceMeters: number | null;
  qrCode: string;
  triggerRadiusMeters: number;
};

export type PublicPoiNarration = {
  contentId: string;
  title: string;
  script: string;
  languageCode: string;
  requestedLanguageCode: string;
  isFallback: boolean;
  audioUrl: string;
  durationSeconds: number;
};

type PublicPoiPage = {
  items: PublicPoi[];
  total: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapPoi(rawPoi: unknown, apiBaseUrl: string): PublicPoi {
  if (!isRecord(rawPoi)) {
    throw new Error("The POI response is invalid.");
  }

  if (
    typeof rawPoi.id !== "string" ||
    typeof rawPoi.poi_name !== "string" ||
    typeof rawPoi.poi_location !== "string" ||
    typeof rawPoi.poi_image_url !== "string" ||
    typeof rawPoi.poi_qr_code !== "string"
  ) {
    throw new Error("The POI response is missing required fields.");
  }

  const latitude = Number(rawPoi.latitude);
  const longitude = Number(rawPoi.longitude);
  const triggerRadiusMeters = Number(rawPoi.trigger_radius_meter);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(triggerRadiusMeters) ||
    triggerRadiusMeters <= 0
  ) {
    throw new Error("The POI response contains invalid location data.");
  }

  if (!Array.isArray(rawPoi.categories)) {
    throw new Error("The POI response is missing category data.");
  }
  const categories: string[] = [];
  for (const category of rawPoi.categories) {
    if (!isRecord(category) || typeof category.category_name !== "string") {
      throw new Error("The POI response contains invalid category data.");
    }
    if (!categories.includes(category.category_name)) {
      categories.push(category.category_name);
    }
  }

  return {
    id: rawPoi.id,
    name: rawPoi.poi_name,
    description: rawPoi.poi_location,
    imageUrl: normalizeBackendAssetUrl(rawPoi.poi_image_url, apiBaseUrl),
    latitude,
    longitude,
    categories,
    distanceMeters: null,
    qrCode: rawPoi.poi_qr_code,
    triggerRadiusMeters,
  };
}

function mapNarration(
  rawNarration: unknown,
  apiBaseUrl: string,
): PublicPoiNarration {
  if (!isRecord(rawNarration) || !isRecord(rawNarration.audio)) {
    throw new Error("The published narration response is invalid.");
  }

  const audio = rawNarration.audio;

  if (
    typeof rawNarration.content_id !== "string" ||
    typeof rawNarration.narration_title !== "string" ||
    typeof rawNarration.narration_script !== "string" ||
    typeof rawNarration.language_code !== "string" ||
    typeof rawNarration.requested_language_code !== "string" ||
    typeof rawNarration.is_fallback !== "boolean" ||
    typeof audio.audio_url !== "string" ||
    typeof audio.audio_duration_sec !== "number"
  ) {
    throw new Error("The published narration response is missing required fields.");
  }

  return {
    contentId: rawNarration.content_id,
    title: rawNarration.narration_title,
    script: rawNarration.narration_script,
    languageCode: rawNarration.language_code,
    requestedLanguageCode: rawNarration.requested_language_code,
    isFallback: rawNarration.is_fallback,
    audioUrl: normalizeBackendAssetUrl(audio.audio_url, apiBaseUrl),
    durationSeconds: audio.audio_duration_sec,
  };
}

async function requireOk(response: Response): Promise<void> {
  if (!response.ok) {
    throw new Error(`Unable to load points of interest (HTTP ${response.status}).`);
  }
}

async function getOnlinePois(signal?: AbortSignal): Promise<PublicPoiPage> {
  const apiBaseUrl = await getApiBaseUrl();
  const response = await fetch(apiBaseUrl + "/api/v1/pois?offset=0&limit=100", {
    signal,
  });
  await requireOk(response);

  const body: unknown = await response.json();

  if (!isRecord(body) || !Array.isArray(body.items) || typeof body.total !== "number") {
    throw new Error("The POI list response is invalid.");
  }

  const items: PublicPoi[] = [];
  for (const item of body.items) {
    items.push(mapPoi(item, apiBaseUrl));
  }
  return { items, total: body.total };
}

async function getOnlinePoi(
  poiId: string,
  signal?: AbortSignal,
): Promise<PublicPoi> {
  const apiBaseUrl = await getApiBaseUrl();
  const response = await fetch(
    apiBaseUrl + "/api/v1/pois/" + encodeURIComponent(poiId),
    { signal },
  );
  await requireOk(response);
  return mapPoi(await response.json(), apiBaseUrl);
}

async function getOnlinePoiNarration(
  poiId: string,
  languageCode: string,
  signal?: AbortSignal,
): Promise<PublicPoiNarration> {
  const apiBaseUrl = await getApiBaseUrl();
  const query = new URLSearchParams({ language_code: languageCode });
  const response = await fetch(
    apiBaseUrl +
      "/api/v1/pois/" +
      encodeURIComponent(poiId) +
      "/narration?" +
      query.toString(),
    { signal },
  );
  await requireOk(response);
  return mapNarration(await response.json(), apiBaseUrl);
}

/** Ưu tiên API online; chỉ đọc dữ liệu đã tải nếu request thất bại. */
async function withOfflineFallback<T>(signal: AbortSignal | undefined, online: (signal: AbortSignal) => Promise<T>, offline: () => Promise<T | null>): Promise<T> {
  const controller = new AbortController();
  const abort = function abort() { controller.abort(); };
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  let timedOut = false;
  const timeout = setTimeout(function requestTimeout() {
    timedOut = true;
    abort();
  }, 30000);
  try {
    return await online(controller.signal);
  } catch (cause) {
    if (signal?.aborted) throw cause;
    let local: T | null = null;
    try {
      local = await offline();
    } catch (error) {
      console.warn("Unable to read installed offline package:", error);
    }
    if (signal?.aborted) throw cause;
    if (local !== null) return local;
    if (timedOut) {
      throw new Error("The Backend did not respond within 30 seconds. Check the API address in Settings, then retry.");
    }
    if (cause instanceof Error && /fetch failed|network request failed|networkerror|request has been canceled/i.test(cause.message)) {
      throw new Error("Unable to connect to the Backend. Check the API address in Settings, then retry.");
    }
    throw cause;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export async function getPublicPois(signal?: AbortSignal): Promise<PublicPoiPage> {
  return withOfflineFallback(signal, getOnlinePois, async function local() {
    const items = await getLocalPois(await getApiBaseUrl());
    if (items.length === 0) return null;
    return { items, total: items.length };
  });
}

export async function getPublicPoi(poiId: string, signal?: AbortSignal): Promise<PublicPoi> {
  return withOfflineFallback(signal, function online(s) { return getOnlinePoi(poiId, s); }, async function local() {
    const pois = await getLocalPois(await getApiBaseUrl());
    for (const poi of pois) {
      if (poi.id === poiId) {
        return poi;
      }
    }
    return null;
  });
}

export async function getPublicPoiNarration(poiId: string, languageCode: string, signal?: AbortSignal): Promise<PublicPoiNarration> {
  return withOfflineFallback(signal, function online(s) { return getOnlinePoiNarration(poiId, languageCode, s); }, async function local() {
    return getLocalNarrationWithLanguageFallback(
      await getApiBaseUrl(),
      poiId,
      languageCode,
    );
  });
}
