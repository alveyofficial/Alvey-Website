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
 */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, X, AlertCircle } from "lucide-react";
import { getIdToken } from "@/hooks/use-admin";

// Vite resolves this URL at build time — the actual pdfjs module is imported
// dynamically inside useEffect so it never runs on the server.
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// ---------------------------------------------------------------------------
// Types (narrow subset of pdfjs-dist we need — avoids a heavy top-level import)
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

type PDFViewport = {
  width: number;
  height: number;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface PdfViewerProps {
  fileId: string;
  userEmail: string;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Per-page canvas component
// ---------------------------------------------------------------------------

function PdfPage({
  pdf,
  pageNumber,
  userEmail,
  containerWidth,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  userEmail: string;
  containerWidth: number;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let cancelled = false;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || rendered) return;
        // Disconnect immediately — render once
        observer.disconnect();

        (async () => {
          try {
            const page = await pdf.getPage(pageNumber);
            if (cancelled) {
              page.cleanup();
              return;
            }

            const baseViewport = page.getViewport({ scale: 1 });
            const dpr = window.devicePixelRatio || 1;
            const scale = (containerWidth / baseViewport.width) * dpr;
            const viewport = page.getViewport({ scale });

            const canvas = canvasRef.current;
            if (!canvas || cancelled) {
              page.cleanup();
              return;
            }

            canvas.width = viewport.width;
            canvas.height = viewport.height;
            // CSS size is DPR-adjusted so the canvas looks sharp but fits the container
            canvas.style.width = `${viewport.width / dpr}px`;
            canvas.style.height = `${viewport.height / dpr}px`;

            const ctx = canvas.getContext("2d");
            if (!ctx || cancelled) {
              page.cleanup();
              return;
            }

            await page.render({ canvasContext: ctx, viewport }).promise;
            if (!cancelled) setRendered(true);
            page.cleanup();
          } catch (err) {
            if (!cancelled) {
              console.error(`[PdfViewer] Failed to render page ${pageNumber}:`, err);
            }
          }
        })();
      },
      { rootMargin: "200px" }, // start rendering 200px before entering viewport
    );

    observer.observe(wrapper);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [pdf, pageNumber, containerWidth, rendered]);

  // Estimated placeholder height keeps scroll position stable before render
  const estimatedHeightPx = containerWidth * 1.414; // A4 aspect ratio

  return (
    <div
      ref={wrapperRef}
      className="relative mb-3 mx-auto select-none overflow-hidden rounded shadow-md bg-white"
      style={{
        width: containerWidth,
        minHeight: rendered ? undefined : estimatedHeightPx,
        pointerEvents: "none",
      }}
    >
      {/* PDF canvas */}
      <canvas ref={canvasRef} className="block" />

      {/* Loading placeholder — hidden once rendered */}
      {!rendered && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-muted/30"
          style={{ height: estimatedHeightPx }}
        >
          <Loader2 className="h-6 w-6 animate-spin text-[#164E5E]/50" />
        </div>
      )}

      {/* Diagonal email watermark — absolutely positioned, non-interactive */}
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

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(600);

  // ── Keyboard + right-click security hardening ─────────────────────────────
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

  // ── Measure container width for responsive canvas sizing ─────────────────
  const measureWidth = useCallback(() => {
    if (scrollContainerRef.current) {
      // Subtract padding (40px) for a comfortable reading width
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

  // ── Load PDF (SSR-safe dynamic import) ────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    let loadedPdf: PDFDocumentProxy | null = null;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        // Dynamic import — only runs in the browser, never during SSR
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

        if (cancelled) {
          pdfDoc.destroy();
          return;
        }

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
      // Destroy the PDF document to free memory when the viewer closes
      loadedPdf?.destroy();
    };
  }, [fileId]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-4xl w-full max-h-[95vh] flex flex-col p-0 gap-0 overflow-hidden"
        // Prevent the dialog from catching Ctrl+S / Ctrl+P before our listener
        onKeyDown={(e) => {
          const ctrl = e.ctrlKey || e.metaKey;
          if (ctrl && (e.key === "s" || e.key === "p")) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {/* Header */}
        <DialogHeader className="flex flex-row items-center justify-between px-5 py-3 border-b shrink-0">
          <DialogTitle className="text-sm font-semibold flex items-center gap-2">
            <span className="text-[#164E5E] dark:text-[#6FD4D8]">📄</span>
            Study Kit Viewer
          </DialogTitle>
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

        {/* Scrollable page area */}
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

            {pdf &&
              !loading &&
              !error &&
              Array.from({ length: numPages }, (_, i) => i + 1).map(
                (pageNum) => (
                  <PdfPage
                    key={pageNum}
                    pdf={pdf}
                    pageNumber={pageNum}
                    userEmail={userEmail}
                    containerWidth={containerWidth}
                  />
                ),
              )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t text-xs text-muted-foreground shrink-0 flex items-center justify-between">
          <span>Viewing as {userEmail}</span>
          <span>Downloading and printing are not permitted.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
