"use client";

import api from "@/lib/axios";
import { useCan } from "@/lib/permissions";
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Inbox,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingCart,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

/* ==========================================================================
   Types (match backend quoteRequest.service.ts → quoteInclude)
   ========================================================================== */

type QuoteStatus =
  | "NEW"
  | "CONTACTED"
  | "QUOTED"
  | "CONVERTED"
  | "REJECTED"
  | "SPAM";

type QuoteItem = {
  id: string;
  blockTypeId: string;
  quantity: number | null;
  blockType: {
    id: string;
    name: string;
    size: string;
    defaultUnitPrice: string | number;
  };
};

type Quote = {
  id: string;
  requestNumber: string;
  fullName: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
  city: string | null;
  deliveryAddress: string | null;
  projectDetails: string | null;
  source: string;
  locale: "EN" | "FR";
  status: QuoteStatus;
  rejectionReason: string | null;
  verifiedChannel: "WHATSAPP" | "PHONE" | "EMAIL" | null;
  verifiedAt: string | null;
  contactedAt: string | null;
  convertedAt: string | null;
  createdAt: string;
  items: QuoteItem[];
  assignedTo: { id: string; name: string; email: string } | null;
  client: { id: string; name: string; clientNumber: string } | null;
  order: { id: string; orderNumber: string; status: string } | null;
};

type Summary = {
  total: number;
  open: number;
  byStatus: Record<QuoteStatus, number>;
};

type SalesRep = { id: string; name: string };

/* ==========================================================================
   Helpers
   ========================================================================== */

const STATUS_META: Record<
  QuoteStatus,
  { label: string; badge: string; dot: string }
> = {
  NEW: { label: "New", badge: "ui-badge-brand", dot: "bg-brand-500" },
  CONTACTED: { label: "Contacted", badge: "ui-badge-info", dot: "bg-sky-500" },
  QUOTED: { label: "Quoted", badge: "ui-badge-warning", dot: "bg-amber-500" },
  CONVERTED: {
    label: "Converted",
    badge: "ui-badge-success",
    dot: "bg-emerald-500",
  },
  REJECTED: { label: "Rejected", badge: "ui-badge-danger", dot: "bg-rose-500" },
  SPAM: { label: "Spam", badge: "ui-badge-neutral", dot: "bg-slate-400" },
};

/** same rules as the backend STATUS_TRANSITIONS */
const TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  NEW: ["CONTACTED", "QUOTED", "REJECTED", "SPAM"],
  CONTACTED: ["QUOTED", "REJECTED", "SPAM"],
  QUOTED: ["CONTACTED", "REJECTED"],
  REJECTED: ["CONTACTED"],
  SPAM: ["NEW"],
  CONVERTED: [],
};

const TABS: { key: string; label: string; status?: string }[] = [
  { key: "open", label: "Open", status: "NEW,CONTACTED,QUOTED" },
  { key: "NEW", label: "New", status: "NEW" },
  { key: "CONTACTED", label: "Contacted", status: "CONTACTED" },
  { key: "QUOTED", label: "Quoted", status: "QUOTED" },
  { key: "CONVERTED", label: "Converted", status: "CONVERTED" },
  { key: "closed", label: "Rejected / Spam", status: "REJECTED,SPAM" },
  { key: "all", label: "All" },
];

const money = (value: number) =>
  `${new Intl.NumberFormat("fr-FR").format(Math.round(value))} XAF`;

const dateTime = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "—";

const timeAgo = (value: string) => {
  const diff = Date.now() - new Date(value).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
};

const itemsSummary = (items: QuoteItem[]) =>
  items
    .map(
      (i) =>
        `${i.blockType.name}${i.quantity ? ` × ${i.quantity.toLocaleString()}` : ""}`,
    )
    .join(", ");

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

