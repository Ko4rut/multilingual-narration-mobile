/** Quản lý tải, xác minh và lưu gói thuyết minh trong thư mục tài liệu của ứng dụng. */
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { getApiBaseUrl, normalizeBackendAssetUrl } from "@/services/api-base-url";
import type { ActivePoi, PublishedPoiNarration } from "@/services/active-pois.api";
import type { InstalledPackage, ManifestItem, PublishedPackage } from "../types/packages";
import { parseManifest, parsePublishedPackage } from "./package-contract";
import { Sha256 } from "./sha256";

const CHUNK = 64 * 1024;
const MAX_MANIFEST_BYTES = 8 * 1024 * 1024;
let mutationInProgress = false;

function root(): Directory {
  return new Directory(Paths.document, "narration-packages");
}
function sourceKey(origin: string, id: string): string {
  // Mã hóa origin và ID trước khi băm để tạo tên thư mục an toàn.
  const value = encodeURIComponent(origin) + ":" + encodeURIComponent(id);
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    bytes[index] = value.charCodeAt(index);
  }
  return new Sha256().update(bytes).digest();
}
function installName(origin: string, p: PublishedPackage): string {
  return sourceKey(origin, p.id) + "-" + p.package_version + "-" + p.package_checksum_sha256.toLowerCase();
}
function audioName(i: number, item: ManifestItem): string {
  const mime = item.audio.mime_type.toLowerCase();
  let extension = "mp3";
  if (mime.includes("mp4") || mime.includes("aac") || mime.includes("m4a")) extension = "m4a";
  if (mime.includes("wav")) extension = "wav";
  if (mime.includes("ogg")) extension = "ogg";
  return "audio-" + i + "." + extension;
}
function imageName(index: number): string {
  return "image-" + index + ".jpg";
}

/** Băm theo từng khối nhỏ để không nạp toàn bộ audio vào RAM. */
async function hashFile(file: File): Promise<string> {
  const hash = new Sha256();
  const handle = file.open(FileMode.ReadOnly);
  try {
    let remaining = file.size;
    let chunks = 0;
    while (remaining > 0) {
      const bytes = handle.readBytes(Math.min(CHUNK, remaining));
      if (bytes.length === 0 || bytes.length > remaining) throw new Error("Unexpected end of offline file");
      hash.update(bytes);
      remaining -= bytes.length;
      chunks++;
      if (chunks % 16 === 0) await new Promise<void>(function yieldToUi(resolve) { setTimeout(resolve, 0); });
    }
    return hash.digest();
  } finally { handle.close(); }
}

/** Tải một tài nguyên, kiểm tra kích thước và checksum nếu có. */
async function download(url: string, origin: string, target: File, checksum: string | null, expectedSize?: number): Promise<void> {
  const resolved = normalizeBackendAssetUrl(url, origin);
  try {
    await File.downloadFileAsync(resolved, target);
  } catch (cause) {
    console.warn("Failed offline resource:", new URL(resolved).origin + new URL(resolved).pathname, cause);
    throw new Error("Unable to download a resource from " + new URL(resolved).hostname + ". Check the connection and publication URL, then try again.");
  }
  if (!target.exists || target.size <= 0 || (expectedSize !== undefined && target.size !== expectedSize)) throw new Error("The downloaded resource is incomplete.");
  if (checksum !== null && (await hashFile(target)) !== checksum.toLowerCase()) throw new Error("The downloaded resource does not match its SHA-256 checksum.");
}

/** Đọc đầy đủ catalog phân trang, không chỉ trang đầu tiên. */
export async function getPublishedPackages(): Promise<{ origin: string; packages: PublishedPackage[] }> {
  const origin = await getApiBaseUrl();
  const packages = new Map<string, PublishedPackage>();
  let offset = 0;
  const controller = new AbortController();
  const timer = setTimeout(function timeout() { controller.abort(); }, 20000);
  try {
    while (true) {
      const response = await fetch(origin + "/api/v1/offline/packages?limit=100&offset=" + offset, { signal: controller.signal });
      if (!response.ok) throw new Error("Unable to load the package catalog (HTTP " + response.status + ")");
      const page = await response.json();
      if (!Array.isArray(page.items) || !Number.isSafeInteger(page.total) || page.total < 0) throw new Error("Invalid package page");
      for (const item of page.items) {
        // Bỏ qua scope Category cũ: Mobile chỉ tải gói theo khu vực và ngôn ngữ.
        if (item.category_id !== null || item.schema_version !== 1) continue;
        const p = parsePublishedPackage(item);
        packages.set(p.id, p);
      }
      offset += page.items.length;
      if (offset >= page.total) break;
      if (page.items.length === 0) throw new Error("Incomplete package catalog");
    }
    return { origin, packages: Array.from(packages.values()) };
  } finally { clearTimeout(timer); }
}

