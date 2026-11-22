import { useCallback, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/integrations/firebase/client";

export interface ClassChatMessage {
  id: string;
  text: string;
  senderUid: string;
  senderRole: "tutor" | "student";
  createdAt: Date;
}

export function useClassChat(
  sessionId: string | null,
  userId: string | null,
  role: "tutor" | "student",
) {
  const [messages, setMessages] = useState<ClassChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId || !userId) {
      setMessages([]);
      return;
    }

    const messagesQuery = query(
      collection(db, "sessions", sessionId, "chat_messages"),
      orderBy("createdAt", "asc"),
    );

    return onSnapshot(
      messagesQuery,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((item) => {
            const data = item.data();
            return {
              id: item.id,
              text: data.text as string,
              senderUid: data.senderUid as string,
              senderRole: data.senderRole as "tutor" | "student",
              createdAt: data.createdAt?.toDate?.() ?? new Date(),
            };
          }),
        );
        setError(null);
      },
      (err) => {
        console.error("Class chat listener failed:", err);
        setError("Couldn't load chat messages.");
      },
    );
  }, [sessionId, userId]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();

      if (!sessionId || !userId || !trimmed) return;
      if (trimmed.length > 1000) {
        throw new Error("Messages must be 1000 characters or fewer.");
      }

      await addDoc(
        collection(db, "sessions", sessionId, "chat_messages"),
        {
          text: trimmed,
          senderUid: userId,
          senderRole: role,
          createdAt: serverTimestamp(),
        },
      );
    },
    [sessionId, userId, role],
  );

  return { messages, sendMessage, error };
}
