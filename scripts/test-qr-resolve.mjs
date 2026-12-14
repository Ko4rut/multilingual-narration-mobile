import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileFunction } from "node:vm";
import ts from "typescript";

import { normalizeBackendAssetUrl } from "../src/services/backend-asset-url.ts";

const apiBaseUrl = "https://narration.example.test";
const poiId = "poi-010126-a1b2c3d4";
const qrCode = `mnr://pois/${poiId}`;
const qrRequest = { qr_code: qrCode, language_code: "vi" };
const localPoi = { id: poiId, name: "Văn Miếu" };
const cachedNarration = {
  contentId: "cached-content-vi",
  title: "Giới thiệu Văn Miếu đã tải",
  languageCode: "vi",
  isFallback: false,
  audioUrl: "file:///offline/van-mieu-vi.mp3",
  durationSeconds: 58,
};
const onlineResponse = {
  poi: { id: poiId, poi_name: "Văn Miếu", poi_status: "ACTIVE" },
  narration: {
    content_id: "content-vi",
    narration_title: "Giới thiệu Văn Miếu",
    language_code: "vi",
    requested_language_code: "vi",
    is_fallback: false,
    audio: {
      audio_url: "http://localhost:8000/api/v1/assets/audio/van-mieu.mp3",
      audio_duration_sec: 60,
      audio_source_type: "RECORD",
    },
  },
};

