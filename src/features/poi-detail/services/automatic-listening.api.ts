/** Ghi một lượt nghe bắt đầu bởi Auto Narration sau khi audio thực sự phát. */
import { getApiBaseUrl } from "@/services/api-base-url";
import { createListeningEventIdentity } from "@/services/listening-event-identity";

export type AutomaticListeningAck = {
  id: string;
  result: "CREATED" | "UPDATED" | "UNCHANGED";
};

type AutomaticListeningStart = {
  poiId: string;
  poiContentId: string;
};

function isAutomaticListeningAck(value: unknown): value is AutomaticListeningAck {
  if (value === null || typeof value !== "object") {
    return false;
  }
  if (!("id" in value) || typeof value.id !== "string") {
    return false;
  }
  if (!("result" in value)) {
    return false;
  }
  return (
    value.result === "CREATED" ||
    value.result === "UPDATED" ||
    value.result === "UNCHANGED"
  );
}

export async function recordAutomaticListeningStart({
  poiId,
  poiContentId,
}: AutomaticListeningStart): Promise<AutomaticListeningAck> {
  const now = new Date();
  const identity = await createListeningEventIdentity(now);
  const apiBaseUrl = await getApiBaseUrl();
  const response = await fetch(apiBaseUrl + "/api/v1/listening/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: identity.id,
      installation_id: identity.installationId,
      poi_id: poiId,
      poi_content_id: poiContentId,
      trigger_type: "AUTO_LOCATION",
      started_at: now.toISOString(),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error("HTTP " + response.status + ": " + detail);
  }

  const body: unknown = await response.json();
  if (!isAutomaticListeningAck(body)) {
    throw new Error("Invalid listening acknowledgment from backend");
  }
  return body;
}
