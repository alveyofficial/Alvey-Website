import { useEffect, useState } from "react";
import {
  collection,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { db } from "@/integrations/firebase/client";

export function useLiveTranscript(sessionId: string | null) {
  const [subtitles, setSubtitles] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setSubtitles({});
      setError(null);
      return;
    }

    const transcriptQuery = query(
      collection(db, "sessions", sessionId, "transcript"),
      orderBy("sequence", "asc"),
      limitToLast(100),
    );

    return onSnapshot(
      transcriptQuery,
      (snapshot) => {
        const latest: Record<string, string> = {};

        for (const item of snapshot.docs) {
          const data = item.data();
          const participantId = data.participantId;
          const text = data.text;

          if (
            typeof participantId === "string" &&
            participantId.length > 0 &&
            typeof text === "string" &&
            text.trim()
          ) {
            latest[participantId] = text.trim();
          }
        }

        setSubtitles(latest);
        setError(null);
      },
      (err) => {
        console.error("Live transcript listener failed:", err);
        setError("Live subtitles are temporarily unavailable.");
      },
    );
  }, [sessionId]);

  return { subtitles, error };
}
