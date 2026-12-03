/** Quản lý query và danh sách POI đã lọc cho map bottom sheet. */
import { useMemo, useState } from "react";

import type { PointOfInterest } from "../types/map.types";

/** Chuẩn hóa query và lọc POI theo tên, không phân biệt chữ hoa/chữ thường. */
function filterPoisByName(pois: PointOfInterest[], searchQuery: string) {
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("en");

  if (!normalizedQuery) {
    return pois;
  }

  return pois.filter(function matchesPoiName(poi) {
    return poi.name.toLocaleLowerCase("en").includes(normalizedQuery);
  });
}

/** Quản lý nội dung ô tìm kiếm và danh sách POI đã lọc cho bottom sheet. */
export function useMapPoiSearch(pois: PointOfInterest[]) {
  const [searchQuery, setSearchQuery] = useState("");
  const filteredPois = useMemo(function filterCurrentPois() {
    return filterPoisByName(pois, searchQuery);
  }, [pois, searchQuery]);

  /** Xóa query để khôi phục toàn bộ danh sách POI. */
  function clearSearch() {
    setSearchQuery("");
  }

  return {
    clearSearch,
    filteredPois,
    searchQuery,
    setSearchQuery,
  };
}
