import type { PublishedPackage } from "../types/packages";
export type DownloadStatus = "available" | "installed" | "update";
export type PackageFilters = { query: string; region: string; language: string; category: string; status: string; version: string };
export const EMPTY_FILTERS: PackageFilters = { query: "", region: "", language: "", category: "", status: "", version: "" };
export function matchesPackage(record: PublishedPackage, status: DownloadStatus, filters: PackageFilters): boolean {
  const q = filters.query.trim().toLocaleLowerCase();
  const search = [record.package_name, record.package_key, record.region_name, record.language_name,
    ...(record.included_categories ?? []).map(c => c.name)].filter(Boolean).join(" ").toLocaleLowerCase();
  return (!q || search.includes(q)) &&
    (!filters.region || record.region_id === filters.region) &&
    (!filters.language || record.language_id === filters.language) &&
    (!filters.category || (record.included_categories ?? []).some(c => c.id === filters.category)) &&
    (!filters.status || status === filters.status) &&
    (!filters.version || String(record.package_version) === filters.version);
}
export function packageOptions(records: PublishedPackage[]) {
  const regions = new Map<string,string>(), languages = new Map<string,string>(), categories = new Map<string,string>(), versions = new Set<number>();
  for (const p of records) {
    if (p.region_name || !regions.has(p.region_id)) regions.set(p.region_id, p.region_name || p.region_id);
    if (p.language_name || !languages.has(p.language_id)) languages.set(p.language_id, p.language_name || p.language_id);
    for (const c of p.included_categories ?? []) categories.set(c.id,c.name);
    versions.add(p.package_version);
  }
  function options(values: Map<string,string>) {
    return Array.from(values, ([value,label]) => ({value,label})).sort((a,b) => a.label.localeCompare(b.label));
  }
  return { regions: options(regions), languages: options(languages), categories: options(categories),
    versions: Array.from(versions).sort((a,b)=>b-a).map(v=>({value:String(v),label:"v"+v})) };
}
