/** Đọc danh sách ngôn ngữ được backend công bố cho ứng dụng mobile. */
import { getApiBaseUrl } from "@/services/api-base-url";

import type { LanguageOption } from "../types/settings.types";

type LanguageResponse = {
  id?: unknown;
  language_code?: unknown;
  language_name?: unknown;
  language_status?: unknown;
};

function parseLanguage(value: LanguageResponse): LanguageOption {
  if (
    typeof value.id !== "string" ||
    typeof value.language_code !== "string" ||
    typeof value.language_name !== "string" ||
    value.language_status !== "SUPPORTED"
  ) {
    throw new Error("The language catalog returned invalid data.");
  }

  return {
    id: value.id,
    code: value.language_code.toLowerCase(),
    label: value.language_name,
  };
}

export async function getSupportedLanguages(signal?: AbortSignal): Promise<LanguageOption[]> {
  const baseUrl = await getApiBaseUrl();
  const controller = new AbortController();
  const abortFromCaller = function abortFromCaller() { controller.abort(); };
  signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeout = setTimeout(function timeout() { controller.abort(); }, 10000);
  let response: Response;

  try {
    response = await fetch(baseUrl + "/api/v1/catalog/languages", { signal: controller.signal });
  } catch (cause) {
    if (controller.signal.aborted && !signal?.aborted) {
      throw new Error("Loading supported languages timed out.");
    }
    throw cause;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromCaller);
  }

  if (!response.ok) {
    throw new Error("Unable to load supported languages (HTTP " + response.status + ").");
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("The language catalog returned invalid data.");
  }

  return payload.map(function parse(item) {
    return parseLanguage(item as LanguageResponse);
  });
}
