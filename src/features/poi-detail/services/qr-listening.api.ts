/**
 * Save a QR listening session only after expo-audio reports actual playback.
 * Backend POST /api/v1/listening/qr-scans is idempotent by listening event ID.
 */
import { getApiBaseUrl } from "@/services/api-base-url";
import { createListeningEventIdentity } from "@/services/listening-event-identity";

export type QrListeningAck = {
  id: string;
  result: "CREATED" | "UPDATED" | "UNCHANGED";
};

type QrListeningStart = {
  qrCode: string;
  poiContentId: string;
};

export async function recordQrListeningStart({
  qrCode,
  poiContentId,
}: QrListeningStart): Promise<QrListeningAck> {
  // Luồng QR 08 — scanned_at lấy thời điểm bắt đầu phát. Mỗi lượt có ID riêng,
  // còn installation_id được dùng lại trên cùng bản cài ứng dụng.
  const now = new Date();
  const identity = await createListeningEventIdentity(now);
  const event = {
    id: identity.id,
    installation_id: identity.installationId,
    qr_code: qrCode,
    poi_content_id: poiContentId,
    scanned_at: now.toISOString(),
  };

  const apiBaseUrl = await getApiBaseUrl();
  const response = await fetch(apiBaseUrl + "/api/v1/listening/qr-scans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error("HTTP " + response.status + ": " + detail);
  }

  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== "object" ||
    !("id" in body) ||
    !("result" in body) ||
    typeof body.id !== "string" ||
    (body.result !== "CREATED" && body.result !== "UPDATED" && body.result !== "UNCHANGED")
  ) {
    throw new Error("Invalid listening acknowledgment from backend");
  }

  return { id: body.id, result: body.result };
}
