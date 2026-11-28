import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ClassChatMessage } from "../hooks/useClassChat";

interface ClassChatSidebarProps {
  sessionId: string | null;
  userId: string | null;
  role: "tutor" | "student";
  messages: ClassChatMessage[];
  error: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onClose?: () => void;
  showHeader?: boolean;
}

export function ClassChatSidebar({
  sessionId,
  userId,
  role,
  messages,
  error,
  onSendMessage,
  onClose,
  showHeader = true,
}: ClassChatSidebarProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const text = input.trim();
    if (!text || !sessionId || !userId || sending) return;

    setSending(true);
    setSendError(null);

    try {
      await onSendMessage(text);
      setInput("");
    } catch (err) {
      console.error("Failed to send class chat message:", err);
      setSendError("Message couldn't be sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const disabled = !sessionId || !userId || sending;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-background text-foreground">
      {showHeader && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
          <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-foreground">Class chat</span>
          <span className="ml-auto text-xs text-muted-foreground">
            {role === "tutor" ? "Tutor" : "Student"}
          </span>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-1 h-8 px-2"
              onClick={onClose}
              aria-label="Back to video and close class chat"
            >
              <span className="mr-1 text-xs lg:hidden">Video</span>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1 px-4 py-3">
        {error ? (
          <p className="mt-6 text-center text-xs text-destructive">{error}</p>
        ) : messages.length === 0 ? (
          <div className="mt-10 space-y-2 text-center text-xs text-muted-foreground">
            <MessageSquare className="mx-auto h-7 w-7 opacity-40" />
            <p className="font-medium text-foreground">No messages yet</p>
            <p>Send a message to your tutor or student.</p>
          </div>
        ) : (
          <div
            className="space-y-3"
            role="log"
            aria-live="polite"
            aria-label="Class chat messages"
          >
            {messages.map((message) => {
              const isMine = message.senderUid === userId;

              return (
                <div
                  key={message.id}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl border px-3 py-2 ${
                      isMine
                        ? "border-primary/30 bg-primary/10"
                        : "border-border bg-muted"
                    }`}
                  >
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      {isMine
                        ? "You"
                        : message.senderRole === "tutor"
                          ? "Tutor"
                          : "Student"}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {message.text}
                    </p>
                    <p className="mt-1 text-right text-[10px] text-muted-foreground">
                      {message.createdAt.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </ScrollArea>

      <form
        onSubmit={handleSubmit}
        className="shrink-0 space-y-2 border-t border-border px-3 py-3"
        aria-label="Send a class chat message"
      >
        {sendError && (
          <p role="alert" className="text-xs text-destructive">
            {sendError}
          </p>
        )}

        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              disabled ? "Connecting…" : "Message your class…"
            }
            disabled={disabled}
            maxLength={1000}
            className="min-w-0 border-input bg-background text-sm text-foreground placeholder:text-muted-foreground"
            aria-label="Chat message"
          />
          <Button
            type="submit"
            size="icon"
            disabled={disabled || !input.trim()}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
