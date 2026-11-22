/** Microphone, camera, and leave controls for the classroom. */

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { LoaderCircle, Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import type { ConnectionState } from "../video/types";

interface ControlBarProps {
  isMicEnabled: boolean;
  isCameraEnabled: boolean;
  connectionState: ConnectionState;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onLeave: () => void;
}

export function ControlBar({
  isMicEnabled,
  isCameraEnabled,
  connectionState,
  onToggleMic,
  onToggleCamera,
  onLeave,
}: ControlBarProps) {
  const isConnecting = connectionState === "connecting";
  const isConnected = connectionState === "connected";
  const micLabel = isMicEnabled ? "Mute microphone" : "Unmute microphone";
  const cameraLabel = isCameraEnabled ? "Turn camera off" : "Turn camera on";

  return (
    <TooltipProvider delayDuration={500}>
      <div
        className="flex min-h-11 items-center justify-center gap-2 sm:gap-3"
        role="toolbar"
        aria-label="Meeting controls"
      >
        {isConnecting && (
          <span
            className="mr-1 flex items-center gap-1.5 text-xs text-muted-foreground sm:mr-3"
            aria-live="polite"
          >
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span className="hidden sm:inline">Connecting</span>
          </span>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant={isMicEnabled ? "secondary" : "destructive"}
              size="icon"
              disabled={!isConnected}
              onClick={onToggleMic}
              aria-label={micLabel}
              aria-pressed={!isMicEnabled}
              className="h-11 w-11 sm:w-auto sm:min-w-28 sm:gap-2 sm:px-3"
            >
              {isMicEnabled ? (
                <Mic className="h-5 w-5" aria-hidden="true" />
              ) : (
                <MicOff className="h-5 w-5" aria-hidden="true" />
              )}
              <span className="hidden text-xs sm:inline">
                {isMicEnabled ? "Mute" : "Unmute"}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{micLabel}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant={isCameraEnabled ? "secondary" : "destructive"}
              size="icon"
              disabled={!isConnected}
              onClick={onToggleCamera}
              aria-label={cameraLabel}
              aria-pressed={!isCameraEnabled}
              className="h-11 w-11 sm:w-auto sm:min-w-28 sm:gap-2 sm:px-3"
            >
              {isCameraEnabled ? (
                <Video className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VideoOff className="h-5 w-5" aria-hidden="true" />
              )}
              <span className="hidden text-xs sm:inline">
                {isCameraEnabled ? "Stop video" : "Start video"}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{cameraLabel}</TooltipContent>
        </Tooltip>

        <span className="mx-1 h-6 w-px bg-border sm:mx-2" aria-hidden="true" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="icon"
              onClick={onLeave}
              aria-label="Leave session"
              className="h-11 w-11 sm:w-auto sm:gap-2 sm:px-3"
            >
              <PhoneOff className="h-5 w-5" aria-hidden="true" />
              <span className="hidden text-xs sm:inline">Leave</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Leave session</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
