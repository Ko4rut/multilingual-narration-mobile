/** Tự động mở trang thuyết minh Explore khi thiết bị đi vào vùng trigger của POI. */
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";

import { useUserLocation } from "@/hooks/use-user-location";
import { AUTOMATIC_NARRATION_ROUTE_SOURCE } from "@/features/poi-detail/constants/poi-detail-route";
import { getPublicPois, type PublicPoi } from "@/services/public-pois.api";
import { calculateDistanceMeters } from "@/utils/geo-distance";

import {
  AUTOMATIC_NARRATION_ALERT_DURATION_MILLISECONDS,
  NARRATION_ENTRY_DEBOUNCE_MILLISECONDS,
  NARRATION_EXIT_HYSTERESIS_METERS,
  NARRATION_MAXIMUM_GPS_ACCURACY_METERS,
  NARRATION_POI_COOLDOWN_MILLISECONDS,
} from "../constants/automatic-narration";

type PendingTrigger = {
  poiId: string;
  timeout: ReturnType<typeof setTimeout>;
};

/** Chọn POI mới đi vào gần nhất và bỏ qua các POI vẫn đang ở trong vùng. */
function findNearestEnteredPoi(
  pois: PublicPoi[],
  latitude: number,
  longitude: number,
  previousInside: Set<string>,
  nextInside: Set<string>,
): PublicPoi | null {
  let nearest: PublicPoi | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const poi of pois) {
    const distance = calculateDistanceMeters(
      { latitude, longitude },
      { latitude: poi.latitude, longitude: poi.longitude },
    );
    const wasInside = previousInside.has(poi.id);
    let boundary = poi.triggerRadiusMeters;
    if (wasInside) {
      boundary += NARRATION_EXIT_HYSTERESIS_METERS;
    }

    if (distance > boundary) {
      continue;
    }

    nextInside.add(poi.id);
    if (!wasInside && distance < nearestDistance) {
      nearest = poi;
      nearestDistance = distance;
    }
  }

  return nearest;
}

/**
 * Theo dõi GPS trong foreground và điều hướng tới player khi vào vùng.
 * POI chỉ kích hoạt lại sau khi thiết bị đã ra ngoài vùng có hysteresis.
 */
export function useAutomaticNarrationTrigger(enabled: boolean): string | null {
  const router = useRouter();
  const {
    errorMessage: locationErrorMessage,
    location,
    permission,
    servicesEnabled,
  } = useUserLocation(enabled);
  const [pois, setPois] = useState<PublicPoi[]>([]);
  const [poiErrorMessage, setPoiErrorMessage] = useState<string | null>(null);
  const previousInsideRef = useRef<Set<string>>(new Set());
  const pendingTriggerRef = useRef<PendingTrigger | null>(null);
  const cooldownByPoiRef = useRef<Map<string, number>>(new Map());

  useEffect(function loadTriggerPois() {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();

    void getPublicPois(controller.signal)
      .then(function storePois(page) {
        if (!controller.signal.aborted) {
          setPois(page.items);
          setPoiErrorMessage(null);
        }
      })
      .catch(function reportTriggerLoadFailure(cause: unknown) {
        if (!controller.signal.aborted) {
          console.warn("Unable to prepare automatic narration triggers.", cause);
          setPoiErrorMessage(
            "Automatic narration is unavailable. Check your connection or download an offline package.",
          );
        }
      });

    return function cancelTriggerPoiRequest() {
      controller.abort();
    };
  }, [enabled]);

  useEffect(function releasePendingTriggerOnUnmount() {
    return function cancelPendingTrigger() {
      if (pendingTriggerRef.current !== null) {
        clearTimeout(pendingTriggerRef.current.timeout);
        pendingTriggerRef.current = null;
      }
    };
  }, []);

  useEffect(function dismissPoiErrorAfterDelay() {
    if (poiErrorMessage === null) {
      return;
    }

    const timeout = setTimeout(function dismissPoiError() {
      setPoiErrorMessage(null);
    }, AUTOMATIC_NARRATION_ALERT_DURATION_MILLISECONDS);

    return function cancelPoiErrorDismissal() {
      clearTimeout(timeout);
    };
  }, [poiErrorMessage]);

  useEffect(function cancelPendingTriggerWhenDisabled() {
    if (enabled) {
      return;
    }
    if (pendingTriggerRef.current !== null) {
      clearTimeout(pendingTriggerRef.current.timeout);
      pendingTriggerRef.current = null;
    }
    previousInsideRef.current.clear();
  }, [enabled]);

  useEffect(function detectTriggerEntry() {
    if (!enabled || location === null || pois.length === 0) {
      return;
    }

    // Bỏ qua mẫu GPS không có độ chính xác hoặc sai số quá lớn.
    const accuracy = location.coords.accuracy;
    if (
      accuracy === null ||
      accuracy > NARRATION_MAXIMUM_GPS_ACCURACY_METERS
    ) {
      return;
    }

    const nextInside = new Set<string>();
    const nearestEntered = findNearestEnteredPoi(
      pois,
      location.coords.latitude,
      location.coords.longitude,
      previousInsideRef.current,
      nextInside,
    );
    previousInsideRef.current = nextInside;

    const pending = pendingTriggerRef.current;
    if (pending !== null && !nextInside.has(pending.poiId)) {
      clearTimeout(pending.timeout);
      pendingTriggerRef.current = null;
    }

    if (nearestEntered === null) {
      return;
    }

    const cooldownUntil = cooldownByPoiRef.current.get(nearestEntered.id) ?? 0;
    if (Date.now() < cooldownUntil) {
      return;
    }

    if (pendingTriggerRef.current !== null) {
      clearTimeout(pendingTriggerRef.current.timeout);
    }

    const poiId = nearestEntered.id;
    const timeout = setTimeout(function confirmStableEntry() {
      pendingTriggerRef.current = null;

      // Timer chỉ kích hoạt nếu các mẫu GPS tiếp theo vẫn xác nhận ở trong vùng.
      if (!previousInsideRef.current.has(poiId)) {
        return;
      }

      const latestCooldownUntil = cooldownByPoiRef.current.get(poiId) ?? 0;
      if (Date.now() < latestCooldownUntil) {
        return;
      }

      cooldownByPoiRef.current.set(
        poiId,
        Date.now() + NARRATION_POI_COOLDOWN_MILLISECONDS,
      );
      router.push({
        pathname: "/poi/[id]",
        params: {
          id: poiId,
          narrationSource: AUTOMATIC_NARRATION_ROUTE_SOURCE,
        },
      });
    }, NARRATION_ENTRY_DEBOUNCE_MILLISECONDS);

    pendingTriggerRef.current = { poiId, timeout };
  }, [enabled, location, pois, router]);

  if (!enabled) {
    return null;
  }
  if (
    permission !== null &&
    permission !== Location.PermissionStatus.GRANTED
  ) {
    return "Allow location access to use automatic narration.";
  }
  if (servicesEnabled === false) {
    return "Turn on device location to use automatic narration.";
  }
  if (locationErrorMessage !== null) {
    return locationErrorMessage;
  }
  return poiErrorMessage;
}