// Load the real resolver in Node with substitutes for the Expo-backed imports.
const sourcePath = new URL("../src/features/qr-scan/services/qr-scan.api.ts", import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const loadQrService = compileFunction(
  outputText,
  ["exports", "require", "fetch", "setTimeout", "clearTimeout"],
  { filename: fileURLToPath(sourcePath) },
);

function createResolver({
  fetchResponse = async () => Response.json(onlineResponse),
  localPois = [],
  localNarration = null,
  scheduleTimeout = setTimeout,
  cancelTimeout = clearTimeout,
} = {}) {
  const fetchApi = mock.fn(fetchResponse);
  const getApiBaseUrl = mock.fn(async () => apiBaseUrl);
  const getLocalPois = mock.fn(async () => localPois);
  const getLocalNarrationWithLanguageFallback = mock.fn(async () => localNarration);
  const dependencies = new Map([
    ["@/services/api-base-url", { getApiBaseUrl, normalizeBackendAssetUrl }],
    [
      "@/features/offline/services/offline-packages",
      { getLocalPois, getLocalNarrationWithLanguageFallback },
    ],
  ]);
  const exports = {};
  loadQrService(exports, function requireDependency(specifier) {
    assert.ok(dependencies.has(specifier), `Unexpected resolver import: ${specifier}`);
    return dependencies.get(specifier);
  }, fetchApi, scheduleTimeout, cancelTimeout);
  return {
    resolveQrAudio: exports.resolveQrAudio,
    fetchApi,
    getApiBaseUrl,
    getLocalPois,
    getLocalNarrationWithLanguageFallback,
  };
}

test("QR resolve posts trimmed QR and lowercase language to the public endpoint", async () => {
  const { resolveQrAudio, fetchApi } = createResolver();

  await resolveQrAudio(
    { qr_code: `  ${qrCode}  `, language_code: " VI " },
    new AbortController().signal,
  );

  assert.equal(fetchApi.mock.callCount(), 1);
  const [url, options] = fetchApi.mock.calls[0].arguments;
  assert.equal(url, `${apiBaseUrl}/api/v1/pois/qr/resolve`);
  assert.equal(options.method, "POST");
  assert.deepEqual(options.headers, { "Content-Type": "application/json" });
  assert.deepEqual(JSON.parse(options.body), qrRequest);
});

test("QR resolve rejects an empty QR or invalid language before network setup", async () => {
  const { resolveQrAudio, fetchApi, getApiBaseUrl } = createResolver();
  const { signal } = new AbortController();

  await assert.rejects(
    resolveQrAudio({ ...qrRequest, qr_code: " \t " }, signal),
    /Camera chưa nhận được nội dung mã QR/,
  );

  for (const language_code of ["v", "v1", "vier"]) {
    await assert.rejects(
      resolveQrAudio({ ...qrRequest, language_code }, signal),
      /Mã ngôn ngữ phải gồm 2 hoặc 3 chữ cái/,
    );
  }

  assert.equal(getApiBaseUrl.mock.callCount(), 0);
  assert.equal(fetchApi.mock.callCount(), 0);
});

test("QR resolve maps online POI, narration, and audio to the player data", async () => {
  const { resolveQrAudio } = createResolver();

  const audio = await resolveQrAudio(qrRequest, new AbortController().signal);

  assert.deepEqual(audio, {
    qrCode,
    poiId,
    poiName: "Văn Miếu",
    contentId: "content-vi",
    narrationTitle: "Giới thiệu Văn Miếu",
    languageCode: "vi",
    requestedLanguageCode: "vi",
    isFallback: false,
    audioUrl: `${apiBaseUrl}/api/v1/assets/audio/van-mieu.mp3`,
    durationSeconds: 60,
  });
});

test("QR resolve rejects a successful response without an audio asset", async () => {
  const { resolveQrAudio } = createResolver({
    fetchResponse: async () => Response.json({
      ...onlineResponse,
      narration: { ...onlineResponse.narration, audio: null },
    }),
  });

  await assert.rejects(
    resolveQrAudio(qrRequest, new AbortController().signal),
    /Response QR thiếu audio đã xuất bản/,
  );
});

test("QR resolve rejects audio durations that are negative or not numeric", async () => {
  const cases = [
    { duration: -1, message: /Thời lượng âm thanh từ backend không hợp lệ/ },
    { duration: "60", message: /Thông tin file âm thanh từ backend không hợp lệ/ },
  ];

  for (const { duration, message } of cases) {
    const { resolveQrAudio } = createResolver({
      fetchResponse: async () => Response.json({
        ...onlineResponse,
        narration: {
          ...onlineResponse.narration,
          audio: { ...onlineResponse.narration.audio, audio_duration_sec: duration },
        },
      }),
    });

    await assert.rejects(resolveQrAudio(qrRequest, new AbortController().signal), message);
  }
});

test("QR resolve does not read the offline cache for an invalid QR or inactive POI", async () => {
  const cases = [
    { status: 422, detail: "Invalid POI QR code", message: /Mã QR không hợp lệ/ },
    { status: 404, detail: "Active POI not found", message: /Không tìm thấy POI đang hoạt động/ },
  ];

  for (const { status, detail, message } of cases) {
    const { resolveQrAudio, getLocalPois } = createResolver({
      fetchResponse: async () => Response.json({ detail }, { status }),
      localPois: [localPoi],
    });

    await assert.rejects(resolveQrAudio(qrRequest, new AbortController().signal), message);
    assert.equal(getLocalPois.mock.callCount(), 0);
  }
});

test("QR resolve reads cached audio when an active POI lacks published online audio", async () => {
  const { resolveQrAudio, getLocalPois, getLocalNarrationWithLanguageFallback } = createResolver({
    fetchResponse: async () => Response.json(
      { detail: "No published narration with usable audio is available" },
      { status: 404 },
    ),
    localPois: [localPoi],
    localNarration: cachedNarration,
  });

  const audio = await resolveQrAudio(qrRequest, new AbortController().signal);

  assert.deepEqual(getLocalPois.mock.calls.map(({ arguments: args }) => args), [[apiBaseUrl]]);
  assert.deepEqual(
    getLocalNarrationWithLanguageFallback.mock.calls.map(({ arguments: args }) => args),
    [[apiBaseUrl, poiId, "vi"]],
  );
  assert.equal(audio.contentId, cachedNarration.contentId);
  assert.equal(audio.audioUrl, cachedNarration.audioUrl);
});

test("QR resolve uses the offline cache after a network failure", async () => {
  const { resolveQrAudio, getLocalPois } = createResolver({
    fetchResponse: async () => { throw new TypeError("Network request failed"); },
    localPois: [localPoi],
    localNarration: cachedNarration,
  });

  const audio = await resolveQrAudio(qrRequest, new AbortController().signal);

  assert.equal(getLocalPois.mock.callCount(), 1);
  assert.equal(audio.audioUrl, cachedNarration.audioUrl);
});

test("QR resolve aborts a timed-out fetch and uses the offline cache", async () => {
  const timeoutHandle = Symbol("timeout handle");
  const scheduleTimeout = mock.fn(() => timeoutHandle);
  const cancelTimeout = mock.fn();
  const { resolveQrAudio } = createResolver({
    fetchResponse: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      const [expire] = scheduleTimeout.mock.calls[0].arguments;
      expire();
    }),
    localPois: [localPoi],
    localNarration: cachedNarration,
    scheduleTimeout,
    cancelTimeout,
  });

  const audio = await resolveQrAudio(qrRequest, new AbortController().signal);

  assert.equal(scheduleTimeout.mock.callCount(), 1);
  assert.equal(scheduleTimeout.mock.calls[0].arguments[1], 15_000);
  assert.equal(cancelTimeout.mock.callCount(), 1);
  assert.deepEqual(cancelTimeout.mock.calls[0].arguments, [timeoutHandle]);
  assert.equal(audio.audioUrl, cachedNarration.audioUrl);
});

