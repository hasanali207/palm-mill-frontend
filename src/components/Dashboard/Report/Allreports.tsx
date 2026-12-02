"use client";

import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";

import PdfPreviewModal from "@/components/shared/PdfPreviewModal";
import api from "@/lib/axios";
import { getReportPdfBlob } from "@/lib/pdf/reportPdf";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

// =====================================================
// TYPES
// =====================================================

type Tab = "orders" | "payments";

interface Option {
  id: string;
  name: string;
}

interface ReportOrder {
  id: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  discount: string | number;
  deliveryFee: string | number;
  client?: { name: string; city?: string };
  salesRep?: { name: string };
  items: {
    quantity: number;
    unitPrice: string | number;
    blockType?: { name: string };
  }[];
  // needs `payments: true` in reportService.orders include (see note)
  payments?: { type: string; status: string; amount: string | number }[];
}

interface ReportPayment {
  id: string;
  paymentNumber: string;
  paymentDate: string;
  type: string;
  status: string;
  method: string;
  amount: string | number;
  reference?: string | null;
  order?: { orderNumber: string; client?: { name: string } };
  receivedBy?: { name: string };
}

type Cell = string | number;

const ORDER_STATUSES = [
  "CONFIRMED",
  "SCHEDULED",
  "IN_PRODUCTION",
  "CURING",
  "READY_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

const METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "MTN_MOBILE_MONEY", label: "MTN Mobile Money" },
  { value: "ORANGE_MONEY", label: "Orange Money" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
];

const ORDER_HEAD = [
  "Order Number",
  "Order Date",
  "Client",
  "City",
  "Status",
  "Block Items",
  "Subtotal",
  "Discount",
  "Delivery Fee",
  "Total",
  "Paid",
  "Balance",
  "Sales Representative",
];

const PAYMENT_HEAD = [
  "Payment Number",
  "Date",
  "Order Number",
  "Client",
  "Type",
  "Method",
  "Status",
  "Amount",
  "Reference",
  "Received By",
];

const ORDER_NUMERIC = [6, 7, 8, 9, 10, 11];
const PAYMENT_NUMERIC = [7];

// =====================================================
// HELPERS
// =====================================================

