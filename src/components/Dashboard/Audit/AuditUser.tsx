"use client";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";

import api from "@/lib/axios";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

// =====================================================
// TYPES
// =====================================================

interface AuditUser {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
}

interface AuditLog {
  id: string;
  entity: string;
  entityId?: string | null;
  action: string;
  userId?: string | null;
  user?: AuditUser | null;
  createdAt: string;
  details?: unknown;
  changes?: unknown;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
}

interface AuditResponse {
  data: AuditLog[];
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
}

type ExportType = "excel" | "pdf" | null;

// =====================================================
// HELPERS
// =====================================================

const inputClass =
  "ui-input";

const todayStamp = () => new Date().toISOString().slice(0, 10);

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
};

const formatLabel = (value?: string | null) =>
  value ? value.replaceAll("_", " ") : "—";

const safeJson = (value: unknown): string => {
  if (typeof value === "string") return value;

  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
};

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
};

function getPagination(page: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | "...")[] = [1];

  if (page > 3) pages.push("...");

  for (
    let i = Math.max(2, page - 1);
    i <= Math.min(totalPages - 1, page + 1);
    i++
  ) {
    pages.push(i);
  }

  if (page < totalPages - 2) pages.push("...");

  pages.push(totalPages);

  return pages;
}

const actionClass = (action: string) => {
  const normalized = action.toUpperCase();

  if (normalized.includes("DELETE") || normalized.includes("CANCEL")) {
    return "bg-red-50 text-red-700 ring-red-600/20";
  }

  if (normalized.includes("CREATE")) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  }

  if (normalized.includes("UPDATE")) {
    return "bg-amber-50 text-amber-700 ring-amber-600/20";
  }

  return "bg-brand-50 text-brand-700 ring-brand-600/20";
};

// =====================================================
// COMPONENT
// =====================================================

