export interface PublishedPackage {
  id: string;
  package_key: string;
  package_name: string;
  package_version: number;
  schema_version: number;
  region_id: string;
  language_id: string;
  category_id: string | null;
  package_url: string;
  package_checksum_sha256: string;
  package_status: "PUBLISHED";
  poi_count: number;
  total_size: number | null;
  region_name?: string | null;
  language_name?: string | null;
  included_categories?: { id: string; name: string }[];
}

export interface ManifestCategory {
  category_id: string;
  category_name: string;
  category_code: string;
}

export interface ManifestItem {
  poi_id: string;
  poi_name: string;
  poi_location: string;
  latitude: string;
  longitude: string;
  trigger_radius_meter: string;
  content_id: string;
  content_version: number;
  narration_title: string;
  narration_script: string;
  categories?: ManifestCategory[];
  audio: { url: string; size: number; mime_type: string; duration_sec: number; sha256: string };
  image: { url: string; sha256: string | null } | null;
}

export interface PackageManifest {
  schema_version: number;
  package_key: string;
  package_version: number;
  region_code: string;
  language_code: string;
  category_code: string | null;
  items: ManifestItem[];
}

export interface InstalledPackage {
  origin: string;
  record: PublishedPackage;
  manifest: PackageManifest;
  directoryUri: string;
  installedBytes: number;
}