/** Chỉ trả về gói có manifest, metadata và tất cả file cần thiết. */
async function readInstall(directory: Directory): Promise<InstalledPackage | null> {
  try {
    const metadata = new File(directory, "installed.json");
    const manifestFile = new File(directory, "manifest.json");
    if (!metadata.exists || !manifestFile.exists) return null;
    const raw = JSON.parse(await metadata.text());
    if (typeof raw.origin !== "string") return null;
    const record = parsePublishedPackage(raw.record);
    if (directory.name !== installName(raw.origin, record)) return null;
    const manifest = parseManifest(JSON.parse(await manifestFile.text()), record);
    let installedBytes = metadata.size + manifestFile.size;
    for (let i = 0; i < manifest.items.length; i++) {
      const item = manifest.items[i];
      const audio = new File(directory, audioName(i, item));
      if (!audio.exists || audio.size !== item.audio.size) return null;
      installedBytes += audio.size;
      if (item.image !== null) {
        const image = new File(directory, imageName(i));
        if (!image.exists || image.size <= 0) return null;
        installedBytes += image.size;
      }
    }
    return { origin: raw.origin, record, manifest, directoryUri: directory.uri, installedBytes };
  } catch { return null; }
}

async function allInstalls(): Promise<InstalledPackage[]> {
  if (Platform.OS === "web") return [];
  const directory = root();
  if (!directory.exists) return [];
  const result: InstalledPackage[] = [];
  for (const entry of directory.list()) {
    if (!(entry instanceof Directory) || entry.name.endsWith(".partial")) continue;
    const installed = await readInstall(entry);
    if (installed !== null) result.push(installed);
  }
  return result;
}
export async function listInstalledPackages(): Promise<InstalledPackage[]> {
  const latest = new Map<string, InstalledPackage>();
  for (const p of await allInstalls()) {
    const key = sourceKey(p.origin, p.record.id);
    const previous = latest.get(key);
    if (!previous || previous.record.package_version < p.record.package_version) latest.set(key, p);
  }
  return Array.from(latest.values());
}

/** Tuần tự hóa việc cài đặt, xác minh từng tài nguyên trước khi công bố gói local. */
export async function installPackage(origin: string, record: PublishedPackage, progress: (done: number, total: number) => void): Promise<void> {
  if (Platform.OS === "web") throw new Error("Offline downloads require a native app");
  if (mutationInProgress) throw new Error("Another offline operation is in progress");
  mutationInProgress = true;
  try {
    const directory = root();
    directory.create({ idempotent: true, intermediates: true });
    const name = installName(origin, record);
    const destination = new Directory(directory, name);
    if (destination.exists && await readInstall(destination)) return;
    // Tải vào thư mục tạm; giữ bản đã cài cho đến khi bản mới được xác minh.
    const stage = new Directory(directory, name + ".partial");
    if (stage.exists) stage.delete();
    stage.create();
    try {
      progress(0, 1);
      const manifestFile = new File(stage, "manifest.json");
      await download(record.package_url, origin, manifestFile, record.package_checksum_sha256);
      if (manifestFile.size > MAX_MANIFEST_BYTES) throw new Error("Offline manifest is too large");
      const manifest = parseManifest(JSON.parse(await manifestFile.text()), record);
      // Một manifest, một audio cho mỗi POI và một ảnh nếu có.
      let total = 1;
      for (const item of manifest.items) {
        total += 1;
        if (item.image !== null) {
          total += 1;
        }
      }
      let done = 1;
      progress(done, total);
      for (let i = 0; i < manifest.items.length; i++) {
        const item = manifest.items[i];
        await download(item.audio.url, origin, new File(stage, audioName(i,item)), item.audio.sha256, item.audio.size);
        progress(++done, total);
        if (item.image !== null) {
          await download(item.image.url, origin, new File(stage, imageName(i)), item.image.sha256);
          progress(++done, total);
        }
      }
      const metadata = new File(stage, "installed.json");
      metadata.create();
      metadata.write(JSON.stringify({ origin, record }));
      if (destination.exists) destination.delete();
      await stage.move(destination);
      if (!await readInstall(destination)) throw new Error("Unable to verify local package installation");
      // Chỉ dọn bản cũ sau khi bản mới đã được cài và kiểm tra.
      for (const old of await allInstalls()) {
        if (old.origin === origin && old.record.id === record.id && old.directoryUri !== destination.uri &&
            old.record.package_version <= record.package_version) {
          try { new Directory(old.directoryUri).delete(); } catch { /* Có thể dọn lại khi người dùng xóa gói. */ }
        }
      }
    } finally {
      // move() đổi URI của stage; dùng đường dẫn tạm ban đầu khi dọn file.
      const unfinished = new Directory(directory, name + ".partial");
      if (unfinished.exists) unfinished.delete();
    }
  } finally { mutationInProgress = false; }
}

