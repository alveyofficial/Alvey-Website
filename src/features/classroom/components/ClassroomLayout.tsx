/**
 * Top-level Alvey Live meeting shell. The route owns authentication,
 * session creation, and navigation; this component owns only the meeting UI.
 */

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bot,
  Captions,
  Clock3,
  LoaderCircle,
  Menu,
  MessageSquare,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  VideoOff,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { VideoGrid } from "./VideoGrid";
import { ControlBar } from "./ControlBar";
import { ClassChatSidebar } from "./ClassChatSidebar";
import { useClassChat } from "../hooks/useClassChat";
import { useLiveTranscript } from "../hooks/useLiveTranscript";
import type { UseClassSessionReturn } from "../hooks/useClassSession";
import type { Participant } from "../video/types";

interface ClassroomLayoutProps {
  lessonId: string;
  role: "tutor" | "student";
  userId: string | null;
  session: UseClassSessionReturn;
  /** Called after endSession() completes — route handles navigation */
  onLeave: () => void;
}

type MeetingPanel = "chat" | "participants" | "transcript";

const meetingPanels: {
  id: MeetingPanel;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "participants", label: "Participants", icon: Users },
  { id: "transcript", label: "Transcript", icon: Captions },
];

function isAlveyAssistant(participant: Participant) {
  return participant.displayName.trim().toLowerCase() === "alvey ai";
}

function getParticipantRole(
  participant: Participant,
  localRole: "tutor" | "student",
  isTutorStudentPair: boolean,
) {
  if (participant.isLocal) return localRole === "tutor" ? "Tutor" : "Student";
  if (!isTutorStudentPair) return null;
  return localRole === "tutor" ? "Student" : "Tutor";
}

function formatElapsedTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}`
    : `${twoDigits(minutes)}:${twoDigits(seconds)}`;
}

function connectionLabel(connectionState: UseClassSessionReturn["connectionState"]) {
  switch (connectionState) {
    case "connected":
      return "Connected";
    case "connecting":
      return "Connecting";
    case "disconnected":
      return "Disconnected";
    case "error":
      return "Connection error";
    default:
      return "Waiting to connect";
  }
}

function ParticipantList({
  participants,
  role,
  assistantStatus,
}: {
  participants: Participant[];
  role: "tutor" | "student";
  assistantStatus: "Joined" | "Unavailable";
}) {
  const humanParticipantCount = participants.filter(
    (participant) => !isAlveyAssistant(participant),
  ).length;

  return (
    <ul className="divide-y divide-border" aria-label="Meeting participants">
      <li className="flex min-w-0 items-center gap-3 px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">
            Alvey AI
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            Transcript assistant
          </span>
        </span>
        <span
          className="shrink-0 text-xs text-muted-foreground"
          aria-label={`Alvey AI status: ${assistantStatus}`}
        >
          {assistantStatus}
        </span>
      </li>
      {humanParticipantCount === 0 && (
        <li className="px-4 py-4 text-center text-sm text-muted-foreground">
          No other participants have joined yet.
        </li>
      )}
      {participants.map((participant) => {
        if (isAlveyAssistant(participant)) return null;
        const roleLabel = getParticipantRole(
          participant,
          role,
          humanParticipantCount === 2,
        );

        return (
          <li
            key={participant.id}
            className="flex min-w-0 items-center gap-3 px-4 py-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
              {participant.displayName.slice(0, 1).toUpperCase() || "?"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">
                {participant.displayName}
                {participant.isLocal ? " · You" : ""}
              </span>
              {roleLabel && (
                <span className="block truncate text-xs text-muted-foreground">
                  {roleLabel}
                </span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
              {!participant.audioTrack.isEnabled && (
                <MicOff className="h-4 w-4" aria-label="Microphone muted" />
              )}
              {!participant.videoTrack.isEnabled && (
                <VideoOff className="h-4 w-4" aria-label="Camera off" />
              )}
              {participant.isSpeaking && (
                <Activity className="h-4 w-4 text-primary" aria-label="Active speaker" />
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function TranscriptPanel({
  subtitles,
  participants,
  error,
}: {
  subtitles: Record<string, string>;
  participants: Participant[];
  error: string | null;
}) {
  const transcriptEntries = Object.entries(subtitles);

  if (error) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-destructive">
        {error}
      </p>
    );
  }

  if (transcriptEntries.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm text-muted-foreground">
        Live transcript text will appear here as speech is captured.
      </p>
    );
  }

  return (
    <div className="divide-y divide-border" aria-live="polite">
      {transcriptEntries.map(([participantId, text]) => {
        const participant = participants.find((item) => item.id === participantId);
        return (
          <article key={participantId} className="space-y-1 px-4 py-3">
            <h3 className="text-xs font-medium text-muted-foreground">
              {participant?.displayName ?? "Participant"}
            </h3>
            <p className="break-words text-sm leading-relaxed text-foreground">
              {text}
            </p>
          </article>
        );
      })}
    </div>
  );
}

export function ClassroomLayout({
  lessonId: _lessonId,
  role,
  userId,
  session,
  onLeave,
}: ClassroomLayoutProps) {
  const { messages, sendMessage, error } = useClassChat(
    session.sessionId,
    userId,
    role,
  );
  const { subtitles, error: transcriptError } = useLiveTranscript(
    session.sessionId,
  );

  const [isDesktop, setIsDesktop] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activePanel, setActivePanel] = useState<MeetingPanel>("chat");
  const [connectedSeconds, setConnectedSeconds] = useState(0);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarWasOpen = useRef(false);
  const connectedSince = useRef<number | null>(null);
  const accumulatedConnectionMs = useRef(0);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const syncLayout = (matches: boolean) => {
      setIsDesktop(matches);
      setIsSidebarOpen(matches);
    };
    syncLayout(desktopQuery.matches);
    const handleChange = (event: MediaQueryListEvent) =>
      syncLayout(event.matches);
    desktopQuery.addEventListener("change", handleChange);
    return () => desktopQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (session.connectionState !== "connected") {
      if (connectedSince.current !== null) {
        accumulatedConnectionMs.current += Date.now() - connectedSince.current;
        connectedSince.current = null;
      }
      setConnectedSeconds(Math.floor(accumulatedConnectionMs.current / 1000));
      return;
    }

    connectedSince.current ??= Date.now();
    const updateDuration = () => {
      const currentConnectionMs = connectedSince.current
        ? Date.now() - connectedSince.current
        : 0;
      setConnectedSeconds(
        Math.floor((accumulatedConnectionMs.current + currentConnectionMs) / 1000),
      );
    };
    updateDuration();
    const interval = window.setInterval(updateDuration, 1000);
    return () => window.clearInterval(interval);
  }, [session.connectionState]);

  useEffect(() => {
    if (!isSidebarOpen) {
      if (sidebarWasOpen.current && !isDesktop) {
        sidebarToggleRef.current?.focus();
      }
      sidebarWasOpen.current = false;
      return;
    }

    sidebarWasOpen.current = true;
    if (!isDesktop) {
      sidebarRef.current
        ?.querySelector<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        )
        ?.focus();
    }
  }, [isSidebarOpen, isDesktop]);

  const handleSidebarKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      setIsSidebarOpen(false);
      return;
    }
    if (event.key !== "Tab" || isDesktop) return;

    const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleLeave = async () => {
    await session.endSession();
    onLeave();
  };

  const galleryParticipants = session.participants.filter(
    (participant) => !isAlveyAssistant(participant),
  );
  const isAssistantJoined = session.participants.some(isAlveyAssistant);
  const assistantStatus = isAssistantJoined ? "Joined" : "Unavailable";
  const transcriptStatus = transcriptError
    ? "Transcript unavailable"
    : Object.values(subtitles).some((text) => text.trim().length > 0)
      ? "Transcript text received"
      : "No transcript text yet";
  const activePanelItem = meetingPanels.find((item) => item.id === activePanel);

  return (
    <div
      className="flex h-[calc(100dvh-8.5rem)] min-h-0 min-w-0 w-full flex-col overflow-hidden bg-background text-foreground md:h-[calc(100dvh-6rem)] lg:h-[calc(100dvh-7rem)]"
      aria-label="Alvey Live classroom"
    >
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {!isDesktop && isSidebarOpen && (
          <button
            type="button"
            className="absolute inset-0 z-30 bg-foreground/25 lg:hidden"
            aria-label="Close meeting sidebar"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
        <aside
          ref={sidebarRef}
          className={`z-40 flex min-h-0 shrink-0 flex-col border-r border-border bg-background ${
            isDesktop
              ? isSidebarCollapsed
                ? "w-[72px]"
                : "w-[320px]"
              : isSidebarOpen
                ? "absolute inset-y-0 left-0 w-[min(22rem,calc(100vw-2.5rem))] shadow-xl md:w-[min(24rem,55vw)]"
                : "hidden"
          }`}
          aria-label="Meeting sidebar"
          role={!isDesktop && isSidebarOpen ? "dialog" : undefined}
          aria-modal={!isDesktop && isSidebarOpen ? true : undefined}
          onKeyDown={handleSidebarKeyDown}
        >
          <div
            className={`flex h-14 shrink-0 items-center border-b border-border ${
              isSidebarCollapsed && isDesktop
                ? "justify-center px-2"
                : "gap-3 px-4"
            }`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
              A
            </span>
            {(!isSidebarCollapsed || !isDesktop) && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold tracking-tight text-foreground">
                  Alvey Live
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  Learning session
                </span>
              </span>
            )}
            {isDesktop ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
                aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isSidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ml-auto h-8 w-8 shrink-0"
                onClick={() => setIsSidebarOpen(false)}
                aria-label="Close meeting sidebar and return to video"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          <TooltipProvider delayDuration={300}>
            <nav
              className="flex shrink-0 flex-col gap-1 border-b border-border p-2"
              aria-label="Meeting panels"
            >
              {meetingPanels.map((item) => {
                const Icon = item.icon;
                const selected = activePanel === item.id;
                const button = (
                  <Button
                    type="button"
                    variant={selected ? "secondary" : "ghost"}
                    className={`min-w-0 ${
                      isSidebarCollapsed && isDesktop
                        ? "h-10 w-10 justify-center px-0"
                        : "h-10 w-full justify-start px-3"
                    } ${selected ? "text-primary" : "text-muted-foreground"}`}
                    onClick={() => {
                      setActivePanel(item.id);
                      if (isDesktop) setIsSidebarCollapsed(false);
                    }}
                    aria-label={item.label}
                    aria-current={selected ? "page" : undefined}
                    aria-controls="meeting-panel-content"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {(!isSidebarCollapsed || !isDesktop) && (
                      <span className="ml-2 truncate text-xs font-medium">
                        {item.label}
                      </span>
                    )}
                    {item.id === "participants" &&
                      (!isSidebarCollapsed || !isDesktop) && (
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          {session.participants.length}
                        </span>
                      )}
                  </Button>
                );

                return isSidebarCollapsed && isDesktop ? (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>{button}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                ) : (
                  <span key={item.id} className="flex min-w-0 flex-1">
                    {button}
                  </span>
                );
              })}
            </nav>
          </TooltipProvider>

          <section
            id="meeting-panel-content"
            className={`min-h-0 flex-1 ${
              isSidebarCollapsed && isDesktop ? "hidden" : "flex flex-col"
            }`}
            aria-label={`${activePanelItem?.label ?? "Meeting"} panel`}
          >
            {activePanel === "chat" && (
              <ClassChatSidebar
                sessionId={session.sessionId}
                userId={userId}
                role={role}
                messages={messages}
                error={error}
                onSendMessage={sendMessage}
                showHeader={false}
              />
            )}
            {activePanel === "participants" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <ParticipantList
                  participants={session.participants}
                  role={role}
                  assistantStatus={assistantStatus}
                />
              </div>
            )}
            {activePanel === "transcript" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <TranscriptPanel
                  subtitles={subtitles}
                  participants={session.participants}
                  error={transcriptError}
                />
              </div>
            )}
          </section>
        </aside>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-border px-3 sm:px-5">
            {!isDesktop && (
              <Button
                ref={sidebarToggleRef}
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => setIsSidebarOpen(true)}
                aria-label="Open meeting sidebar"
                aria-expanded={isSidebarOpen}
                aria-controls="meeting-panel-content"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
                {isDesktop ? "Live lesson" : "Alvey Live"}
              </h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {isDesktop ? "Alvey Live classroom" : "Live classroom"}
              </p>
            </div>

            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
              <div
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                role="status"
                aria-live="polite"
              >
                {session.connectionState === "connecting" ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      session.connectionState === "connected"
                        ? "bg-emerald-600 dark:bg-emerald-400"
                        : session.connectionState === "error"
                          ? "bg-destructive"
                          : "bg-muted-foreground"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="hidden sm:inline">
                  {connectionLabel(session.connectionState)}
                </span>
              </div>
              {session.connectionState === "connected" && (
                <span
                  className="hidden items-center gap-1.5 font-mono text-xs tabular-nums text-muted-foreground sm:flex"
                  aria-label={`Connected for ${formatElapsedTime(connectedSeconds)}`}
                  title="Time connected in this session"
                >
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatElapsedTime(connectedSeconds)}
                </span>
              )}
              <span
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                title={`Alvey AI: ${assistantStatus}. ${transcriptStatus}.`}
                role="status"
                aria-live="polite"
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">AI {assistantStatus}</span>
                <span className="sr-only">Alvey AI: {assistantStatus}.</span>
              </span>
              <span
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                title={transcriptStatus}
              >
                <Captions className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">{transcriptStatus}</span>
                <span className="sr-only">{transcriptStatus}</span>
              </span>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-2 sm:gap-3 sm:p-3 lg:p-4">
            {session.error && (
              <div
                role="alert"
                className="flex shrink-0 items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive"
              >
                <span className="font-medium">Connection error:</span>
                {session.error}
              </div>
            )}

            {transcriptError && (
              <p role="status" className="shrink-0 text-xs text-destructive">
                {transcriptError}
              </p>
            )}

            <VideoGrid
              participants={galleryParticipants}
              subtitles={subtitles}
              viewerRole={role}
            />
          </div>
        </main>
      </div>

      <footer className="z-10 shrink-0 border-t border-border bg-background px-2 py-2 sm:px-4 sm:py-3">
        <ControlBar
          isMicEnabled={session.isMicEnabled}
          isCameraEnabled={session.isCameraEnabled}
          connectionState={session.connectionState}
          onToggleMic={() => void session.toggleMic()}
          onToggleCamera={() => void session.toggleCamera()}
          onLeave={() => void handleLeave()}
        />
      </footer>
    </div>
  );
}
