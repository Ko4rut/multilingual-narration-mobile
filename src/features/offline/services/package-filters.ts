/** Lọc danh sách hiển thị, không thay đổi thành phần hoặc phiên bản của Package. */
import type { InstalledPackage, PublishedPackage } from "../types/packages";

export type DownloadStatus = "available" | "installed" | "update";
export interface PackageFilters {
  query: string;
  region: string;
  language: string;
  category: string;
  status: string;
  version: string;
}
export interface FilterOption {
  value: string;
  label: string;
}
export const EMPTY_FILTERS: PackageFilters = {
  query: "",
  region: "",
  language: "",
  category: "",
  status: "",
  version: "",
};

/** Category khớp khi ít nhất một POI trong gói thuộc danh mục đã chọn. */
export function matchesPackage(record: PublishedPackage, status: DownloadStatus, filters: PackageFilters): boolean {
  if (filters.region && record.region_id !== filters.region) {
    return false;
  }
  if (filters.language && record.language_id !== filters.language) {
    return false;
  }
  if (filters.status && status !== filters.status) {
    return false;
  }
  if (filters.version && String(record.package_version) !== filters.version) {
    return false;
  }

  const categories = record.included_categories ?? [];
  if (filters.category) {
    let matched = false;
    for (const category of categories) {
      if (category.id === filters.category) {
        matched = true;
        break;
      }
    }
    if (!matched) {
      return false;
    }
  }

  const query = filters.query.trim().toLocaleLowerCase();
  if (query.length === 0) {
    return true;
  }
  const searchFields = [record.package_name, record.package_key, record.region_name, record.language_name];
  for (const category of categories) {
    searchFields.push(category.name);
  }
  for (const field of searchFields) {
    if (field && field.toLocaleLowerCase().includes(query)) {
      return true;
    }
  }
  return false;
}

function sortedOptions(values: Map<string, string>): FilterOption[] {
  const options: FilterOption[] = [];
  for (const [value, label] of values) {
    options.push({ value, label });
  }
  return options.sort(function compareLabels(first, second) {
    return first.label.localeCompare(second.label);
  });
}

/**
 * Chỉ tạo lựa chọn khi Backend cung cấp tên thật.
 * ID dùng làm khóa lọc, tuyệt đối không dùng làm nhãn hiển thị.
 * Gói cũ thiếu tên vẫn có thể tải/xóa, nhưng không sinh option giả.
 */
function addNamedOption(values: Map<string, string>, id: string, name: string | null | undefined): void {
  if (typeof name !== "string") {
    return;
  }

  const label = name.trim();
  if (label.length === 0) {
    return;
  }

  // Catalog được đưa vào trước dữ liệu local; giữ tên hợp lệ đầu tiên.
  if (!values.has(id)) {
    values.set(id, label);
  }
}

/** Sinh lựa chọn từ dữ liệu thật; Map/Set loại bỏ các ID và phiên bản trùng nhau. */
export function packageOptions(records: PublishedPackage[]) {
  const regions = new Map<string, string>();
  const languages = new Map<string, string>();
  const categories = new Map<string, string>();
  const versions = new Set<number>();

  for (const record of records) {
    addNamedOption(regions, record.region_id, record.region_name);
    addNamedOption(languages, record.language_id, record.language_name);

    for (const category of record.included_categories ?? []) {
      addNamedOption(categories, category.id, category.name);
    }
    versions.add(record.package_version);
  }

  const versionOptions: FilterOption[] = [];
  const sortedVersions = Array.from(versions).sort(function newest(first, second) {
    return second - first;
  });
  for (const version of sortedVersions) {
    versionOptions.push({ value: String(version), label: "v" + version });
  }
  return {
    regions: sortedOptions(regions),
    languages: sortedOptions(languages),
    categories: sortedOptions(categories),
    versions: versionOptions,
  };
}

export interface InstalledPackageRow {
  installed: InstalledPackage;
  update: PublishedPackage | null;
}

/** So sánh cả checksum để nhận biết bản phát hành lại cùng số phiên bản. */
export function needsUpdate(installed: PublishedPackage, remote: PublishedPackage): boolean {
  if (remote.package_version > installed.package_version) {
    return true;
  }
  if (remote.package_version === installed.package_version) {
    return remote.package_checksum_sha256 !== installed.package_checksum_sha256;
  }
  return false;
}

/** Lập chỉ mục một lần, tránh tìm tuyến tính lặp lại trong từng card. */
export function buildPackageView(
  installed: InstalledPackage[],
  catalog: { origin: string; packages: PublishedPackage[] } | null,
  filters: PackageFilters,
) {
  const records: PublishedPackage[] = [];
  const installedRows: InstalledPackageRow[] = [];
  const availableRows: PublishedPackage[] = [];
  const remoteById = new Map<string, PublishedPackage>();
  const installedIds = new Set<string>();
  let totalBytes = 0;
  let availableCount = 0;

  if (catalog !== null) {
    for (const remote of catalog.packages) {
      remoteById.set(remote.id, remote);
      records.push(remote);
    }
  }

  for (const pkg of installed) {
    totalBytes += pkg.installedBytes;
    let metadata = pkg.record;
    let update: PublishedPackage | null = null;
    let status: DownloadStatus = "installed";

    // Chỉ đối chiếu với cùng Backend; không trộn dữ liệu giữa hai máy chủ.
    if (catalog !== null && pkg.origin === catalog.origin) {
      installedIds.add(pkg.record.id);
      const remote = remoteById.get(pkg.record.id);
      if (remote !== undefined) {
        if (needsUpdate(pkg.record, remote)) {
          update = remote;
          status = "update";
        } else if (remote.package_version === pkg.record.package_version &&
                   remote.package_checksum_sha256 === pkg.record.package_checksum_sha256) {
          // Không gán Category của phiên bản mới cho dữ liệu cũ đã tải.
          metadata = {
            ...pkg.record,
            region_name: remote.region_name ?? pkg.record.region_name,
            language_name: remote.language_name ?? pkg.record.language_name,
            included_categories: remote.included_categories ?? pkg.record.included_categories,
          };
        }
      }
    }

    records.push(metadata);
    if (matchesPackage(metadata, status, filters)) {
      installedRows.push({ installed: pkg, update });
    }
  }

  if (catalog !== null) {
    for (const record of catalog.packages) {
      if (installedIds.has(record.id)) {
        continue;
      }
      availableCount += 1;
      if (matchesPackage(record, "available", filters)) {
        availableRows.push(record);
      }
    }
  }

  return { records, installedRows, availableRows, totalBytes, availableCount };
}