test("QR resolve reports when the offline package has no matching POI", async () => {
  const { resolveQrAudio, getLocalNarrationWithLanguageFallback } = createResolver({
    fetchResponse: async () => new Response(null, { status: 503 }),
    localPois: [{ id: "poi-010126-e5f6a7b8", name: "Another POI" }],
  });

  await assert.rejects(
    resolveQrAudio(qrRequest, new AbortController().signal),
    /POI này chưa có trong gói offline/,
  );
  assert.equal(getLocalNarrationWithLanguageFallback.mock.callCount(), 0);
});

test("QR resolve reports when the offline POI has no suitable narration", async () => {
  const { resolveQrAudio, getLocalNarrationWithLanguageFallback } = createResolver({
    fetchResponse: async () => new Response(null, { status: 503 }),
    localPois: [localPoi],
  });

  await assert.rejects(
    resolveQrAudio(qrRequest, new AbortController().signal),
    /chưa tải narration offline phù hợp/,
  );
  assert.equal(getLocalNarrationWithLanguageFallback.mock.callCount(), 1);
});

test("QR resolve preserves the requested and played languages from the online response", async () => {
  const { resolveQrAudio } = createResolver({
    fetchResponse: async () => Response.json({
      ...onlineResponse,
      narration: {
        ...onlineResponse.narration,
        language_code: "en",
        requested_language_code: "ko",
        is_fallback: true,
      },
    }),
  });

  const audio = await resolveQrAudio(
    { ...qrRequest, language_code: "ko" },
    new AbortController().signal,
  );

  assert.equal(audio.languageCode, "en");
  assert.equal(audio.requestedLanguageCode, "ko");
  assert.equal(audio.isFallback, true);
});

test("QR resolve asks the cache for the selected language and preserves its fallback", async () => {
  const { resolveQrAudio, getLocalNarrationWithLanguageFallback } = createResolver({
    fetchResponse: async () => new Response(null, { status: 503 }),
    localPois: [localPoi],
    localNarration: { ...cachedNarration, languageCode: "en", isFallback: true },
  });

  const audio = await resolveQrAudio(
    { ...qrRequest, language_code: " KO " },
    new AbortController().signal,
  );

  assert.deepEqual(getLocalNarrationWithLanguageFallback.mock.calls[0].arguments, [
    apiBaseUrl, poiId, "ko",
  ]);
  assert.equal(audio.languageCode, "en");
  assert.equal(audio.requestedLanguageCode, "ko");
  assert.equal(audio.isFallback, true);
});

test("QR resolve aborts the online request without reading the cache on caller cancellation", async () => {
  const caller = new AbortController();
  let fetchAbortReason;
  const { resolveQrAudio, fetchApi, getLocalPois } = createResolver({
    fetchResponse: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => {
        fetchAbortReason = signal.reason;
        reject(fetchAbortReason);
      }, { once: true });
      caller.abort();
    }),
    localPois: [localPoi],
    localNarration: cachedNarration,
  });

  await assert.rejects(
    resolveQrAudio(qrRequest, caller.signal),
    (error) => error === fetchAbortReason && error.name === "AbortError",
  );
  assert.equal(fetchApi.mock.callCount(), 1);
  assert.equal(getLocalPois.mock.callCount(), 0);
});
