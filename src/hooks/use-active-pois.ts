/** Tải danh sách POI ACTIVE và tính khoảng cách từ vị trí thiết bị. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";

import {
  getActivePoi,
  getPublishedPoiNarration,
  getActivePois,
  type ActivePoi,
  type PublishedPoiNarration,
} from "@/services/active-pois.api";
import { calculateDistanceMeters } from "@/utils/geo-distance";

type Coordinate = { latitude: number; longitude: number } | null;

function calculatePoiDistance(from: Coordinate, poi: ActivePoi): number | null {
  if (from === null) {
    return null;
  }
  return calculateDistanceMeters(from, poi);
}

/**
 * Đưa POI gần người dùng lên trước; POI chưa có khoảng cách nằm cuối.
 * Khi hai POI có cùng khoảng cách, tên được dùng để giữ thứ tự ổn định.
 */
function compareByNearest(first: ActivePoi, second: ActivePoi): number {
  if (first.distanceMeters === null && second.distanceMeters === null) {
    return first.name.localeCompare(second.name, "en");
  }
  if (first.distanceMeters === null) {
    return 1;
  }
  if (second.distanceMeters === null) {
    return -1;
  }
  if (first.distanceMeters === second.distanceMeters) {
    return first.name.localeCompare(second.name, "en");
  }
  return first.distanceMeters - second.distanceMeters;
}

export function useActivePois(currentLocation: Coordinate) {
  const [pois, setPois] = useState<ActivePoi[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [requestVersion, setRequestVersion] = useState(0);

  const reload = useCallback(function reload(): void {
    setRequestVersion(function next(version) {
      return version + 1;
    });
  }, []);

  useFocusEffect(useCallback(function loadPois() {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage(null);

    void getActivePois(controller.signal)
      .then(function applyPois(page) {
        if (!controller.signal.aborted) setPois(page.items);
      })
      .catch(function handlePoiError(cause: unknown) {
        if (controller.signal.aborted) {
          return;
        }
        if (cause instanceof Error) {
          setErrorMessage(cause.message);
        } else {
          setErrorMessage("Unable to load points of interest.");
        }
      })
      .finally(function finishLoading() {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return function cancelPoiRequest() {
      controller.abort();
    };
  }, [requestVersion]));

  // Tính và sắp xếp theo GPS hiện tại, không gọi lại API khi tọa độ thay đổi.
  const poisWithDistance = useMemo(function calculateDistances() {
    const result: ActivePoi[] = [];
    for (const poi of pois) {
      result.push({ ...poi, distanceMeters: calculatePoiDistance(currentLocation, poi) });
    }
    return result.sort(compareByNearest);
  }, [currentLocation, pois]);

  return { pois: poisWithDistance, errorMessage, isLoading, reload };
}

/** Tải một POI ACTIVE cho màn hình chi tiết. */
export function useActivePoi(poiId: string) {
  const [poi, setPoi] = useState<ActivePoi | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(function loadPoi() {
    const controller = new AbortController();
    setPoi(null);
    setErrorMessage(null);
    setIsLoading(true);

    void getActivePoi(poiId, controller.signal)
      .then(function applyPoi(value) { if (!controller.signal.aborted) setPoi(value); })
      .catch(function handlePoiError(cause: unknown) {
        if (!controller.signal.aborted) {
          if (cause instanceof Error) {
            setErrorMessage(cause.message);
          } else {
            setErrorMessage("Unable to load this place.");
          }
        }
      })
      .finally(function finishLoading() {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return function cancelPoiRequest() {
      controller.abort();
    };
  }, [poiId]);

  return { poi, errorMessage, isLoading };
}

/** Tải narration đã publish theo ngôn ngữ đang chọn trong Settings. */
export function usePublishedPoiNarration(poiId: string, languageCode: string) {
  const [narration, setNarration] = useState<PublishedPoiNarration | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(function loadNarration() {
    const controller = new AbortController();
    setNarration(null);
    setErrorMessage(null);
    setIsLoading(true);

    void getPublishedPoiNarration(poiId, languageCode, controller.signal)
      .then(function applyNarration(value) { if (!controller.signal.aborted) setNarration(value); })
      .catch(function handleNarrationError(cause: unknown) {
        if (!controller.signal.aborted) {
          if (cause instanceof Error) {
            setErrorMessage(cause.message);
          } else {
            setErrorMessage("Unable to load the published narration.");
          }
        }
      })
      .finally(function finishLoading() {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return function cancelNarrationRequest() {
      controller.abort();
    };
  }, [languageCode, poiId]);

  return { narration, errorMessage, isLoading };
}