function StatusBadge({ status }: { status: QuoteStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`ui-badge ${meta.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

/* ==========================================================================
   Page
   ========================================================================== */

export default function QuoteRequests() {
  const canAssign = useCan("quote:assign");

  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [reps, setReps] = useState<SalesRep[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState("open");
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [assignedFilter, setAssignedFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPage: 1, limit: 10 });

  const [selected, setSelected] = useState<Quote | null>(null);

  /* ---------- debounce search ---------- */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  /* ---------- data ---------- */
  const loadQuotes = useCallback(async () => {
    setLoading(true);
    try {
      const status = TABS.find((t) => t.key === tab)?.status;
      const res = await api.get("/api/v1/quote-requests", {
        params: {
          page,
          limit: 10,
          ...(status && { status }),
          ...(searchTerm && { searchTerm }),
          ...(assignedFilter && { assignedToId: assignedFilter }),
          ...(from && { from }),
          ...(to && { to }),
        },
      });
      setQuotes(res.data?.data ?? []);
      const m = res.data?.meta;
      setMeta({
        total: m?.total ?? 0,
        totalPage: Math.max(1, m?.totalPage ?? 1),
        limit: m?.limit ?? 10,
      });
    } catch (error) {
      toast.error(errorMessage(error, "Could not load quote requests"));
    } finally {
      setLoading(false);
    }
  }, [tab, page, searchTerm, assignedFilter, from, to]);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get("/api/v1/quote-requests/summary");
      setSummary(res.data?.data ?? null);
    } catch {
      /* summary is optional */
    }
  }, []);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (!canAssign) return;
    api
      .get("/api/v1/user", {
        params: { role: "SALES_REPRESENTATIVE", isActive: "true", limit: 100 },
      })
      .then((res) => setReps(res.data?.data ?? []))
      .catch(() => {});
  }, [canAssign]);

  const refreshAll = () => {
    void loadQuotes();
    void loadSummary();
  };

  /** after any change in the drawer: update row + summary */
  const onQuoteChanged = (quote: Quote) => {
    setSelected(quote);
    setQuotes((prev) => prev.map((q) => (q.id === quote.id ? quote : q)));
    void loadSummary();
  };

  const s = summary?.byStatus;

  /* ======================================================================== */

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Sales · Website leads"
        title="Quote Requests"
        description="Verified requests from the website. Call the customer, send a price, then convert to an order."
        icon={Inbox}
        actions={
          <button
            type="button"
            onClick={refreshAll}
            disabled={loading}
            className="ui-btn ui-btn-banner"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      <PageWorkspace
        asideTitle="Pipeline"
        aside={
          <>
            <StatTile
              label="New"
              value={s?.NEW ?? "…"}
              hint="Waiting for a first call"
              icon={Inbox}
              tone="brand"
            />
            <StatTile
              label="Contacted"
              value={s?.CONTACTED ?? "…"}
              hint="Talking with the customer"
              icon={PhoneCall}
              tone="sky"
            />
            <StatTile
              label="Quoted"
              value={s?.QUOTED ?? "…"}
              hint="Price sent, awaiting answer"
              icon={ClipboardCheck}
              tone="amber"
            />
            <StatTile
              label="Converted"
              value={s?.CONVERTED ?? "…"}
              hint={
                summary && summary.total > 0
                  ? `${Math.round((summary.byStatus.CONVERTED / summary.total) * 100)}% conversion rate`
                  : "Turned into orders"
              }
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatTile
              label="Rejected / Spam"
              value={s ? s.REJECTED + s.SPAM : "…"}
              hint="Closed without an order"
              icon={XCircle}
              tone="rose"
            />
          </>
        }
      >
        {/* ---------------- tabs ---------------- */}
        <div className="overflow-x-auto">
          <div className="ui-tabs min-w-max">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                data-active={tab === t.key}
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
                className="ui-tab"
              >
                {t.label}
                {t.key === "open" && summary && summary.open > 0 && (
                  <span className="rounded-full bg-white/25 px-1.5 text-[11px] font-bold">
                    {summary.open}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ---------------- filters ---------------- */}
        <div className="ui-card p-4">
          <div className="ui-form-grid">
            <div className="relative sm:col-span-2 xl:col-span-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search number, name, phone…"
                className="ui-input pl-10"
              />
            </div>

            {canAssign ? (
              <select
                value={assignedFilter}
                onChange={(e) => {
                  setAssignedFilter(e.target.value);
                  setPage(1);
                }}
                className="ui-input"
              >
                <option value="">All sales reps</option>
                <option value="unassigned">Unassigned</option>
                {reps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center rounded-lg border border-dashed border-border px-3.5 text-sm text-slate-500">
                Showing requests assigned to you
              </div>
            )}

            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="ui-input"
              aria-label="From date"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="ui-input"
              aria-label="To date"
            />
          </div>
        </div>

        {/* ---------------- table ---------------- */}
        <div className="ui-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h2 className="ui-card-title">Requests</h2>
              <p className="ui-card-subtitle">{meta.total} request(s)</p>
            </div>
          </div>

          <div className="ui-table-wrap">
            <table className="min-w-[960px] text-left text-sm">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Customer</th>
                  <th>Blocks</th>
                  <th>City</th>
                  <th>Assigned to</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={`sk-${i}`}>
                      {Array.from({ length: 7 }).map((__, j) => (
                        <td key={j}>
                          <div className="ui-skeleton h-4 w-full max-w-[140px]" />
                        </td>
                      ))}
                    </tr>
                  ))}

                {!loading && quotes.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="flex flex-col items-center gap-2">
                        <Inbox className="h-8 w-8 text-slate-300" />
                        No quote requests found.
                      </div>
                    </td>
                  </tr>
                )}

                {!loading &&
                  quotes.map((q) => (
                    <tr
                      key={q.id}
                      className="cursor-pointer"
                      onClick={() => setSelected(q)}
                    >
                      <td>
                        <p>{q.requestNumber}</p>
                        <p className="mt-0.5 text-xs font-normal text-slate-500">
                          {timeAgo(q.createdAt)}
                        </p>
                      </td>
                      <td>
                        <p className="flex items-center gap-1.5 font-medium text-slate-900">
                          {q.fullName}
                          {q.verifiedChannel && (
                            <BadgeCheck
                              className="h-4 w-4 text-emerald-600"
                              aria-label={`Verified by ${q.verifiedChannel === "PHONE" ? "SMS" : q.verifiedChannel.toLowerCase()}`}
                            />
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {q.phone}
                        </p>
                      </td>
                      <td
                        className="max-w-[220px] truncate"
                        title={itemsSummary(q.items)}
                      >
                        {itemsSummary(q.items) || "—"}
                      </td>
                      <td>{q.city ?? "—"}</td>
                      <td>
                        {q.assignedTo ? (
                          q.assignedTo.name
                        ) : (
                          <span className="ui-badge ui-badge-warning">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={q.status} />
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(q);
                          }}
                          className="ui-btn ui-btn-soft ui-btn-sm"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* pagination */}
          <div className="flex flex-col gap-3 border-t border-border px-5 py-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Page <b>{page}</b> of <b>{meta.totalPage}</b>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="ui-btn ui-btn-secondary ui-btn-sm"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPage || loading}
                onClick={() => setPage((p) => p + 1)}
                className="ui-btn ui-btn-secondary ui-btn-sm"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </PageWorkspace>

      {selected && (
        <QuoteDrawer
          quote={selected}
          reps={reps}
          canAssign={canAssign}
          onClose={() => setSelected(null)}
          onChanged={onQuoteChanged}
        />
      )}
    </div>
  );
}

/* ==========================================================================
   Drawer: details, status, assign, convert
   ========================================================================== */

function QuoteDrawer({
  quote,
  reps,
  canAssign,
  onClose,
  onChanged,
}: {
  quote: Quote;
  reps: SalesRep[];
  canAssign: boolean;
  onClose: () => void;
  onChanged: (q: Quote) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [convertOpen, setConvertOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // reset sub-forms when another quote is opened
  useEffect(() => {
    setRejectOpen(false);
    setRejectReason("");
    setConvertOpen(false);
  }, [quote.id]);

  const changeStatus = async (status: QuoteStatus, reason?: string) => {
    setBusy(status);
    try {
      const res = await api.patch(`/api/v1/quote-requests/${quote.id}/status`, {
        status,
        reason,
      });
      onChanged(res.data.data);
      setRejectOpen(false);
      toast.success(`Marked as ${STATUS_META[status].label.toLowerCase()}`);
    } catch (error) {
      toast.error(errorMessage(error, "Could not change status"));
    } finally {
      setBusy(null);
    }
  };

  const assign = async (salesRepId: string) => {
    setBusy("assign");
    try {
      const res = await api.patch(`/api/v1/quote-requests/${quote.id}/assign`, {
        salesRepId: salesRepId || null,
      });
      onChanged(res.data.data);
      toast.success(salesRepId ? "Assigned" : "Unassigned");
    } catch (error) {
      toast.error(errorMessage(error, "Could not assign"));
    } finally {
      setBusy(null);
    }
  };

  const next = TRANSITIONS[quote.status];
  const canConvert = ["NEW", "CONTACTED", "QUOTED"].includes(quote.status);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Quote request ${quote.requestNumber}`}
        className="relative flex h-full w-full max-w-2xl flex-col bg-background shadow-(--shadow-pop)"
      >
        {/* header */}
        <div className="ui-banner rounded-none border-0 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <span className="ui-banner-eyebrow">{quote.requestNumber}</span>
              <h2 className="mt-2 flex items-center gap-2 truncate text-xl font-extrabold text-white">
                {quote.fullName}
                {quote.verifiedChannel && (
                  <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-400" />
                )}
              </h2>
              <p className="mt-1 text-sm text-[#cfc6bb]">
                Received {dateTime(quote.createdAt)} ·{" "}
                {quote.source.toLowerCase()} ·{" "}
                {quote.locale === "FR" ? "Français" : "English"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn-banner ui-btn-icon"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* quick contact */}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`tel:${quote.phone}`}
              className="ui-btn ui-btn-banner-solid ui-btn-sm"
            >
              <Phone className="h-3.5 w-3.5" /> Call {quote.phone}
            </a>
            <a
              href={waLink(quote.whatsapp || quote.phone)}
              target="_blank"
              rel="noreferrer"
              className="ui-btn ui-btn-banner ui-btn-sm"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
            {quote.email && (
              <a
                href={`mailto:${quote.email}`}
                className="ui-btn ui-btn-banner ui-btn-sm"
              >
                <Mail className="h-3.5 w-3.5" /> Email
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* status + assign */}
          <section className="ui-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-500">Status</span>
                <StatusBadge status={quote.status} />
              </div>

              {quote.order && (
                <span className="ui-badge ui-badge-success">
                  <ShoppingCart className="h-3 w-3" /> Order{" "}
                  {quote.order.orderNumber}
                </span>
              )}
            </div>

            {quote.rejectionReason && quote.status === "REJECTED" && (
              <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                Reason: {quote.rejectionReason}
              </p>
            )}

            {/* status actions */}
            {(next.length > 0 || canConvert) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {next.includes("CONTACTED") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => changeStatus("CONTACTED")}
                    className="ui-btn ui-btn-secondary ui-btn-sm"
                  >
                    {busy === "CONTACTED" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : quote.status === "REJECTED" ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneCall className="h-3.5 w-3.5" />
                    )}
                    {quote.status === "REJECTED" ? "Reopen" : "Mark contacted"}
                  </button>
                )}
                {next.includes("QUOTED") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => changeStatus("QUOTED")}
                    className="ui-btn ui-btn-secondary ui-btn-sm"
                  >
                    {busy === "QUOTED" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ClipboardCheck className="h-3.5 w-3.5" />
                    )}
                    Price sent
                  </button>
                )}
                {next.includes("NEW") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => changeStatus("NEW")}
                    className="ui-btn ui-btn-secondary ui-btn-sm"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Not spam
                  </button>
                )}
                {next.includes("REJECTED") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => setRejectOpen((v) => !v)}
                    className="ui-btn ui-btn-danger-soft ui-btn-sm"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
                {next.includes("SPAM") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => changeStatus("SPAM")}
                    className="ui-btn ui-btn-ghost ui-btn-sm"
                  >
                    {busy === "SPAM" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Ban className="h-3.5 w-3.5" />
                    )}
                    Spam
                  </button>
                )}
                {canConvert && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => setConvertOpen(true)}
                    className="ui-btn ui-btn-primary ui-btn-sm ml-auto"
                  >
                    Convert to order <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {rejectOpen && (
              <div className="mt-4 space-y-2 rounded-lg border border-rose-200 bg-rose-50/50 p-3">
                <label className="ui-label ui-label-required">
                  Why is this request rejected?
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Delivery location outside our area"
                  className="ui-input min-h-20"
                  maxLength={500}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectOpen(false)}
                    className="ui-btn ui-btn-ghost ui-btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!rejectReason.trim() || !!busy}
                    onClick={() =>
                      changeStatus("REJECTED", rejectReason.trim())
                    }
                    className="ui-btn ui-btn-danger ui-btn-sm"
                  >
                    {busy === "REJECTED" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Reject request
                  </button>
                </div>
              </div>
            )}

            {/* assign */}
            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center">
              <span className="flex items-center gap-2 text-sm text-slate-500 sm:w-32">
                <UserCheck className="h-4 w-4" /> Assigned to
              </span>
              {canAssign && quote.status !== "CONVERTED" ? (
                <select
                  value={quote.assignedTo?.id ?? ""}
                  disabled={busy === "assign"}
                  onChange={(e) => assign(e.target.value)}
                  className="ui-input ui-input-sm sm:max-w-xs"
                >
                  <option value="">Unassigned</option>
                  {reps.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-sm font-medium text-slate-800">
                  {quote.assignedTo?.name ?? "Unassigned"}
                </span>
              )}
            </div>
          </section>

          {/* convert form */}
          {convertOpen && canConvert && (
            <ConvertForm
              quote={quote}
              onCancel={() => setConvertOpen(false)}
              onDone={(q) => {
                setConvertOpen(false);
                onChanged(q);
              }}
            />
          )}

          {/* customer */}
          <section className="ui-card p-5">
            <h3 className="ui-card-title mb-4">Customer</h3>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Info icon={Phone} label="Phone" value={quote.phone} />
              <Info
                icon={MessageCircle}
                label="WhatsApp"
                value={quote.whatsapp}
              />
              <Info icon={Mail} label="Email" value={quote.email} />
              <Info icon={MapPin} label="City" value={quote.city} />
              <Info
                icon={MapPin}
                label="Delivery address"
                value={quote.deliveryAddress}
                wide
              />
              <Info
                icon={quote.verifiedChannel ? BadgeCheck : ShieldAlert}
                label="Verification"
                value={
                  quote.verifiedChannel
                    ? `${
                        quote.verifiedChannel === "WHATSAPP"
                          ? "WhatsApp"
                          : quote.verifiedChannel === "PHONE"
                            ? "Phone (SMS)"
                            : "Email"
                      } verified · ${dateTime(quote.verifiedAt)}`
                    : "Not verified"
                }
                wide
              />
              {quote.client && (
                <Info
                  icon={UserCheck}
                  label="Client record"
                  value={`${quote.client.name} · ${quote.client.clientNumber}`}
                  wide
                />
              )}
            </dl>
          </section>

          {/* request */}
          <section className="ui-card overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <h3 className="ui-card-title">Requested blocks</h3>
            </div>
            <div className="ui-table-wrap">
              <table className="text-left text-sm">
                <thead>
                  <tr>
                    <th>Block</th>
                    <th className="text-right">Quantity</th>
                    <th className="text-right">List price</th>
                    <th className="text-right">Estimate</th>
                  </tr>
                </thead>
                <tbody>
                  {quote.items.map((i) => {
                    const price = Number(i.blockType.defaultUnitPrice);
                    return (
                      <tr key={i.id}>
                        <td>
                          {i.blockType.name}
                          <span className="ml-1.5 text-xs font-normal text-slate-400">
                            {i.blockType.size}
                          </span>
                        </td>
                        <td className="text-right">
                          {i.quantity
                            ? i.quantity.toLocaleString()
                            : "Not given"}
                        </td>
                        <td className="text-right">{money(price)}</td>
                        <td className="text-right font-semibold text-slate-900">
                          {i.quantity ? money(price * i.quantity) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {quote.projectDetails && (
              <div className="border-t border-border p-5">
                <p className="ui-label">Project details</p>
                <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">
                  {quote.projectDetails}
                </p>
              </div>
            )}
          </section>

          {/* timeline */}
          <section className="ui-card p-5">
            <h3 className="ui-card-title mb-4">Timeline</h3>
            <ol className="space-y-3 text-sm">
              <TimelineRow done label="Request received" at={quote.createdAt} />
              <TimelineRow
                done={!!quote.contactedAt}
                label="Customer contacted"
                at={quote.contactedAt}
              />
              <TimelineRow
                done={!!quote.convertedAt}
                label={
                  quote.order
                    ? `Converted to ${quote.order.orderNumber}`
                    : "Converted to order"
                }
                at={quote.convertedAt}
              />
            </ol>
          </section>
        </div>
      </aside>
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
  wide,
}: {
  icon: typeof Phone;
  label: string;
  value: string | null;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="flex items-center gap-1.5 text-xs text-slate-500">
        <Icon className="h-3.5 w-3.5" /> {label}
      </dt>
      <dd className="mt-1 font-medium break-words text-slate-900">
        {value || "—"}
      </dd>
    </div>
  );
}

function TimelineRow({
  done,
  label,
  at,
}: {
  done: boolean;
  label: string;
  at?: string | null;
}) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
          done
            ? "bg-emerald-50 text-emerald-600"
            : "bg-slate-100 text-slate-300"
        }`}
      >
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <span className={done ? "text-slate-800" : "text-slate-400"}>
        {label}
      </span>
      <span className="ml-auto flex items-center gap-1 text-xs text-slate-400">
        {at && <CalendarDays className="h-3 w-3" />}
        {at ? dateTime(at) : "—"}
      </span>
    </li>
  );
}

/* ==========================================================================
   Convert form
   ========================================================================== */

function ConvertForm({
  quote,
  onCancel,
  onDone,
}: {
  quote: Quote;
  onCancel: () => void;
  onDone: (q: Quote) => void;
}) {
  const [clientName, setClientName] = useState(quote.fullName);
  const [city, setCity] = useState(quote.city ?? "");
  const [deliveryAddress, setDeliveryAddress] = useState(
    quote.deliveryAddress ?? "",
  );
  const [items, setItems] = useState(
    quote.items.map((i) => ({
      blockTypeId: i.blockTypeId,
      name: `${i.blockType.name} (${i.blockType.size})`,
      quantity: i.quantity ? String(i.quantity) : "",
      unitPrice: String(Number(i.blockType.defaultUnitPrice)),
    })),
  );
  const [discount, setDiscount] = useState("0");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [promisedDeliveryDate, setPromisedDeliveryDate] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [saving, setSaving] = useState(false);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, i) =>
          sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0),
        0,
      ),
    [items],
  );
  const total = Math.max(
    0,
    subtotal - (Number(discount) || 0) + (Number(deliveryFee) || 0),
  );

  const valid =
    clientName.trim() &&
    deliveryAddress.trim() &&
    items.every((i) => Number(i.quantity) > 0 && Number(i.unitPrice) >= 0);

  const submit = async () => {
    if (!valid) {
      toast.error("Fill the client details and a quantity for every block");
      return;
    }
    setSaving(true);
    try {
      const res = await api.post(`/api/v1/quote-requests/${quote.id}/convert`, {
        clientName: clientName.trim(),
        city: city.trim() || undefined,
        deliveryAddress: deliveryAddress.trim(),
        items: items.map((i) => ({
          blockTypeId: i.blockTypeId,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
        discount: Number(discount) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        ...(promisedDeliveryDate && { promisedDeliveryDate }),
        ...(deliveryInstructions.trim() && {
          deliveryInstructions: deliveryInstructions.trim(),
        }),
      });
      toast.success(res.data?.message || "Order created");
      onDone(res.data.data.quote);
    } catch (error) {
      toast.error(errorMessage(error, "Could not convert the request"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ui-card border-brand-200 p-5 ring-4 ring-primary/5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="ui-card-title">Convert to order</h3>
          <p className="ui-card-subtitle">
            The client is matched by phone ({quote.phone}). A new client is
            created if none exists.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="ui-btn ui-btn-ghost ui-btn-icon"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="ui-label ui-label-required">Client name</label>
          <input
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="ui-input"
          />
        </div>
        <div>
          <label className="ui-label">City</label>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Douala"
            className="ui-input"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="ui-label ui-label-required">Delivery address</label>
          <input
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Neighbourhood, landmark…"
            className="ui-input"
          />
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <p className="ui-label">Items</p>
        {items.map((item, idx) => (
          <div
            key={item.blockTypeId}
            className="grid items-center gap-2 rounded-lg border border-border bg-slate-50/60 p-3 sm:grid-cols-[1fr_120px_130px]"
          >
            <span className="text-sm font-medium text-slate-800">
              {item.name}
            </span>
            <input
              type="number"
              min={1}
              value={item.quantity}
              onChange={(e) =>
                setItems((prev) =>
                  prev.map((p, i) =>
                    i === idx ? { ...p, quantity: e.target.value } : p,
                  ),
                )
              }
              placeholder="Qty"
              aria-label="Quantity"
              className="ui-input ui-input-sm"
            />
            <input
              type="number"
              min={0}
              value={item.unitPrice}
              onChange={(e) =>
                setItems((prev) =>
                  prev.map((p, i) =>
                    i === idx ? { ...p, unitPrice: e.target.value } : p,
                  ),
                )
              }
              aria-label="Unit price"
              className="ui-input ui-input-sm"
            />
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label className="ui-label">Discount Prices (XAF)</label>
          <input
            type="number"
            min={0}
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="ui-input"
          />
        </div>
        <div>
          <label className="ui-label">Delivery fees (XAF)</label>
          <input
            type="number"
            min={0}
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            className="ui-input"
          />
        </div>
        <div>
          <label className="ui-label">Promised delivery dates</label>
          <input
            type="date"
            value={promisedDeliveryDate}
            onChange={(e) => setPromisedDeliveryDate(e.target.value)}
            className="ui-input"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="ui-label">Delivery instructions</label>
          <input
            value={deliveryInstructions}
            onChange={(e) => setDeliveryInstructions(e.target.value)}
            placeholder="Optional"
            className="ui-input"
          />
        </div>
      </div>

      <div className="ui-form-actions">
        <div className="text-sm text-slate-600">
          Subtotal {money(subtotal)} ·{" "}
          <span className="font-bold text-slate-900">Total {money(total)}</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="ui-btn ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !valid}
            onClick={submit}
            className="ui-btn ui-btn-primary"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            Create orders
          </button>
        </div>
      </div>
    </section>
  );
}
