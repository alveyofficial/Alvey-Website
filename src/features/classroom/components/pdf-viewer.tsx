/**
 * PdfViewer
 *
 * A view-only, canvas-based PDF reader.
 *
 * Features:
 *  - SSR-safe: pdfjs-dist is dynamically imported inside useEffect (never on server)
 *  - Mobile-crisp: canvas scaled by window.devicePixelRatio
 *  - Lazy rendering: pages render only when they enter the viewport (IntersectionObserver)
 *  - Diagonal email watermark on every page (non-selectable, pointer-events: none)
 *  - Right-click, Ctrl/Cmd+S, Ctrl/Cmd+P blocked on the viewer container
 *  - No download or print buttons
 *  - Fullscreen, zoom in/out, page counter, jump-to-page
 */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  X,
  AlertCircle,
  Maximize,
  Minimize,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getIdToken } from "@/hooks/use-admin";

import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PDFDocumentProxy = {
  numPages: number;
  getPage: (n: number) => Promise<PDFPageProxy>;
  destroy: () => void;
};

type PDFPageProxy = {
  getViewport: (opts: { scale: number }) => PDFViewport;
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PDFViewport;
  }) => { promise: Promise<void> };
  cleanup: () => void;
};

type PDFViewport = { width: number; height: number };

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface PdfViewerProps {
  fileId: string;
  userEmail: string;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Zoom levels
// ---------------------------------------------------------------------------

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const DEFAULT_ZOOM_IDX = 2; // 1.0 = fit to container

// ---------------------------------------------------------------------------
// Per-page canvas component
// ---------------------------------------------------------------------------

function PdfPage({
  pdf,
  pageNumber,
  userEmail,
  containerWidth,
  zoom,
  onVisible,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  userEmail: string;
  containerWidth: number;
  zoom: number;
  onVisible: (n: number) => void;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);

  // Re-render when zoom changes
  useEffect(() => {
    setRendered(false);
  }, [zoom, containerWidth]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    if (rendered) return;

    let cancelled = false;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        onVisible(pageNumber);

        (async () => {
          try {
            const page = await pdf.getPage(pageNumber);
            if (cancelled) { page.cleanup(); return; }

            const baseViewport = page.getViewport({ scale: 1 });
            const dpr = window.devicePixelRatio || 1;
            const scale = (containerWidth / baseViewport.width) * dpr * zoom;
            const viewport = page.getViewport({ scale });

            const canvas = canvasRef.current;
            if (!canvas || cancelled) { page.cleanup(); return; }

            canvas.width = viewport.width;
            canvas.height = viewport.height;
            canvas.style.width = `${viewport.width / dpr}px`;
            canvas.style.height = `${viewport.height / dpr}px`;

            const ctx = canvas.getContext("2d");
            if (!ctx || cancelled) { page.cleanup(); return; }

            await page.render({ canvasContext: ctx, viewport }).promise;
            if (!cancelled) setRendered(true);
            page.cleanup();
          } catch (err) {
            if (!cancelled) console.error(`[PdfViewer] page ${pageNumber}:`, err);
          }
        })();
      },
      { rootMargin: "200px" },
    );

    observer.observe(wrapper);
    return () => { cancelled = true; observer.disconnect(); };
  }, [pdf, pageNumber, containerWidth, zoom, rendered, onVisible]);

  const estimatedHeightPx = containerWidth * zoom * 1.414;

  return (
    <div
      ref={wrapperRef}
      className="relative mb-3 mx-auto select-none overflow-hidden rounded shadow-md bg-white"
      style={{
        width: containerWidth * zoom,
        minHeight: rendered ? undefined : estimatedHeightPx,
        pointerEvents: "none",
      }}
    >
      <canvas ref={canvasRef} className="block" />

      {!rendered && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-muted/30"
          style={{ height: estimatedHeightPx }}
        >
          <Loader2 className="h-6 w-6 animate-spin text-[#164E5E]/50" />
        </div>
      )}

      {/* Diagonal email watermark */}
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden"
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-around",
            alignItems: "center",
            transform: "rotate(-35deg)",
            opacity: 0.07,
            gap: "2.5rem",
            padding: "1rem",
          }}
        >
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={i}
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                color: "#164E5E",
                whiteSpace: "nowrap",
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {userEmail}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main viewer component
// ---------------------------------------------------------------------------

