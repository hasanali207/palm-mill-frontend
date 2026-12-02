"use client";

import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FileText,
  Info,
  Loader2,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";

import PdfPreviewModal from "@/components/shared/PdfPreviewModal";
import api from "@/lib/axios";
import { getReceiptPdfBlob } from "@/lib/pdf/receiptPdf";
import { getReportPdfBlob } from "@/lib/pdf/reportPdf";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

type PaymentMethod =
  | "CASH"
  | "MTN_MOBILE_MONEY"
  | "ORANGE_MONEY"
  | "BANK_TRANSFER";

type PaymentType = "PAYMENT" | "REFUND";

interface Payment {
  id: string;
  paymentNumber: string;
  type: PaymentType;
  status: string;
  method: PaymentMethod;
  amount: string | number;
  paymentDate: string;
  reference?: string | null;
  notes?: string | null;
  orderId: string;
  order?: { orderNumber: string; client?: { name: string } };
  receivedBy?: { id: string; name: string };
}

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "MTN_MOBILE_MONEY", label: "MTN Mobile Money" },
  { value: "ORANGE_MONEY", label: "Orange Money" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
];

const methodLabel = (m: string) =>
  METHODS.find((x) => x.value === m)?.label ?? m.replaceAll("_", " ");

const typeStyle: Record<PaymentType, string> = {
  PAYMENT: "bg-green-50 text-green-700 ring-green-600/20",
  REFUND: "bg-orange-50 text-orange-700 ring-orange-600/20",
};

