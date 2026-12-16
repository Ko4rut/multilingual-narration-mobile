/** Gắn analytics QR vào player audio dùng chung. */
import { useCallback } from "react";

import { NarrationAudioPlayer } from "./NarrationAudioPlayer";
import {
  recordQrListeningStart,
  type QrListeningAck,
} from "../services/qr-listening.api";

interface QrAudioPlayerProps {
  qrCode: string;
  contentId: string;
  audioUrl: string;
  durationSeconds: number;
}

function logSavedListening(ack: QrListeningAck): void {
  if (__DEV__) {
    console.log("[QR LISTENING] saved", ack.id, ack.result);
  }
}

function warnListeningFailure(error: unknown): void {
  console.warn("[QR LISTENING] could not save listening session:", error);
}

export function QrAudioPlayer({
  qrCode,
  contentId,
  audioUrl,
  durationSeconds,
}: QrAudioPlayerProps) {
  const handlePlaybackStarted = useCallback(function recordListening(): void {
    // Luồng QR 08 — Gửi sự kiện trong khi audio tiếp tục phát.
    // Nếu gửi lỗi, chỉ ghi cảnh báo. Hiện chưa có hàng đợi gửi lại.
    void recordQrListeningStart({ qrCode, poiContentId: contentId })
      .then(logSavedListening)
      .catch(warnListeningFailure);
  }, [contentId, qrCode]);

  return (
    <NarrationAudioPlayer
      audioUrl={audioUrl}
      durationSeconds={durationSeconds}
      onPlaybackStarted={handlePlaybackStarted}
    />
  );
}
