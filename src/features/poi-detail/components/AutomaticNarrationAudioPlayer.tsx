/** Gắn listening analytics AUTO_LOCATION vào player thuyết minh dùng chung. */
import { useCallback } from "react";

import { recordAutomaticListeningStart } from "../services/automatic-listening.api";
import { NarrationAudioPlayer } from "./NarrationAudioPlayer";

type AutomaticNarrationAudioPlayerProps = {
  poiId: string;
  contentId: string;
  audioUrl: string;
  durationSeconds: number;
};

export function AutomaticNarrationAudioPlayer({
  poiId,
  contentId,
  audioUrl,
  durationSeconds,
}: AutomaticNarrationAudioPlayerProps) {
  const handlePlaybackStarted = useCallback(
    function recordListening(): void {
      // Analytics là best-effort và không được ngắt audio khi API lỗi.
      void recordAutomaticListeningStart({ poiId, poiContentId: contentId })
        .then(function reportSavedEvent(ack) {
          if (__DEV__) {
            console.log("[AUTO LISTENING] saved", ack.id, ack.result);
          }
        })
        .catch(function reportListeningFailure(cause: unknown) {
          console.warn(
            "[AUTO LISTENING] could not save listening session:",
            cause,
          );
        });
    },
    [contentId, poiId],
  );

  return (
    <NarrationAudioPlayer
      audioUrl={audioUrl}
      durationSeconds={durationSeconds}
      onPlaybackStarted={handlePlaybackStarted}
    />
  );
}