export async function removeInstalledPackage(pkg: InstalledPackage): Promise<void> {
  if (mutationInProgress) throw new Error("Another offline operation is in progress");
  mutationInProgress = true;
  try {
    for (const p of await allInstalls()) {
      if (p.origin === pkg.origin && p.record.id === pkg.record.id) new Directory(p.directoryUri).delete();
    }
  } finally { mutationInProgress = false; }
}

async function localPackages(origin: string): Promise<InstalledPackage[]> {
  const packages = await listInstalledPackages();
  const matching: InstalledPackage[] = [];
  for (const pkg of packages) {
    if (pkg.origin === origin) {
      matching.push(pkg);
    }
  }
  return matching.sort(function newest(first, second) {
    return second.record.package_version - first.record.package_version;
  });
}

function mapLocalPoi(p: InstalledPackage, item: ManifestItem, index: number): ActivePoi {
  let imageUrl = "";
  if (item.image !== null) imageUrl = new File(p.directoryUri, imageName(index)).uri;
  const categories: string[] = [];
  for (const category of item.categories ?? []) {
    if (!categories.includes(category.category_name)) {
      categories.push(category.category_name);
    }
  }
  return { id: item.poi_id, name: item.poi_name, description: item.poi_location, imageUrl,
    latitude: Number(item.latitude), longitude: Number(item.longitude), categories,
    distanceMeters: null, qrCode: "", triggerRadiusMeters: Number(item.trigger_radius_meter) };
}
/** Một POI có thể nằm trong nhiều gói ngôn ngữ; chỉ hiển thị một lần. */
export async function getLocalPois(origin: string): Promise<ActivePoi[]> {
  const result = new Map<string, ActivePoi>();
  for (const p of await localPackages(origin)) {
    for (let index = 0; index < p.manifest.items.length; index += 1) {
      const item = p.manifest.items[index];
      if (!result.has(item.poi_id)) {
        result.set(item.poi_id, mapLocalPoi(p, item, index));
      }
    }
  }
  return Array.from(result.values());
}
/** Đọc narration đúng ngôn ngữ từ package đã tải. */
export async function getLocalNarration(origin: string, poiId: string, languageCode: string): Promise<PublishedPoiNarration | null> {
  for (const p of await localPackages(origin)) {
    if (p.manifest.language_code.toLowerCase() !== languageCode.toLowerCase()) continue;
    let index = -1;
    for (let itemIndex = 0; itemIndex < p.manifest.items.length; itemIndex += 1) {
      if (p.manifest.items[itemIndex].poi_id === poiId) {
        index = itemIndex;
        break;
      }
    }
    if (index < 0) {
      continue;
    }
    const item = p.manifest.items[index];
    return { contentId: item.content_id, title: item.narration_title, script: item.narration_script,
      languageCode: p.manifest.language_code, requestedLanguageCode: languageCode, isFallback: false,
      audioUrl: new File(p.directoryUri, audioName(index,item)).uri, durationSeconds: item.audio.duration_sec };
  }
  return null;
}

// Luồng QR 05 — Tìm trong gói đã tải theo ngôn ngữ yêu cầu, sau đó thử tiếng Anh.
// Nếu cả hai đều thiếu, màn hình quét sẽ báo lỗi và cho phép quét lại.
export async function getLocalNarrationWithLanguageFallback(
  origin: string,
  poiId: string,
  requestedLanguageCode: string,
): Promise<PublishedPoiNarration | null> {
  const requested = requestedLanguageCode.trim().toLowerCase();
  const exactNarration = await getLocalNarration(origin, poiId, requested);
  if (exactNarration !== null) {
    return exactNarration;
  }
  if (requested === "en") {
    return null;
  }

  const englishNarration = await getLocalNarration(origin, poiId, "en");
  if (englishNarration === null) {
    return null;
  }
  return {
    ...englishNarration,
    requestedLanguageCode: requested,
    isFallback: true,
  };
}