const money = (value: number | string | undefined) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 0,
  })} FCFA`;

const dateFormat = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB") : "—";

const label = (value: string) => value.replaceAll("_", " ");

const todayStamp = () => new Date().toISOString().slice(0, 10);

const inputClass = "ui-input";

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

// Same maths as the backend CSV export
const orderTotals = (o: ReportOrder) => {
  const subtotal = o.items.reduce(
    (s, i) => s + Number(i.unitPrice) * i.quantity,
    0,
  );
  const total = subtotal - Number(o.discount) + Number(o.deliveryFee);
  const paid = (o.payments ?? []).reduce((s, p) => {
    if (p.status !== "COMPLETED") return s;
    if (p.type === "PAYMENT") return s + Number(p.amount);
    if (p.type === "REFUND") return s - Number(p.amount);
    return s;
  }, 0);

  return { subtotal, total, paid, balance: total - paid };
};

const orderRow = (o: ReportOrder): Cell[] => {
  const t = orderTotals(o);
  return [
    o.orderNumber,
    dateFormat(o.orderDate),
    o.client?.name ?? "",
    o.client?.city ?? "",
    label(o.status),
    o.items
      .map((i) => `${i.blockType?.name ?? "Block"} x ${i.quantity}`)
      .join("; "),
    t.subtotal,
    Number(o.discount),
    Number(o.deliveryFee),
    t.total,
    t.paid,
    t.balance,
    o.salesRep?.name ?? "",
  ];
};

const paymentRow = (p: ReportPayment): Cell[] => [
  p.paymentNumber,
  dateFormat(p.paymentDate),
  p.order?.orderNumber ?? "",
  p.order?.client?.name ?? "",
  p.type,
  METHODS.find((m) => m.value === p.method)?.label ?? label(p.method),
  p.status,
  Number(p.amount),
  p.reference ?? "",
  p.receivedBy?.name ?? "",
];

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

// =====================================================
// COMPONENT
// =====================================================

export default function AllReports() {
  const token = useSelector(useCurrentToken);

  const [tab, setTab] = useState<Tab>("orders");

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [clientId, setClientId] = useState("");
  const [blockTypeId, setBlockTypeId] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [method, setMethod] = useState("");

  const [clients, setClients] = useState<Option[]>([]);
  const [blockTypes, setBlockTypes] = useState<Option[]>([]);

  const [rows, setRows] = useState<(ReportOrder | ReportPayment)[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [pdf, setPdf] = useState<{
    blob: Blob;
    fileName: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  // filter dropdown options
  useEffect(() => {
    if (!token) return;

    const load = async () => {
      const [clientRes, blockRes] = await Promise.allSettled([
        api.get(`/api/v1/clients?page=1&limit=100`),
        api.get(`/api/v1/block-types`),
      ]);

      if (clientRes.status === "fulfilled") {
        setClients(clientRes.value.data?.data || []);
      }
      if (blockRes.status === "fulfilled") {
        setBlockTypes(blockRes.value.data?.data || []);
      }
    };

    load();
  }, [token]);

  const buildParams = useCallback(
    (pageNo: number, pageSize: number) => {
      const params = new URLSearchParams();
      params.set("page", String(pageNo));
      params.set("limit", String(pageSize));

      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (clientId) params.set("clientId", clientId);
      if (blockTypeId) params.set("blockTypeId", blockTypeId);

      if (tab === "orders" && orderStatus) params.set("status", orderStatus);
      if (tab === "payments" && method) params.set("method", method);

      return params;
    },
    [tab, from, to, clientId, blockTypeId, orderStatus, method],
  );

  // The report API wraps its result as data: { meta, data }
  const unwrap = (res: any) => {
    const body = res.data?.data;
    return {
      list: Array.isArray(body) ? body : (body?.data ?? []),
      count: Number(body?.meta?.total ?? res.data?.meta?.total) || 0,
    };
  };

  const fetchReport = useCallback(async () => {
    if (!token) return;

    setLoading(true);

    try {
      const res = await api.get(
        `/api/v1/reports/${tab}?${buildParams(page, limit).toString()}`,
      );
      const { list, count } = unwrap(res);

      setRows(list);
      setTotal(count);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [token, tab, page, limit, buildParams]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // collect every page for export
  const fetchAll = async () => {
    const pageSize = 100;
    const all: any[] = [];
    let pageNo = 1;

    while (pageNo <= 200) {
      const res = await api.get(
        `/api/v1/reports/${tab}?${buildParams(pageNo, pageSize).toString()}`,
      );
      const { list, count } = unwrap(res);

      all.push(...list);

      if (!list.length || all.length >= count) break;
      pageNo += 1;
    }

    return all;
  };

  const tableData = (data: any[]) =>
    tab === "orders"
      ? {
          head: ORDER_HEAD,
          body: (data as ReportOrder[]).map(orderRow),
          numeric: ORDER_NUMERIC,
        }
      : {
          head: PAYMENT_HEAD,
          body: (data as ReportPayment[]).map(paymentRow),
          numeric: PAYMENT_NUMERIC,
        };

  // =====================================================
  // EXPORT: EXCEL
  // =====================================================

  const exportExcel = async () => {
    setExporting("excel");

    try {
      const data = await fetchAll();

      if (!data.length) {
        toast.error("No rows to export");
        return;
      }

      const { head, body, numeric } = tableData(data);

      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(
        tab === "orders" ? "Orders" : "Payments",
      );

      sheet.columns = head.map((title, i) => ({
        header: title,
        key: `c${i}`,
        width: Math.min(
          40,
          Math.max(
            title.length,
            ...body.map((r) => String(r[i] ?? "").length),
          ) + 2,
        ),
      }));

      body.forEach((r) => sheet.addRow(r));

      sheet.getRow(1).font = { bold: true };
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      numeric.forEach((i) => {
        sheet.getColumn(i + 1).numFmt = "#,##0";
      });

      const buffer = await workbook.xlsx.writeBuffer();
      saveBlob(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `${tab}-report-${todayStamp()}.xlsx`,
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
  // EXPORT: PDF
  // =====================================================

  const exportPdf = async () => {
    setExporting("pdf");

    try {
      const data = await fetchAll();

      if (!data.length) {
        toast.error("No rows to export");
        return;
      }

      const { head, body, numeric } = tableData(data);
      const title = tab === "orders" ? "Orders report" : "Payments report";

      // summary for the whole export (not just this page)
      let summary: {
        label: string;
        value: string;
        tone?: "accent" | "green" | "red" | "ink";
      }[];
      if (tab === "orders") {
        const t = (data as ReportOrder[]).map(orderTotals);
        const value = t.reduce((a, x) => a + x.total, 0);
        const paid = t.reduce((a, x) => a + x.paid, 0);
        summary = [
          {
            label: "Orders",
            value: data.length.toLocaleString("en-US"),
            tone: "ink",
          },
          { label: "Order value", value: money(value), tone: "accent" },
          { label: "Paid", value: money(paid), tone: "green" },
          { label: "Balance", value: money(value - paid), tone: "red" },
        ];
      } else {
        const done = (data as ReportPayment[]).filter(
          (p) => p.status === "COMPLETED",
        );
        const inSum = done
          .filter((p) => p.type === "PAYMENT")
          .reduce((a, p) => a + Number(p.amount), 0);
        const outSum = done
          .filter((p) => p.type === "REFUND")
          .reduce((a, p) => a + Number(p.amount), 0);
        summary = [
          {
            label: "Payments",
            value: data.length.toLocaleString("en-US"),
            tone: "ink",
          },
          { label: "Received", value: money(inSum), tone: "green" },
          { label: "Refunded", value: money(outSum), tone: "red" },
          { label: "Net", value: money(inSum - outSum), tone: "accent" },
        ];
      }

      const filters = [
        clientId &&
          `Client: ${clients.find((c) => c.id === clientId)?.name ?? clientId}`,
        blockTypeId &&
          `Block: ${blockTypes.find((b) => b.id === blockTypeId)?.name ?? blockTypeId}`,
        tab === "orders" && orderStatus && `Status: ${label(orderStatus)}`,
        tab === "payments" &&
          method &&
          `Method: ${METHODS.find((m) => m.value === method)?.label ?? method}`,
      ].filter(Boolean) as string[];

      const { blob, fileName } = await getReportPdfBlob({
        title,
        fileName: `${tab}-report-${todayStamp()}`,
        head,
        body,
        numeric,
        totals: numeric,
        period: { from, to },
        filters,
        summary,
      });

      setPdf({ blob, fileName, title, subtitle: `${data.length} record(s)` });
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not export PDF");
    } finally {
      setExporting(null);
    }
  };

  // =====================================================
  // PAGE TOTALS (rows on this page only)
  // =====================================================

  const pageOrders = tab === "orders" ? (rows as ReportOrder[]) : [];
  const pagePayments = tab === "payments" ? (rows as ReportPayment[]) : [];

  const ordersTotal = pageOrders.reduce((s, o) => s + orderTotals(o).total, 0);
  const ordersPaid = pageOrders.reduce((s, o) => s + orderTotals(o).paid, 0);

  const received = pagePayments
    .filter((p) => p.type === "PAYMENT" && p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);
  const refunded = pagePayments
    .filter((p) => p.type === "REFUND" && p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);

  const pages = getPagination(page, totalPages);

  const resetFilters = () => {
    setFrom("");
    setTo("");
    setClientId("");
    setBlockTypeId("");
    setOrderStatus("");
    setMethod("");
    setPage(1);
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setRows([]);
    setTotal(0);
    setPage(1);
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Reports"
        title="Reports"
        description="Filter orders and payments, then export the full result."
        icon={BarChart3}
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
        asideTitle={tab === "orders" ? "Orders summary" : "Payments summary"}
        aside={
          <>
            <StatTile
              label="Total Records"
              value={total.toLocaleString()}
              hint="Matching current filters"
              icon={ListChecks}
              tone="brand"
            />
            <StatTile
              label={
                tab === "orders"
                  ? "Order value (this page)"
                  : "Received (this page)"
              }
              value={money(tab === "orders" ? ordersTotal : received)}
              icon={tab === "orders" ? ClipboardList : ArrowDownLeft}
              tone="sky"
            />
            <StatTile
              label={
                tab === "orders" ? "Paid (this page)" : "Refunded (this page)"
              }
              value={money(tab === "orders" ? ordersPaid : refunded)}
              icon={tab === "orders" ? CheckCircle2 : ArrowUpRight}
              tone={tab === "orders" ? "emerald" : "amber"}
            />
          </>
        }
      >
        {/* TABS */}

        <div className="ui-tabs">
          {(["orders", "payments"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => switchTab(t)}
              data-active={tab === t}
              className="ui-tab px-5"
            >
              {t === "orders" ? "Orders" : "Payments"}
            </button>
          ))}
        </div>

        {/* FILTERS */}

        <div className="ui-card p-4">
          <div className="ui-form-grid">
            <div>
              <label className="ui-label">From</label>
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label className="ui-label">To</label>
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label className="ui-label">Client</label>
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                <option value="">All clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="ui-label">Block type</label>
              <select
                value={blockTypeId}
                onChange={(e) => {
                  setBlockTypeId(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                <option value="">All block types</option>
                {blockTypes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {tab === "orders" ? (
                <>
                  <label className="ui-label">Order status</label>
                  <select
                    value={orderStatus}
                    onChange={(e) => {
                      setOrderStatus(e.target.value);
                      setPage(1);
                    }}
                    className={inputClass}
                  >
                    <option value="">All statuses</option>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <label className="ui-label">Method</label>
                  <select
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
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
                </>
              )}
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                className="ui-btn ui-btn-secondary w-full"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* TABLE */}

        <div className="overflow-hidden ui-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">
                {tab === "orders" ? "Orders report" : "Payments report"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{total} record(s)</p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={fetchReport}
              className="ui-btn ui-btn-secondary"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            {tab === "orders" ? (
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Order</th>
                    <th className="px-5 py-4 font-semibold">Client</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Total
                    </th>
                    <th className="px-5 py-4 text-right font-semibold">Paid</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Balance
                    </th>
                    <th className="px-5 py-4 font-semibold">Sales rep</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <LoadingRow cols={7} />
                  ) : pageOrders.length === 0 ? (
                    <EmptyRow cols={7} />
                  ) : (
                    pageOrders.map((o) => {
                      const t = orderTotals(o);
                      return (
                        <tr key={o.id} className="hover:bg-slate-50/80">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {o.orderNumber}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {dateFormat(o.orderDate)}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-800">
                              {o.client?.name || "—"}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {o.client?.city || ""}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {label(o.status)}
                          </td>
                          <td className="px-5 py-4 text-right font-semibold text-slate-900">
                            {money(t.total)}
                          </td>
                          <td className="px-5 py-4 text-right text-green-700">
                            {money(t.paid)}
                          </td>
                          <td className="px-5 py-4 text-right font-semibold text-amber-700">
                            {money(t.balance)}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {o.salesRep?.name || "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Payment</th>
                    <th className="px-5 py-4 font-semibold">Order</th>
                    <th className="px-5 py-4 font-semibold">Method</th>
                    <th className="px-5 py-4 font-semibold">Type</th>
                    <th className="px-5 py-4 font-semibold">Received by</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <LoadingRow cols={6} />
                  ) : pagePayments.length === 0 ? (
                    <EmptyRow cols={6} />
                  ) : (
                    pagePayments.map((p) => {
                      const isRefund = p.type === "REFUND";
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/80">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {p.paymentNumber}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {dateFormat(p.paymentDate)}
                              {p.reference ? ` · Ref ${p.reference}` : ""}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-800">
                              {p.order?.orderNumber || "—"}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {p.order?.client?.name || ""}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {METHODS.find((m) => m.value === p.method)?.label ||
                              label(p.method)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                                isRefund
                                  ? "bg-orange-50 text-orange-700 ring-orange-600/20"
                                  : "bg-green-50 text-green-700 ring-green-600/20"
                              }`}
                            >
                              {isRefund ? "Refund" : "Payment"}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {p.receivedBy?.name || "—"}
                          </td>
                          <td
                            className={`px-5 py-4 text-right font-semibold ${
                              isRefund ? "text-orange-700" : "text-slate-900"
                            }`}
                          >
                            {isRefund ? "− " : ""}
                            {money(p.amount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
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

function LoadingRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-5 py-16 text-center">
        <Loader2 size={28} className="mx-auto animate-spin text-brand-600" />
        <p className="mt-3 text-sm text-slate-500">Loading report...</p>
      </td>
    </tr>
  );
}

function EmptyRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-5 py-16 text-center">
        <BarChart3 size={34} className="mx-auto text-slate-300" />
        <p className="mt-3 font-semibold text-slate-700">No records found</p>
        <p className="mt-1 text-sm text-slate-500">
          Try a wider date range or clear the filters.
        </p>
      </td>
    </tr>
  );
}
