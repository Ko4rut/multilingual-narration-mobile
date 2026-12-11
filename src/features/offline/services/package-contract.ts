/** Kiểm tra dữ liệu JSON từ Backend trước khi sử dụng ID, tọa độ hoặc URL tải file. */
import type { PackageManifest, PublishedPackage } from "../types/packages";

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Invalid offline response");
  return value as Record<string, unknown>;
}
function string(value: unknown): value is string { return typeof value === "string" && value.length > 0; }
function positive(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value > 0; }
function hash(value: unknown): value is string { return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value); }
function url(value: unknown): value is string {
  if (!string(value)) return false;
  try { const parsed = new URL(value); return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password; } catch { return false; }
}
function numberIn(value: unknown, min: number, max: number): boolean {
  return string(value) && value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
}

export function parsePublishedPackage(raw: unknown): PublishedPackage {
  const p = object(raw);
  if (!string(p.id) || !string(p.package_key) || !string(p.package_name) ||
      !positive(p.package_version) || p.schema_version !== 1 ||
      !string(p.region_id) || !string(p.language_id) || (p.category_id !== null && !string(p.category_id)) ||
      !url(p.package_url) || !hash(p.package_checksum_sha256) || p.package_status !== "PUBLISHED" ||
      (p.poi_count !== undefined && !(typeof p.poi_count === "number" && Number.isSafeInteger(p.poi_count) && p.poi_count >= 0)) ||
      (p.total_size !== null && !(typeof p.total_size === "number" && Number.isSafeInteger(p.total_size) && p.total_size >= 0))) {
    throw new Error("Invalid or unsupported published package");
  }
  // Metadata mở rộng là tùy chọn để tương thích với gói đã tải từ API cũ.
  if (p.included_categories !== undefined) {
    if (!Array.isArray(p.included_categories)) {
      throw new Error("Invalid package categories");
    }
    for (const rawCategory of p.included_categories) {
      const category = object(rawCategory);
      if (!string(category.id) || !string(category.name)) {
        throw new Error("Invalid package categories");
      }
    }
  }
  for (const name of [p.region_name, p.language_name]) {
    if (name !== undefined && name !== null && !string(name)) throw new Error("Invalid package label");
  }
  let poiCount = 0;
  if (typeof p.poi_count === "number") {
    poiCount = p.poi_count;
  }
  return {
    ...p,
    // Metadata đã lưu từ API cũ chưa có poi_count; manifest vẫn cung cấp số thật sau khi tải.
    poi_count: poiCount,
  } as unknown as PublishedPackage;
}

export function parseManifest(raw: unknown, record: PublishedPackage): PackageManifest {
  const m = object(raw);
  if (m.schema_version !== record.schema_version || m.package_version !== record.package_version ||
      m.package_key !== record.package_key || !string(m.region_code) || !string(m.language_code) ||
      (m.category_code !== null && !string(m.category_code)) || !Array.isArray(m.items)) {
    throw new Error("Manifest does not match the published package");
  }
  if ((record.category_id === null) !== (m.category_code === null)) throw new Error("Manifest scope mismatch");
  // Set phát hiện POI hoặc content trùng mà không cần vòng lặp lồng nhau.
  const pois = new Set<string>();
  const contents = new Set<string>();
  for (const rawItem of m.items) {
    const i = object(rawItem);
    const a = object(i.audio);
    if (!string(i.poi_id) || !string(i.poi_name) || typeof i.poi_location !== "string" ||
        !numberIn(i.latitude,-90,90) || !numberIn(i.longitude,-180,180) ||
        !numberIn(i.trigger_radius_meter,0,Number.MAX_SAFE_INTEGER) ||
        !string(i.content_id) || !positive(i.content_version) ||
        typeof i.narration_title !== "string" || typeof i.narration_script !== "string" ||
        !url(a.url) || !hash(a.sha256) || !positive(a.size) || !string(a.mime_type) ||
        typeof a.duration_sec !== "number" || !Number.isFinite(a.duration_sec) || a.duration_sec <= 0 ||
        pois.has(i.poi_id) || contents.has(i.content_id)) throw new Error("Invalid or duplicate manifest item");
    if (i.image !== null) {
      const img = object(i.image);
      if (!url(img.url) || (img.sha256 !== null && !hash(img.sha256))) throw new Error("Invalid image reference");
    }
    if (i.categories !== undefined) {
      if (!Array.isArray(i.categories)) throw new Error("Invalid manifest POI categories");
      const categoryIds = new Set<string>();
      for (const rawCategory of i.categories) {
        const category = object(rawCategory);
        if (!string(category.category_id) || !string(category.category_name) ||
            !string(category.category_code) || categoryIds.has(category.category_id)) {
          throw new Error("Invalid manifest POI category");
        }
        categoryIds.add(category.category_id);
      }
    }
    pois.add(i.poi_id);
    contents.add(i.content_id);
  }
  return m as unknown as PackageManifest;
}
