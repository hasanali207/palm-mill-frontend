"use client";

import api from "@/lib/axios";
import { Check, Copy, ImageIcon, ImagePlus, Loader2, Search, Trash2, UploadCloud, X } from "lucide-react";
import { type DragEvent, useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { errorMessage, fileSize, type Media, mediaSrc } from "./shared";

/* ==========================================================================
   Media library — used as a full tab and inside the picker modal.
   ========================================================================== */

export function MediaLibrary({
  onSelect,
  selectedUrl,
}: {
  /** when set, clicking a picture picks it (picker mode) */
  onSelect?: (media: Media) => void;
  selectedUrl?: string | null;
}) {
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPage, setTotalPage] = useState(1);
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState<Media | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/website/media", {
        params: { page, limit: 24, ...(term && { searchTerm: term }) },
      });
      setItems(res.data?.data ?? []);
      setTotalPage(res.data?.meta?.totalPage ?? 1);
    } catch (error) {
      toast.error(errorMessage(error, "Could not load pictures"));
    } finally {
      setLoading(false);
    }
  }, [page, term]);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 10);
    for (const file of list) {
      if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
        toast.error(`${file.name}: only JPG, PNG, WEBP, GIF or ICO`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name}: max 5 MB`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const form = new FormData();
        form.append("file", file);
        form.append("alt", file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
        const res = await api.post("/api/v1/website/media", form);
        const media: Media = res.data.data;
        setItems((prev) => [media, ...prev]);
        if (onSelect && list.length === 1) onSelect(media);
      } catch (error) {
        toast.error(errorMessage(error, `Could not upload ${file.name}`));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
  };

  const remove = async (media: Media, force = false) => {
    try {
      await api.delete(`/api/v1/website/media/${media.id}`, { params: force ? { force: "true" } : {} });
      setItems((prev) => prev.filter((m) => m.id !== media.id));
      setEditing(null);
      toast.success("Picture deleted");
    } catch (error: any) {
      if (error?.response?.status === 409 && !force) {
        if (
          window.confirm(`${errorMessage(error, "")}\n\nDelete anyway? Those places will show no picture.`)
        ) {
          await remove(media, true);
        }
        return;
      }
      toast.error(errorMessage(error, "Could not delete"));
    }
  };

  const saveAlt = async (media: Media, alt: string) => {
    try {
      const res = await api.patch(`/api/v1/website/media/${media.id}`, { alt });
      setItems((prev) => prev.map((m) => (m.id === media.id ? res.data.data : m)));
      setEditing(res.data.data);
      toast.success("Saved");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  return (
    <div className="space-y-4">
      {/* upload zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-7 text-center transition ${
          dragOver
            ? "border-primary bg-primary-soft"
            : "border-border hover:border-primary/50 hover:bg-slate-50"
        }`}
      >
        {uploading > 0 ? (
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        ) : (
          <UploadCloud className="h-7 w-7 text-primary" />
        )}
        <p className="text-sm font-semibold text-slate-800">
          {uploading > 0 ? `Uploading ${uploading} picture(s)…` : "Drop pictures here or click to upload"}
        </p>
        <p className="text-xs text-slate-500">JPG, PNG, WEBP, GIF or ICO · max 5 MB · up to 10 at once</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/x-icon"
          multiple={!onSelect}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) void uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or alt text"
          className="ui-input ui-input-sm pl-10"
        />
      </div>

      {/* grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="ui-skeleton aspect-square rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="ui-empty rounded-xl border border-dashed border-border">
          <ImageIcon className="h-8 w-8 text-slate-300" />
          No pictures yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {items.map((m) => {
            const selected = selectedUrl === m.url;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => (onSelect ? onSelect(m) : setEditing(m))}
                className={`group relative overflow-hidden rounded-xl border bg-slate-50 text-left transition ${
                  selected
                    ? "border-primary ring-[3px] ring-primary/25"
                    : "border-border hover:border-primary/40 hover:shadow-md"
                }`}
              >
                {/* checkerboard so transparent PNG logos are visible */}
                <div className="aspect-square bg-[conic-gradient(#f3efea_25%,#fff_0_50%,#f3efea_0_75%,#fff_0)] bg-[length:16px_16px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mediaSrc(m.url)}
                    alt={m.alt ?? ""}
                    loading="lazy"
                    className="h-full w-full object-contain transition group-hover:scale-[1.03]"
                  />
                </div>
                <div className="border-t border-border bg-white px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-slate-800">{m.alt || m.fileName}</p>
                  <p className="text-[11px] text-slate-400">
                    {m.width && m.height ? `${m.width}×${m.height} · ` : ""}
                    {fileSize(m.size)}
                  </p>
                </div>
                {selected && (
                  <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-white shadow">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {totalPage > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="ui-btn ui-btn-secondary ui-btn-sm"
          >
            Prev
          </button>
          <span className="text-slate-500">
            {page} / {totalPage}
          </span>
          <button
            type="button"
            disabled={page >= totalPage}
            onClick={() => setPage((p) => p + 1)}
            className="ui-btn ui-btn-secondary ui-btn-sm"
          >
            Next
          </button>
        </div>
      )}

      {editing && !onSelect && (
        <MediaDetails
          media={editing}
          onClose={() => setEditing(null)}
          onSaveAlt={saveAlt}
          onDelete={remove}
        />
      )}
    </div>
  );
}