export default function AuditLogsPage() {
  const token = useSelector(useCurrentToken);

  const [rows, setRows] = useState<AuditLog[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);

  const [searchTerm, setSearchTerm] = useState("");
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<ExportType>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  // =====================================================
  // FETCH AUDIT LOGS
  // =====================================================

  const fetchLogs = useCallback(
    async (showToast = false) => {
      if (!token) return;

      setLoading(true);

      try {
        const params: Record<string, string | number> = {
          page,
          limit,
        };

        if (searchTerm.trim()) params.searchTerm = searchTerm.trim();
        if (entity) params.entity = entity;
        if (action) params.action = action;
        if (from) params.from = from;
        if (to) params.to = to;

        const response = await api.get<AuditResponse>("/api/v1/audit-logs", {
          params,
        });

        const result = response.data;

        setRows(result.data ?? []);
        setTotal(result.meta?.total ?? result.data?.length ?? 0);

        if (showToast) toast.success("Audit logs refreshed");
      } catch (error: any) {
        toast.error(
          error?.response?.data?.message || "Failed to load audit logs",
        );
      } finally {
        setLoading(false);
      }
    },
    [token, page, limit, searchTerm, entity, action, from, to],
  );

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  // =====================================================
  // FILTER OPTIONS
  // =====================================================

  const entityOptions = useMemo(
    () => [...new Set(rows.map((item) => item.entity).filter(Boolean))].sort(),
    [rows],
  );

  const actionOptions = useMemo(
    () => [...new Set(rows.map((item) => item.action).filter(Boolean))].sort(),
    [rows],
  );

  // =====================================================
  // FETCH ALL MATCHING ROWS FOR EXPORT
  // =====================================================

  const fetchAll = async (): Promise<AuditLog[]> => {
    const allRows: AuditLog[] = [];
    const exportLimit = 100;

    for (let currentPage = 1; ; currentPage++) {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: exportLimit,
      };

      if (searchTerm.trim()) params.searchTerm = searchTerm.trim();
      if (entity) params.entity = entity;
      if (action) params.action = action;
      if (from) params.from = from;
      if (to) params.to = to;

      const response = await api.get<AuditResponse>("/api/v1/audit-logs", {
        params,
      });

      const result = response.data;
      const batch = result.data ?? [];

      allRows.push(...batch);

      const totalRecords = result.meta?.total;

      if (
        batch.length === 0 ||
        (typeof totalRecords === "number" && allRows.length >= totalRecords) ||
        (typeof totalRecords !== "number" && batch.length < exportLimit)
      ) {
        break;
      }
    }

    return allRows;
  };

  // =====================================================
  // EXPORT EXCEL
  // =====================================================

  const exportExcel = async () => {
    setExporting("excel");

    try {
      const data = await fetchAll();

      if (!data.length) {
        toast.error("No audit logs to export");
        return;
      }

      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "Gilbrice Blocks";
      workbook.created = new Date();

      const sheet = workbook.addWorksheet("Audit Logs");

      sheet.columns = [
        { header: "Action", key: "action", width: 22 },
        { header: "Entity", key: "entity", width: 22 },
        { header: "Entity ID", key: "entityId", width: 32 },
        { header: "User", key: "user", width: 28 },
        { header: "Email", key: "email", width: 32 },
        { header: "Role", key: "role", width: 22 },
        { header: "Date", key: "date", width: 25 },
        { header: "Details", key: "details", width: 45 },
      ];

      data.forEach((item) => {
        sheet.addRow({
          action: item.action,
          entity: item.entity,
          entityId: item.entityId ?? "",
          user: item.user?.name ?? "Unknown user",
          email: item.user?.email ?? "",
          role: item.user?.role ?? "",
          date: formatDate(item.createdAt),
          details: safeJson(item.details ?? item.changes ?? item.metadata),
        });
      });

      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2563EB" },
      };

      sheet.views = [{ state: "frozen", ySplit: 1 }];
      sheet.autoFilter = {
        from: "A1",
        to: "H1",
      };

      const buffer = await workbook.xlsx.writeBuffer();

      saveBlob(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `audit-logs-${todayStamp()}.xlsx`,
      );

      toast.success("Excel file downloaded");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Could not export Excel file",
      );
    } finally {
      setExporting(null);
    }
  };

  // =====================================================
  // EXPORT PDF
  // =====================================================

  const exportPdf = async () => {
    setExporting("pdf");

    try {
      const data = await fetchAll();

      if (!data.length) {
        toast.error("No audit logs to export");
        return;
      }

      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({
        orientation: "landscape",
        unit: "pt",
        format: "a4",
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      doc.setFontSize(16);
      doc.text("Audit Logs", 40, 40);

      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text(`Records: ${data.length} | Generated: ${todayStamp()}`, 40, 58);

      autoTable(doc, {
        startY: 72,
        head: [["Action", "Entity", "Entity ID", "User", "Role", "Date"]],
        body: data.map((item) => [
          formatLabel(item.action),
          item.entity,
          item.entityId ?? "—",
          item.user?.name ?? item.user?.email ?? "Unknown user",
          formatLabel(item.user?.role),
          formatDate(item.createdAt),
        ]),
        styles: {
          fontSize: 7,
          cellPadding: 5,
          overflow: "linebreak",
        },
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: 255,
        },
        alternateRowStyles: {
          fillColor: [249, 250, 251],
        },
        margin: { left: 40, right: 40, bottom: 36 },
        didDrawPage: (pageData) => {
          doc.setFontSize(8);
          doc.setTextColor(107, 114, 128);

          doc.text(
            `Page ${pageData.pageNumber}`,
            pageWidth - 40,
            pageHeight - 18,
            { align: "right" },
          );
        },
      });

      doc.save(`audit-logs-${todayStamp()}.pdf`);
      toast.success("PDF downloaded");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not export PDF");
    } finally {
      setExporting(null);
    }
  };

  // =====================================================
  // RESET FILTERS
  // =====================================================

  const resetFilters = () => {
    setSearchTerm("");
    setEntity("");
    setAction("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  // =====================================================
  // RENDER
  // =====================================================
  const logSections: { heading: string; value: unknown }[] = selectedLog
    ? [
        { heading: "Details", value: selectedLog.details },
        { heading: "Changes", value: selectedLog.changes },
        { heading: "Before", value: selectedLog.before },
        { heading: "After", value: selectedLog.after },
        { heading: "Metadata", value: selectedLog.metadata },
      ]
    : [];
  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="System Activity"
        title="Audit Logs"
        description="Track user activities and review system changes."
        icon={ShieldCheck}
        actions={
          <>
            <button
              type="button"
              onClick={exportPdf}
              disabled={!!exporting || loading}
              className="ui-btn ui-btn-banner"
            >
              {exporting === "pdf" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <FileText size={16} />
              )}
              Export PDF
            </button>

            <button
              type="button"
              onClick={exportExcel}
              disabled={!!exporting || loading}
              className="ui-btn ui-btn-banner-solid"
            >
              {exporting === "excel" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <FileSpreadsheet size={16} />
              )}
              Export Excel
            </button>
          </>
        }
      />

      <PageWorkspace
        asideTitle="Activity overview"
        aside={
          <>
            <StatTile
              label="Total audit records"
              value={total.toLocaleString()}
              hint="All recorded actions"
              icon={Activity}
              tone="brand"
            />
            <StatTile
              label="Records on this page"
              value={rows.length.toLocaleString()}
              hint="Current page"
              icon={ShieldCheck}
              tone="emerald"
            />
          </>
        }
      >
      {/* FILTERS */}

      <div className="ui-card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Filters</h2>
            <p className="mt-1 text-xs text-slate-500">
              Narrow down the audit records.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void fetchLogs(true)}
            disabled={loading}
            className="ui-btn ui-btn-secondary"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="ui-form-grid">
          <div className="relative xl:col-span-2">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
              }}
              placeholder="Search logs..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={entity}
            onChange={(event) => {
              setEntity(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">All entities</option>
            {entityOptions.map((value) => (
              <option key={value} value={value}>
                {formatLabel(value)}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">All actions</option>
            {actionOptions.map((value) => (
              <option key={value} value={value}>
                {formatLabel(value)}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          />

          <input
            type="date"
            aria-label="To date"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          />

          <button
            type="button"
            onClick={resetFilters}
            className="ui-btn ui-btn-secondary"
          >
            Clear filters
          </button>
        </div>
      </div>

      {/* TABLE */}

      <div className="overflow-hidden ui-card">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-900">Activity history</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {rows.length} of {total.toLocaleString()} records
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
            <Activity size={14} />
            Page {page} of {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Action</th>
                <th className="px-5 py-4 font-semibold">Entity</th>
                <th className="px-5 py-4 font-semibold">User</th>
                <th className="px-5 py-4 font-semibold">Entity ID</th>
                <th className="px-5 py-4 font-semibold">Date & time</th>
                <th className="px-5 py-4 text-right font-semibold">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Loader2
                      size={24}
                      className="mx-auto animate-spin text-brand-600"
                    />
                    <p className="mt-3 text-sm text-slate-500">
                      Loading audit logs...
                    </p>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                      <Activity size={22} />
                    </div>
                    <p className="mt-3 font-medium text-slate-700">
                      No audit logs found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try changing your search or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/80">
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 ring-inset ${actionClass(item.action)}`}
                      >
                        {formatLabel(item.action)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-medium text-slate-800">
                        {formatLabel(item.entity)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-800">
                        {item.user?.name || "Unknown user"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.user?.email || "—"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className="font-mono text-xs text-slate-500"
                        title={item.entityId ?? ""}
                      >
                        {item.entityId
                          ? `${item.entityId.slice(0, 12)}${item.entityId.length > 12 ? "…" : ""}`
                          : "—"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      <span className="whitespace-nowrap">
                        {formatDate(item.createdAt)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(item)}
                        className="ui-btn ui-btn-secondary ui-btn-sm"
                      >
                        <Eye size={14} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            {total === 0
              ? "No records"
              : `Showing ${(page - 1) * limit + 1}–${Math.min(
                  page * limit,
                  total,
                )} of ${total.toLocaleString()}`}
          </p>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="ui-btn ui-btn-secondary ui-btn-icon"
              aria-label="Previous page"
            >
              <ArrowLeft size={16} />
            </button>

            {getPagination(page, totalPages).map((item, index) =>
              item === "..." ? (
                <span key={`ellipsis-${index}`} className="px-2 text-slate-400">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  disabled={loading}
                  onClick={() => setPage(item)}
                  className={`min-w-9 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    page === item
                      ? "bg-brand-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {item}
                </button>
              ),
            )}

            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              className="ui-btn ui-btn-secondary ui-btn-icon"
              aria-label="Next page"
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>

      </PageWorkspace>

      {/* DETAILS MODAL */}

      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-log-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h2
                  id="audit-log-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Audit log details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Review the recorded activity.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Action
                  </p>
                  <div className="mt-2">
                    <span
                      className={`inline-flex rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 ring-inset ${actionClass(selectedLog.action)}`}
                    >
                      {formatLabel(selectedLog.action)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Entity
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">
                    {formatLabel(selectedLog.entity)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    User
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">
                    {selectedLog.user?.name || "Unknown user"}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    {selectedLog.user?.email || "—"}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Role: {formatLabel(selectedLog.user?.role)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Date & time
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-900">
                    {formatDate(selectedLog.createdAt)}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Log ID
                </p>
                <p className="break-all rounded-xl bg-slate-50 p-3 font-mono text-xs text-slate-700">
                  {selectedLog.id}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Entity ID
                </p>
                <p className="break-all rounded-xl bg-slate-50 p-3 font-mono text-xs text-slate-700">
                  {selectedLog.entityId || "—"}
                </p>
              </div>

              {logSections
                .filter(({ value }) => value !== undefined && value !== null)
                .map(({ heading, value }) => (
                  <div key={heading}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {heading}
                    </p>

                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                      {safeJson(value)}
                    </pre>
                  </div>
                ))}
            </div>

            <div className="flex justify-end border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="ui-btn ui-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
