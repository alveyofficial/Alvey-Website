/** A single Daily participant tile, including their live media tracks. */

import { useEffect, useRef } from "react";
import { MicOff } from "lucide-react";
import type { Participant } from "../video/types";

interface VideoTileProps {
  participant: Participant;
  subtitle?: string;
  roleLabel?: string;
}

export function VideoTile({ participant, subtitle, roleLabel }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const element = videoRef.current;
    const track = participant.videoTrack.track;
    if (!element || !track) return;

    element.srcObject = new MediaStream([track]);
    return () => {
      element.srcObject = null;
    };
  }, [participant.videoTrack.track]);

  useEffect(() => {
    const element = audioRef.current;
    if (!element) return;

    const track = participant.audioTrack.track;
    if (participant.isLocal || !participant.audioTrack.isEnabled || !track) {
      element.pause();
      element.srcObject = null;
      return;
    }

    element.srcObject = new MediaStream([track]);
    element.play().catch((error) => {
      console.warn(`Could not play audio for ${participant.displayName}:`, error);
    });

    return () => {
      element.pause();
      element.srcObject = null;
    };
  }, [
    participant.audioTrack.track,
    participant.audioTrack.isEnabled,
    participant.isLocal,
    participant.displayName,
  ]);

  const hasVideo =
    participant.videoTrack.isEnabled && participant.videoTrack.track !== null;
  const visibleSubtitle = subtitle?.trim();

  return (
    <div
      className={`relative isolate box-border aspect-video min-w-0 overflow-hidden rounded-md border bg-muted ${
        participant.isSpeaking
          ? "border-2 border-primary"
          : "border-border"
      }`}
      aria-label={`${participant.displayName}${participant.isSpeaking ? ", active speaker" : ""}`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={participant.isLocal}
        className={`h-full w-full object-cover ${hasVideo ? "block" : "hidden"}`}
        aria-label={`Video feed for ${participant.displayName}`}
      />
      <audio ref={audioRef} autoPlay playsInline className="sr-only" />

      {!hasVideo && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground"
          aria-label={`${participant.displayName} has camera off`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-xl font-semibold uppercase text-secondary-foreground sm:h-16 sm:w-16 sm:text-2xl">
            {participant.displayName.slice(0, 1) || "?"}
          </span>
          <span className="max-w-[80%] truncate text-sm font-medium text-foreground">
            {participant.displayName}
          </span>
        </div>
      )}

      <div className="absolute inset-x-0 top-0 z-10 flex min-h-10 min-w-0 items-center gap-2 border-b border-border/70 bg-background/90 px-3 py-2 text-foreground">
        <span className="min-w-0 flex-1 truncate text-xs font-medium sm:text-sm">
          {participant.displayName}
          {participant.isLocal ? " · You" : ""}
        </span>
        {roleLabel && (
          <span className="shrink-0 border-l border-border pl-2 text-[10px] text-muted-foreground sm:text-xs">
            {roleLabel}
          </span>
        )}
        {participant.isSpeaking && (
          <span className="shrink-0 text-[10px] font-medium text-primary sm:text-xs">
            Speaking
          </span>
        )}
        {!participant.audioTrack.isEnabled && (
          <MicOff
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-label="Microphone muted"
          />
        )}
      </div>

      {visibleSubtitle && (
        <div
          className="absolute bottom-2 left-1/2 z-10 max-h-[38%] max-w-[90%] -translate-x-1/2 overflow-y-auto break-words whitespace-pre-wrap rounded-md border border-border/70 bg-background/90 px-3 py-2 text-center text-sm leading-snug text-foreground shadow-sm"
          aria-live="polite"
          aria-label={`Latest transcript from ${participant.displayName}`}
        >
          {visibleSubtitle}
        </div>
      )}
    </div>
  );
}