export function PdfViewer({ fileId, userEmail, onClose }: PdfViewerProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dialogContentRef = useRef<HTMLDivElement>(null);

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(600);

  // Controls
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomIdx, setZoomIdx] = useState(DEFAULT_ZOOM_IDX);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [jumpInput, setJumpInput] = useState("");

  const zoom = ZOOM_STEPS[zoomIdx];

  // ── Security hardening ───────────────────────────────────────────────────
  useEffect(() => {
    const noCtx = (e: MouseEvent) => e.preventDefault();
    const noKeys = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && (e.key === "s" || e.key === "p")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const el = viewerRef.current;
    if (el) el.addEventListener("contextmenu", noCtx);
    window.addEventListener("keydown", noKeys, { capture: true });
    return () => {
      if (el) el.removeEventListener("contextmenu", noCtx);
      window.removeEventListener("keydown", noKeys, { capture: true });
    };
  }, []);

  // ── Measure container width ──────────────────────────────────────────────
  const measureWidth = useCallback(() => {
    if (scrollContainerRef.current) {
      const w = scrollContainerRef.current.clientWidth - 40;
      setContainerWidth(Math.max(w, 200));
    }
  }, []);

  useEffect(() => {
    measureWidth();
    const ro = new ResizeObserver(measureWidth);
    if (scrollContainerRef.current) ro.observe(scrollContainerRef.current);
    return () => ro.disconnect();
  }, [measureWidth]);

  // ── Fullscreen ───────────────────────────────────────────────────────────
  const toggleFullscreen = useCallback(() => {
    const el = dialogContentRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const zoomIn = () => setZoomIdx((i) => Math.min(i + 1, ZOOM_STEPS.length - 1));
  const zoomOut = () => setZoomIdx((i) => Math.max(i - 1, 0));

  // ── Jump to page ─────────────────────────────────────────────────────────
  const jumpToPage = (n: number) => {
    if (!scrollContainerRef.current || n < 1 || n > numPages) return;
    // Each page wrapper has data-page attribute
    const target = scrollContainerRef.current.querySelector(
      `[data-page="${n}"]`,
    ) as HTMLElement | null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    setCurrentPage(n);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpInput, 10);
    if (!isNaN(n)) jumpToPage(n);
    setJumpInput("");
  };

  // ── Track visible page ───────────────────────────────────────────────────
  const handlePageVisible = useCallback((n: number) => {
    setCurrentPage(n);
  }, []);

  // ── Load PDF ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    let loadedPdf: PDFDocumentProxy | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      setCurrentPage(1);
      setZoomIdx(DEFAULT_ZOOM_IDX);

      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

        const token = await getIdToken();
        if (!token) {
          if (!cancelled) setError("You must be signed in to view this file.");
          return;
        }
        if (cancelled) return;

        const res = await fetch(`/api/resources/stream/${fileId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          if (!cancelled) {
            setError(
              res.status === 401 || res.status === 403
                ? "You don't have permission to view this file."
                : "Failed to load the PDF. Please try again.",
            );
          }
          return;
        }
        if (cancelled) return;

        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const pdfDoc = await pdfjsLib
          .getDocument({ data: buffer })
          .promise as unknown as PDFDocumentProxy;

        if (cancelled) { pdfDoc.destroy(); return; }

        loadedPdf = pdfDoc;
        setPdf(pdfDoc);
        setNumPages(pdfDoc.numPages);
      } catch (err) {
        if (!cancelled) {
          console.error("[PdfViewer] Load error:", err);
          setError("Failed to load the PDF. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      loadedPdf?.destroy();
    };
  }, [fileId]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        ref={dialogContentRef}
        className="max-w-4xl w-full max-h-[95vh] flex flex-col p-0 gap-0 overflow-hidden"
        onKeyDown={(e) => {
          const ctrl = e.ctrlKey || e.metaKey;
          if (ctrl && (e.key === "s" || e.key === "p")) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {/* ── Header ── */}
        <DialogHeader className="flex flex-row items-center justify-between px-4 py-2.5 border-b shrink-0 gap-3">
          <DialogTitle className="text-sm font-semibold flex items-center gap-2 min-w-0 truncate">
            <span className="text-[#164E5E] dark:text-[#6FD4D8]">📄</span>
            Study Kit Viewer
          </DialogTitle>

          {/* Controls — only shown when PDF is loaded */}
          {pdf && !loading && !error && (
            <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
              {/* Zoom out */}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={zoomOut}
                disabled={zoomIdx === 0}
                title="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>

              {/* Zoom level */}
              <span className="text-xs text-muted-foreground w-10 text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>

              {/* Zoom in */}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={zoomIn}
                disabled={zoomIdx === ZOOM_STEPS.length - 1}
                title="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>

              <div className="w-px h-4 bg-border mx-1" />

              {/* Page counter + jump */}
              <form
                onSubmit={handleJumpSubmit}
                className="flex items-center gap-1"
              >
                <Input
                  className="h-7 w-10 text-xs text-center px-1"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder={String(currentPage)}
                  title="Jump to page"
                  type="number"
                  min={1}
                  max={numPages}
                />
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  / {numPages}
                </span>
              </form>

              <div className="w-px h-4 bg-border mx-1" />

              {/* Fullscreen */}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              >
                {isFullscreen
                  ? <Minimize className="h-3.5 w-3.5" />
                  : <Maximize className="h-3.5 w-3.5" />}
              </Button>

              <div className="w-px h-4 bg-border mx-1" />
            </div>
          )}

          {/* Close */}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={onClose}
            aria-label="Close viewer"
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        {/* ── Scrollable page area ── */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto bg-muted/30 py-4 px-5"
          style={{ minHeight: 0 }}
        >
          <div ref={viewerRef}>
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#164E5E]" />
                <p className="text-sm text-muted-foreground">Loading PDF…</p>
              </div>
            )}

            {error && (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <p className="text-sm text-destructive font-medium">{error}</p>
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}

            {pdf && !loading && !error &&
              Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
                <div key={pageNum} data-page={pageNum}>
                  <PdfPage
                    pdf={pdf}
                    pageNumber={pageNum}
                    userEmail={userEmail}
                    containerWidth={containerWidth}
                    zoom={zoom}
                    onVisible={handlePageVisible}
                  />
                </div>
              ))}
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-2 border-t text-xs text-muted-foreground shrink-0 flex items-center justify-between">
          <span>Viewing as {userEmail}</span>
          <span>Downloading and printing are not permitted.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