const money = (value: number | string | undefined) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 0,
  })} FCFA`;

const dateFormat = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB") : "—";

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

const inputClass = "ui-input";

export default function AllPayments() {
  const token = useSelector(useCurrentToken);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [pdf, setPdf] = useState<{
    blob: Blob;
    fileName: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [receiptFor, setReceiptFor] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const fetchPayments = useCallback(async () => {
    if (!token) return;

    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));

      if (searchTerm.trim()) params.set("searchTerm", searchTerm.trim());
      if (methodFilter) params.set("method", methodFilter);
      if (typeFilter) params.set("type", typeFilter);

      const res = await api.get(`/api/v1/payments?${params.toString()}`);

      const serverTotal = Number(res.data?.meta?.total) || 0;
      const pages = Math.max(1, Math.ceil(serverTotal / limit));

      setPayments(res.data?.data || []);
      setTotal(serverTotal);
      setTotalPages(pages);

      if (page > pages) setPage(pages);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, [token, page, limit, searchTerm, methodFilter, typeFilter]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const pages = getPagination(page, totalPages);

  // ---------------- receipt for one payment ----------------
  const printReceipt = async (p: Payment) => {
    setReceiptFor(p.id);
    try {
      // order totals make the receipt more useful; carry on without them if not allowed
      const order = await api
        .get(`/api/v1/orders/${p.orderId}`)
        .then((r) => r.data?.data)
        .catch(() => null);

      const { blob, fileName } = await getReceiptPdfBlob(p, order);
      setPdf({
        blob,
        fileName,
        title: `${p.type === "REFUND" ? "Refund receipt" : "Receipt"} · ${p.paymentNumber}`,
        subtitle: p.order?.client?.name,
      });
    } catch (error: any) {
      console.error(error);
      toast.error(
        error?.response?.data?.message || "Could not create the receipt",
      );
    } finally {
      setReceiptFor(null);
    }
  };

  // ---------------- whole list (current filters) ----------------
  const exportList = async () => {
    setExporting(true);
    try {
      const all: Payment[] = [];
      for (let pageNo = 1; pageNo <= 200; pageNo++) {
        const params = new URLSearchParams({
          page: String(pageNo),
          limit: "100",
        });
        if (searchTerm.trim()) params.set("searchTerm", searchTerm.trim());
        if (methodFilter) params.set("method", methodFilter);
        if (typeFilter) params.set("type", typeFilter);

        const res = await api.get(`/api/v1/payments?${params.toString()}`);
        const list: Payment[] = res.data?.data || [];
        all.push(...list);
        if (!list.length || all.length >= (Number(res.data?.meta?.total) || 0))
          break;
      }

      if (!all.length) {
        toast.error("No payments to export");
        return;
      }

      const done = all.filter((p) => p.status === "COMPLETED");
      const inSum = done
        .filter((p) => p.type === "PAYMENT")
        .reduce((s, p) => s + Number(p.amount), 0);
      const outSum = done
        .filter((p) => p.type === "REFUND")
        .reduce((s, p) => s + Number(p.amount), 0);

      const { blob, fileName } = await getReportPdfBlob({
        title: "Payment history",
        fileName: `payments-${new Date().toISOString().slice(0, 10)}`,
        head: [
          "Payment No.",
          "Date",
          "Order",
          "Client",
          "Type",
          "Method",
          "Status",
          "Reference",
          "Received by",
          "Amount",
        ],
        body: all.map((p) => [
          p.paymentNumber,
          dateFormat(p.paymentDate),
          p.order?.orderNumber ?? "",
          p.order?.client?.name ?? "",
          p.type === "REFUND" ? "Refund" : "Payment",
          methodLabel(p.method),
          p.status.replaceAll("_", " "),
          p.reference ?? "",
          p.receivedBy?.name ?? "",
          p.type === "REFUND" ? -Number(p.amount) : Number(p.amount),
        ]),
        numeric: [9],
        totals: [9],
        filters: [
          searchTerm.trim() && `Search: ${searchTerm.trim()}`,
          methodFilter && `Method: ${methodLabel(methodFilter)}`,
          typeFilter &&
            `Type: ${typeFilter === "REFUND" ? "Refunds" : "Payments"}`,
        ].filter(Boolean) as string[],
        summary: [
          {
            label: "Records",
            value: all.length.toLocaleString("en-US"),
            tone: "ink",
          },
          { label: "Received", value: money(inSum), tone: "green" },
          { label: "Refunded", value: money(outSum), tone: "red" },
          { label: "Net", value: money(inSum - outSum), tone: "accent" },
        ],
      });

      setPdf({
        blob,
        fileName,
        title: "Payment history",
        subtitle: `${all.length} record(s)`,
      });
    } catch (error: any) {
      console.error(error);
      toast.error(
        error?.response?.data?.message || "Could not export payments",
      );
    } finally {
      setExporting(false);
    }
  };

  // Totals for the rows on this page only (the API does not return grand totals).
  const pageReceived = payments
    .filter((p) => p.type === "PAYMENT" && p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);

  const pageRefunded = payments
    .filter((p) => p.type === "REFUND" && p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Payments"
        title="Payment History"
        description="Every payment and refund recorded across all orders."
        icon={Wallet}
        actions={
          <button
            type="button"
            onClick={exportList}
            disabled={exporting || loading}
            className="ui-btn ui-btn-banner-solid"
          >
            {exporting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <FileText size={16} />
            )}
            Export PDF
          </button>
        }
      >
        <div className="flex max-w-2xl items-start gap-3 rounded-xl bg-white/75 p-3.5 text-sm text-slate-700 ring-1 ring-(--banner-border)">
          <Info size={18} className="mt-0.5 shrink-0 text-primary" />
          <p>
            To record a payment or issue a refund, open the order in All Orders
            and use the Payments section.
          </p>
        </div>
      </PageBanner>

      <PageWorkspace
        asideTitle="Payments overview"
        aside={
          <>
            <StatTile
              label="Total Records"
              value={total.toLocaleString()}
              hint="Payments and refunds"
              icon={Receipt}
              tone="brand"
            />
            <StatTile
              label="Received (this page)"
              value={money(pageReceived)}
              hint="Completed payments"
              icon={ArrowDownLeft}
              tone="emerald"
            />
            <StatTile
              label="Refunded (this page)"
              value={money(pageRefunded)}
              hint="Refunds issued"
              icon={ArrowUpRight}
              tone="amber"
            />
          </>
        }
      >
        {/* FILTERS */}

        <div className="ui-card p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_180px_auto]">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search payment no., reference or order..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All methods</option>
              {METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">Payments & refunds</option>
              <option value="PAYMENT">Payments</option>
              <option value="REFUND">Refunds</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setMethodFilter("");
                setTypeFilter("");
                setPage(1);
              }}
              className="ui-btn ui-btn-secondary"
            >
              Clear
            </button>
          </div>
        </div>

        {/* TABLE */}

        <div className="overflow-hidden ui-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">All Records</h2>
              <p className="mt-1 text-xs text-slate-500">{total} record(s)</p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={fetchPayments}
              className="ui-btn ui-btn-secondary"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Payment</th>
                  <th className="px-5 py-4 font-semibold">Order</th>
                  <th className="px-5 py-4 font-semibold">Method</th>
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Type</th>
                  <th className="px-5 py-4 text-right font-semibold">Amount</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Receipt
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <Loader2
                        size={28}
                        className="mx-auto animate-spin text-brand-600"
                      />
                      <p className="mt-3 text-sm text-slate-500">
                        Loading payments...
                      </p>
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <Wallet size={34} className="mx-auto text-slate-300" />
                      <p className="mt-3 font-semibold text-slate-700">
                        No payments found
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Payments recorded on orders will show up here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const isRefund = p.type === "REFUND";

                    return (
                      <tr
                        key={p.id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {p.paymentNumber}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {p.reference
                              ? `Ref: ${p.reference}`
                              : "No reference"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {p.order?.orderNumber || "—"}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {p.order?.client?.name || "—"}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {methodLabel(p.method)}
                          {p.receivedBy?.name && (
                            <p className="mt-1 text-xs text-slate-400">
                              by {p.receivedBy.name}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          <div className="flex items-center gap-2">
                            <CalendarDays
                              size={14}
                              className="text-slate-400"
                            />
                            {dateFormat(p.paymentDate)}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                              typeStyle[p.type] || "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isRefund ? "Refund" : "Payment"}
                          </span>
                          {p.status !== "COMPLETED" && (
                            <span className="ml-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {p.status.replaceAll("_", " ")}
                            </span>
                          )}
                        </td>

                        <td
                          className={`px-5 py-4 text-right font-semibold ${
                            isRefund ? "text-orange-700" : "text-slate-900"
                          }`}
                        >
                          {isRefund ? "− " : ""}
                          {money(p.amount)}
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => printReceipt(p)}
                            disabled={receiptFor !== null}
                            className="ui-btn ui-btn-soft ui-btn-sm"
                          >
                            {receiptFor === p.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Printer size={14} />
                            )}
                            Receipt
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}

          <div className="flex flex-col gap-4 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Showing{" "}
              <strong className="text-slate-900">
                {total === 0 ? 0 : (page - 1) * limit + 1}
              </strong>{" "}
              -{" "}
              <strong className="text-slate-900">
                {Math.min(page * limit, total)}
              </strong>{" "}
              of <strong className="text-slate-900">{total}</strong>
            </p>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="ui-btn ui-btn-secondary ui-btn-sm"
              >
                <ArrowLeft size={15} />
                Prev
              </button>

              {pages.map((item, index) =>
                item === "..." ? (
                  <span
                    key={`dots-${index}`}
                    className="flex h-9 w-9 items-center justify-center text-slate-400"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    type="button"
                    key={item}
                    disabled={loading}
                    onClick={() => setPage(item)}
                    className={`h-9 min-w-9 rounded-lg px-2 text-sm font-semibold ${
                      page === item
                        ? "bg-brand-600 text-white"
                        : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item}
                  </button>
                ),
              )}

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="ui-btn ui-btn-secondary ui-btn-sm"
              >
                Next
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </PageWorkspace>

      <PdfPreviewModal
        open={!!pdf}
        pdfBlob={pdf?.blob ?? null}
        fileName={pdf?.fileName ?? ""}
        title={pdf?.title}
        subtitle={pdf?.subtitle}
        onClose={() => setPdf(null)}
      />
    </div>
  );
}
