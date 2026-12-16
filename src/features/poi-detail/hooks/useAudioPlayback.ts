/**
 * Quản lý phát audio thuyết minh của POI Detail và các nguồn điều hướng.
 *
 * Mỗi lần mở kết quả QR sẽ có một player riêng. useAudioPlayer tự giải phóng
 * player khi component unmount, tránh phát chồng sau khi chọn "Quét mã khác".
 *
 * Hook chỉ phụ trách audio native và vòng đời màn hình, không gọi API Resolve.
 */
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioStatus,
} from "expo-audio";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";

export interface AudioPlaybackController {
  status: AudioStatus;
  errorMessage: string | null;
  pausePlayback: () => void;
  resumePlayback: () => Promise<void>;
  replayPlayback: () => Promise<void>;
}

export function useAudioPlayback(
  audioUrl: string,
  onPlaybackStarted: () => void,
): AudioPlaybackController {
  // Nguồn âm thanh có thể là URL online hoặc đường dẫn tệp trong gói offline.
  const player = useAudioPlayer(audioUrl, {
    updateInterval: 500,
    downloadFirst: false,
  });

  const status = useAudioPlayerStatus(player);
  const isFocused = useIsFocused();
  const autoPlayRequestedRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [playbackSequence, setPlaybackSequence] = useState(0);
  const lastReportedSequenceRef = useRef<number>(-1);

  useEffect(function startAudioAfterLoadEffect() {
    // Luồng QR 07 — Chỉ tự phát khi âm thanh đã tải và màn hình vẫn đang mở.
    if (!status.isLoaded) {
      return;
    }

    // Không phát âm thanh khi người dùng đã rời màn hình hiện tại.
    if (!isFocused) {
      return;
    }

    // Chỉ tự phát một lần sau khi quét. Pause thủ công không kích hoạt auto-play.
    if (autoPlayRequestedRef.current) {
      return;
    }

    autoPlayRequestedRef.current = true;
    let effectActive = true;

    async function startPlayback(): Promise<void> {
      try {
        // Bật âm thanh trong silent mode (iOS) và không yêu cầu phát nền.
        // Thiết lập session trước khi gọi play để tránh mất tiếng trên iPhone.
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          interruptionMode: "doNotMix",
        });

        if (!effectActive) {
          return;
        }

        player.play();
      } catch (cause) {
        if (!effectActive) {
          return;
        }

        if (cause instanceof Error) {
          setErrorMessage("Unable to start audio automatically: " + cause.message);
        } else {
          setErrorMessage("Unable to start audio automatically on this device.");
        }
      }
    }

    void startPlayback();

    return function cancelPendingAutoplay(): void {
      // Tránh gọi play sau khi người dùng quét lại hoặc chuyển tab.
      effectActive = false;
    };
  }, [isFocused, player, status.isLoaded]);

  useEffect(function pauseWhenLeavingScreenEffect() {
    if (isFocused) {
      return;
    }

    // Tabs của Expo Router có thể vẫn giữ component mounted khi chuyển tab.
    // Tạm dừng rõ ràng thay vì để audio tiếp tục phát ngoài màn hình QR.
    player.pause();
  }, [isFocused, player]);

  // Luồng QR 08 — Đợi player xác nhận đang phát rồi mới báo một lần cho mỗi lượt.
  // Tạm dừng rồi tiếp tục giữ nguyên lượt. Phát lại từ đầu tạo lượt mới.
  useEffect(function reportActualPlaybackStartEffect() {
    if (!isFocused || !status.playing) {
      return;
    }
    if (lastReportedSequenceRef.current === playbackSequence) {
      return;
    }
    lastReportedSequenceRef.current = playbackSequence;
    onPlaybackStarted();
  }, [isFocused, status.playing, playbackSequence, onPlaybackStarted]);

  function pausePlayback(): void {
    player.pause();
  }

  async function resumePlayback(): Promise<void> {
    try {
      setErrorMessage(null);

      if (!status.isLoaded) {
        throw new Error("Audio is still loading.");
      }

      // Nếu bài đã kết thúc, nhấn Phát sẽ phát lại từ đầu.
      if (
        status.didJustFinish ||
        (status.duration > 0 && status.currentTime >= status.duration)
      ) {
        await player.seekTo(0);
        setPlaybackSequence(function incrementSequence(previous) {
          return previous + 1;
        });
      }

      player.play();
    } catch (cause) {
      if (cause instanceof Error) {
        setErrorMessage("Unable to resume playback: " + cause.message);
      } else {
        setErrorMessage("Unable to resume audio playback.");
      }
    }
  }

  async function replayPlayback(): Promise<void> {
    try {
      setErrorMessage(null);

      if (!status.isLoaded) {
        throw new Error("Audio is still loading.");
      }

      await player.seekTo(0);
      setPlaybackSequence(function incrementSequence(previous) {
        return previous + 1;
      });
      player.play();
    } catch (cause) {
      if (cause instanceof Error) {
        setErrorMessage("Unable to replay audio: " + cause.message);
      } else {
        setErrorMessage("Unable to replay audio.");
      }
    }
  }

  return {
    status,
    errorMessage,
    pausePlayback,
    resumePlayback,
    replayPlayback,
  };
}
