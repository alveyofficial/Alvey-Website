/** Renders the default gallery view from actual Daily participant media. */

import type { Participant } from "../video/types";
import { VideoTile } from "./VideoTile";

interface VideoGridProps {
  participants: Participant[];
  subtitles: Record<string, string>;
  viewerRole?: "tutor" | "student";
}

function galleryClass(count: number) {
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2";
  if (count <= 4) return "grid-cols-2";
  if (count <= 6) return "grid-cols-2 lg:grid-cols-3";
  return "grid-cols-2 md:grid-cols-3 xl:grid-cols-4";
}

export function VideoGrid({ participants, subtitles, viewerRole }: VideoGridProps) {
  if (participants.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 text-center text-sm text-muted-foreground">
        Waiting for classroom participants to join…
      </div>
    );
  }

  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-auto p-0.5 sm:p-1">
      <div
        className={`mx-auto grid min-h-full min-w-0 w-full content-center items-center gap-2 sm:gap-3 ${galleryClass(participants.length)}`}
        role="region"
        aria-label="Video gallery"
      >
        {participants.map((participant) => {
          const roleLabel = viewerRole
            ? participant.isLocal
              ? viewerRole === "tutor"
                ? "Tutor"
                : "Student"
              : participants.length === 2
                ? viewerRole === "tutor"
                  ? "Student"
                  : "Tutor"
                : undefined
            : undefined;

          return (
            <VideoTile
              key={participant.id}
              participant={participant}
              subtitle={subtitles[participant.id]}
              roleLabel={roleLabel}
            />
          );
        })}
      </div>
    </div>
  );
}
