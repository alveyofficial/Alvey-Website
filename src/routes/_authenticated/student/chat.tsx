import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useState, useRef, useCallback } from "react";
import { MessageSquare, Send, Paperclip, X, Download } from "lucide-react";
import { EmptyState, LoadingSpinner, Avatar, ErrorState } from "@/components/portal-shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { DataStore } from "@/lib/data-store";
import { firebase, getCurrentUser, db } from "@/integrations/firebase/client";
import { maskSensitiveContent } from "@/lib/safety-mask";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";

export const Route = createFileRoute("/_authenticated/student/chat")({
  validateSearch: (search: Record<string, unknown>) => ({
    tutorId: typeof search.tutorId === "string" ? search.tutorId : undefined,
  }),
  component: StudentChat,
});

function messageDate(value: any): Date | null {
  try {
    const date = value?.toDate instanceof Function ? value.toDate() : value instanceof Date ? value : (typeof value === "string" || typeof value === "number" ? new Date(value) : null);
    return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
  } catch { return null; }
}

function StudentChat() {
  const { tutorId: deepLinkTutorId } = useSearch({ from: "/_authenticated/student/chat" });
  const [studentId, setStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [messageError, setMessageError] = useState(false);
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [text, setText] = useState("");
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeConvRef = useRef<any>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const convUnsubRef = useRef<(() => void) | null>(null);

  const downloadAttachment = async (fileId: string, fileName: string) => {
    try {
      const blob = await DataStore.getChatAttachmentBlob(fileId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName || "attachment";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error("Could not download this attachment."); }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: userData } = await firebase.auth.getUser();
        const uid = userData.user?.id;
        if (cancelled) return;
        if (!uid) { setLoading(false); return; }
        setStudentId(uid);
        const unsubscribe = await DataStore.watchConversationsForStudent(uid, (convs) => {
          if (cancelled) return;
          setConversations(convs);
          setActiveConv((current: any) => current ? convs.find((item) => item.id === current.id) || current : current);
          setLoading(false);
        }, () => { setLoadError(true); setLoading(false); });
        if (cancelled) unsubscribe();
        else convUnsubRef.current = unsubscribe;
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; unsubRef.current?.(); convUnsubRef.current?.(); };
  }, []);

  // Deep-link: auto-open a conversation with a specific tutor when ?tutorId= is present
  useEffect(() => {
    if (!deepLinkTutorId || !studentId) return;
    (async () => {
      try {
        await DataStore.getOrCreateConversation(studentId, deepLinkTutorId);
        const convs = await DataStore.getConversationsForStudent(studentId);
        setConversations(convs);
        const target = convs.find((c: any) => c.tutorId === deepLinkTutorId || c.tutorAuthUserId === deepLinkTutorId);
        if (target) openConversation(target);
      } catch (e) {
        console.warn("Deep-link conversation failed:", e);
        setLoadError(true);
      }
    })();
  }, [deepLinkTutorId, studentId]); // openConversation is defined below via useCallback

  const subscribeToConversation = useCallback((convId: string) => {
    unsubRef.current?.();
    try {
      const q = query(
        collection(db, "chat_messages"),
        where("conversationId", "==", convId),
        orderBy("createdAt", "asc")
      );
      unsubRef.current = onSnapshot(q, (snapshot) => {
        let receivedMessage = false;
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const msg = { id: change.doc.id, ...change.doc.data() } as any;
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
            if (msg.senderId !== studentId) receivedMessage = true;
          }
        });
        if (receivedMessage) {
          DataStore.markMessagesRead(convId, "student").then(() => {
            setConversations((prev) => prev.map((c) => c.id === convId ? { ...c, studentUnreadCount: 0 } : c));
          }).catch(() => setMessageError(true));
        }
      }, () => setMessageError(true));
    } catch (e) {
      console.warn("Realtime subscribe failed:", e);
    }
  }, [studentId]);

  const openConversation = useCallback(async (conv: any) => {
    activeConvRef.current = conv;
    setActiveConv(conv);
    setMsgLoading(true);
    setMessageError(false);
    try {
      const msgs = await DataStore.getMessages(conv.id);
      setMessages(msgs);
      subscribeToConversation(conv.id);
      await DataStore.markMessagesRead(conv.id, "student");
      setConversations((prev) => prev.map((c) => c.id === conv.id ? { ...c, studentUnreadCount: 0 } : c));
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch {
      setMessageError(true);
    } finally {
      setMsgLoading(false);
    }
  }, [subscribeToConversation]);

  const send = async () => {
    if (!studentId || !activeConv || (!text.trim() && !attachFile)) return;
    setSending(true);
    const body = maskSensitiveContent(text.trim());
    try {
      let fileIds: string[] = [];
      let fileNames: string[] = [];
      if (attachFile) {
        const { fileId, fileName } = await DataStore.uploadChatAttachment(attachFile, activeConv.id, studentId);
        fileIds = [fileId]; fileNames = [fileName];
      }
      const msg = await DataStore.sendMessage({
        conversationId: activeConv.id,
        senderId: studentId,
        senderRole: "student",
        body,
        fileIds, fileNames,
        otherUserId: activeConv.tutorId,
      });
      // Optimistically add (onSnapshot will deduplicate)
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      setText("");
      setAttachFile(null);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? { ...c, lastMessagePreview: body || fileNames[0] || "New message", lastMessageAt: new Date().toISOString() }
            : c
        )
      );
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch {
      toast.error("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (loadError) return <ErrorState message="Could not load conversations." onRetry={() => window.location.reload()} />;

  return (
    <div className="flex h-[calc(100dvh-8rem)] gap-0 border rounded-xl overflow-hidden">
      {/* Sidebar */}
      <div className="w-72 shrink-0 border-r flex flex-col bg-card">
        <div className="px-4 py-3 border-b">
          <h1 className="font-bold text-base">Messages</h1>
          <p className="text-xs text-muted-foreground">
            {conversations.length} conversation{conversations.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-muted-foreground">No conversations yet.</p>
              <p className="text-xs text-muted-foreground">
                Browse tutors and start a conversation before or after booking. Visit any tutor's profile and click <strong>Message</strong>.
              </p>
            </div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                className={`w-full text-left flex items-center gap-3 px-4 py-3 border-b hover:bg-muted/50 transition-colors ${activeConv?.id === c.id ? "bg-blue-50 dark:bg-blue-950/20" : ""}`}
                onClick={() => openConversation(c)}
              >
                <Avatar name={c.tutorName} src={c.tutorAvatar} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm truncate">{c.tutorName}</p>
                    {c.studentUnreadCount > 0 && (
                      <span className="ml-1 bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center shrink-0">
                        {c.studentUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.lastMessagePreview || "No messages yet"}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Message pane */}
      <div className="flex-1 flex flex-col bg-background min-w-0">
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={MessageSquare}
              title="Select a conversation"
              description="Choose a tutor from the list, or visit a tutor's profile to start a new chat."
            />
          </div>
        ) : (
          <>
            <div className="h-14 border-b px-4 flex items-center gap-3 bg-card shrink-0">
              <Avatar name={activeConv.tutorName} src={activeConv.tutorAvatar} size="sm" />
              <span className="font-semibold text-sm">{activeConv.tutorName}</span>
              <span className="ml-auto text-xs text-emerald-600 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />
                Live
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="mx-4 mt-3 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <strong>Chat supervision:</strong> For security and better service, Alvey administrators may review messages in this conversation.
              </div>
              {msgLoading ? (
                <LoadingSpinner />
              ) : messageError ? (
                <ErrorState message="Could not load this conversation." onRetry={() => openConversation(activeConv)} />
              ) : messages.length === 0 ? (
                <div className="text-center text-sm text-muted-foreground py-8">No messages yet. Say hello!</div>
              ) : (
                messages.map((m: any) => {
                  const isMe = m.senderRole === "student";
                  return (
                    <div key={m.id || m.$id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-sm space-y-1 ${isMe ? "bg-blue-600 text-white rounded-br-sm" : "bg-muted text-foreground rounded-bl-sm"}`}>
                        {m.body && <p className="leading-relaxed">{maskSensitiveContent(m.body)}</p>}
                        {Array.isArray(m.fileIds) && m.fileIds.length > 0 && m.fileIds.map((fid: string, i: number) => (
                          <button type="button" key={fid} onClick={() => downloadAttachment(fid, m.fileNames?.[i] || "attachment")}
                            className={`flex items-center gap-1.5 text-xs underline ${isMe ? "text-blue-100" : "text-blue-600"}`}>
                            <Download className="h-3 w-3" />{m.fileNames?.[i] || "Attachment"}
                          </button>
                        ))}
                        <p className={`text-xs ${isMe ? "text-blue-200" : "text-muted-foreground"}`}>
                          {messageDate(m.createdAt)?.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) || "Time unavailable"}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="border-t p-3 bg-card shrink-0">
              {attachFile && (
                <div className="flex items-center gap-2 mb-2 p-2 border rounded-lg text-xs">
                  <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="flex-1 truncate">{attachFile.name}</span>
                  <button onClick={() => setAttachFile(null)}><X className="h-3.5 w-3.5" /></button>
                </div>
              )}
              <div className="flex gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf,text/plain" className="hidden" onChange={(e) => setAttachFile(e.target.files?.[0] || null)} />
                <Button variant="ghost" size="icon" className="shrink-0" onClick={() => fileRef.current?.click()} title="Attach file">
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Input
                  placeholder="Type a message…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  className="flex-1"
                />
                <Button size="icon" onClick={send} disabled={sending || (!text.trim() && !attachFile)} className="shrink-0">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