function MediaDetails({
  media,
  onClose,
  onSaveAlt,
  onDelete,
}: {
  media: Media;
  onClose: () => void;
  onSaveAlt: (m: Media, alt: string) => void;
  onDelete: (m: Media) => void;
}) {
  const [alt, setAlt] = useState(media.alt ?? "");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(mediaSrc(media.url));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="ui-overlay" onClick={onClose}>
      <div className="ui-modal max-w-2xl p-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <p className="truncate font-semibold text-slate-900">{media.fileName}</p>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-ghost ui-btn-icon"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_240px]">
          <div className="grid max-h-80 place-items-center overflow-hidden rounded-xl bg-[conic-gradient(#f3efea_25%,#fff_0_50%,#f3efea_0_75%,#fff_0)] bg-[length:16px_16px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaSrc(media.url)} alt={media.alt ?? ""} className="max-h-80 object-contain" />
          </div>
          <div className="space-y-4 text-sm">
            <div>
              <label className="ui-label">Alt text (for Google & screen readers)</label>
              <textarea
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
                maxLength={200}
                className="ui-input min-h-20"
              />
              <button
                type="button"
                onClick={() => onSaveAlt(media, alt)}
                className="ui-btn ui-btn-primary ui-btn-sm mt-2 w-full"
              >
                Save alt text
              </button>
            </div>
            <dl className="space-y-1 text-xs text-slate-500">
              <div>Type: {media.mimeType}</div>
              <div>Size: {fileSize(media.size)}</div>
              {media.width && (
                <div>
                  Dimensions: {media.width}×{media.height}px
                </div>
              )}
              <div>Uploaded: {new Date(media.createdAt).toLocaleString("en-GB")}</div>
            </dl>
            <button type="button" onClick={copy} className="ui-btn ui-btn-secondary ui-btn-sm w-full">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => onDelete(media)}
              className="ui-btn ui-btn-danger-soft ui-btn-sm w-full"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete picture
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   ImagePicker — field used in settings and section editor
   ========================================================================== */

export function ImagePicker({
  value,
  onChange,
  hint,
  compact,
}: {
  value?: string | null;
  onChange: (url: string) => void;
  hint?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        className={`flex items-center gap-3 rounded-xl border border-input bg-white p-2 ${compact ? "" : "pr-3"}`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-[conic-gradient(#f3efea_25%,#fff_0_50%,#f3efea_0_75%,#fff_0)] bg-[length:12px_12px] ${
            compact ? "h-12 w-12" : "h-16 w-24"
          }`}
          aria-label="Choose picture"
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaSrc(value)} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-5 w-5 text-slate-400" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-slate-500">
            {value ? value.split("/").pop() : hint || "No picture"}
          </p>
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {value ? "Change" : "Choose"}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-xs font-medium text-slate-500 hover:text-rose-600"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {open && (
        <div className="ui-overlay z-[70]" onClick={() => setOpen(false)}>
          <div
            className="ui-modal flex max-h-[85vh] max-w-5xl flex-col p-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <p className="font-semibold text-slate-900">Choose a picture</p>
                <p className="text-xs text-slate-500">Click a picture to use it, or upload a new one.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ui-btn ui-btn-ghost ui-btn-icon"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">
              <MediaLibrary
                selectedUrl={value}
                onSelect={(m) => {
                  onChange(m.url);
                  setOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
