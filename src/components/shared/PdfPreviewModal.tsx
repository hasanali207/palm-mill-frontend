"use client";

import { Download, ExternalLink, FileText, Loader2, MessageCircle, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";

/* ==========================================================================
   PDF preview with Print / Download / Share.

   const [pdf, setPdf] = useState<{ blob: Blob; fileName: string } | null>(null);
   <PdfPreviewModal open={!!pdf} pdfBlob={pdf?.blob ?? null}
     fileName={pdf?.fileName ?? ""} title="Invoice" onClose={() => setPdf(null)} />
   ========================================================================== */

type Props = {
  open: boolean;
  onClose: () => void;
  pdfBlob: Blob | null;
  fileName: string;
  title?: string;
  subtitle?: string;
};

type Busy = "print" | "download" | "share" | null;

const isMobile = () =>
  typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export default function PdfPreviewModal({
  open,
  onClose,
  pdfBlob,
  fileName,
  title = "PDF preview",
  subtitle,
}: Props) {
  const [busy, setBusy] = useState<Busy>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => setMobile(isMobile()), []);

  // one object URL for preview, print and download
  useEffect(() => {
    if (!open || !pdfBlob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(pdfBlob);
    setUrl(u);
    return () => {
      // keep it alive a little so a print / new tab can finish loading
      window.setTimeout(() => URL.revokeObjectURL(u), 60_000);
    };
  }, [open, pdfBlob]);

  // Esc to close + lock page scroll
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !pdfBlob || typeof document === "undefined") return null;

  const sizeKb = Math.max(1, Math.round(pdfBlob.size / 1024));

  const download = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownload = () => {
    setBusy("download");
    try {
      download();
      toast.success("PDF downloaded");
    } catch {
      toast.error("Could not download the PDF");
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = () => {
    if (!url) return;
    setBusy("print");

    if (mobile) {
      // mobile browsers cannot print from an iframe → open the PDF, user prints from there
      const w = window.open(url, "_blank");
      if (!w) toast.error("Popup blocked. Allow popups and try again.");
      else toast.success("PDF opened. Use Share → Print.");
      setBusy(null);
      return;
    }

    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0";
    frame.src = url;
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        toast.error("Print dialog could not be opened");
      } finally {
        setBusy(null);
        window.setTimeout(() => frame.remove(), 60_000);
      }
    };
    document.body.appendChild(frame);
  };

  const handleShare = async () => {
    setBusy("share");
    try {
      const file = new File([pdfBlob], fileName, { type: "application/pdf" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };

      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title, text: title });
        return;
      }

      // desktop fallback: download, then open WhatsApp so the file can be attached
      download();
      window.open(`https://wa.me/?text=${encodeURIComponent(`${title} - ${fileName}`)}`, "_blank");
      toast.success("PDF downloaded. Attach it in WhatsApp.");
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") toast.error("Could not share the PDF");
    } finally {
      setBusy(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close preview"
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative flex h-[96dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-(--shadow-pop) sm:h-[94vh] sm:rounded-2xl">
        {/* header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary ring-1 ring-brand-100">
            <FileText size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3>
            <p className="truncate text-xs text-slate-500">
              {subtitle ? `${subtitle} · ` : ""}
              {fileName} · {sizeKb} KB
            </p>
          </div>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="ui-btn ui-btn-ghost ui-btn-sm hidden sm:inline-flex"
              title="Open in a new tab"
            >
              <ExternalLink size={14} />
              Open
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ui-btn ui-btn-secondary ui-btn-icon"
          >
            <X size={18} />
          </button>
        </div>

        {/* preview */}
        <div className="min-h-0 flex-1 bg-slate-100 p-2 sm:p-4">
          {!url ? (
            <div className="grid h-full place-items-center">
              <Loader2 className="animate-spin text-primary" />
            </div>
          ) : mobile ? (
            // most mobile browsers cannot show a PDF inside an iframe
            <div className="grid h-full place-items-center">
              <div className="mx-4 max-w-sm rounded-xl border border-border bg-card p-6 text-center shadow-(--shadow-card)">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-primary-soft text-primary">
                  <FileText size={26} />
                </span>
                <p className="mt-4 font-semibold text-slate-900">{fileName}</p>
                <p className="mt-1 text-sm text-slate-500">
                  Your PDF is ready. Open it, download it or share it on WhatsApp.
                </p>
                <a href={url} target="_blank" rel="noreferrer" className="ui-btn ui-btn-soft mt-4 w-full">
                  <ExternalLink size={16} />
                  Open PDF
                </a>
              </div>
            </div>
          ) : (
            <iframe
              src={`${url}#view=FitH`}
              title={title}
              className="h-full w-full rounded-lg border border-border bg-white"
            />
          )}
        </div>

        {/* actions */}
        <div className="shrink-0 border-t border-border bg-card p-3 sm:px-5 sm:py-4">
          <div className="mx-auto grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!!busy || !url}
              className="ui-btn ui-btn-secondary"
            >
              {busy === "print" ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
              Print
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!!busy || !url}
              className="ui-btn ui-btn-primary"
            >
              {busy === "download" ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              Download
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={!!busy || !url}
              className="ui-btn border border-emerald-600/25 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            >
              {busy === "share" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <MessageCircle size={16} />
              )}
              Share
            </button>
          </div>
          {mobile && (
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Print opens the PDF in a new tab. Use Share → Print there.
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
