"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  Factory,
  Loader2,
  Package,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  Truck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";

import api from "@/lib/axios";
import { useCan } from "@/lib/permissions";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import toast from "react-hot-toast";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";
import OrderPaymentPanel from "./OrderPaymentPanel";

import PdfPreviewModal from "@/components/shared/PdfPreviewModal";
import { getInvoicePdfBlob, type InvoiceOrder } from "@/lib/pdf/invoicePdf";

type OrderStatus =
  | "CONFIRMED"
  | "SCHEDULED"
  | "IN_PRODUCTION"
  | "CURING"
  | "READY_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

interface Client {
  id: string;
  name: string;
  phone: string;
  city: string;
  deliveryAddress: string;
}

interface BlockType {
  id: string;
  name: string;
  size?: string;
  defaultUnitPrice?: string | number;
  isActive?: boolean;
}

interface OrderItem {
  id: string;
  blockTypeId: string;
  quantity: number;
  unitPrice: string | number;
  blockType?: BlockType;
}

interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  clientId: string;
  client: Client;
  salesRepId?: string | null;
  items: OrderItem[];
  discount: string | number;
  deliveryFee: string | number;
  deliveryAddress: string;
  deliveryInstructions?: string | null;
  notes?: string | null;
  orderDate: string;
  plannedStartDate?: string | null;
  plannedCompletionDate?: string | null;
  promisedDeliveryDate?: string | null;
  cancellationReason?: string | null;
  subtotal?: number;
  total?: number;
  paid?: number;
  outstanding?: number;
  remainingProduction?: {
    blockTypeId: string;
    orderedQty: number;
    allocatedQty: number;
    remainingQty: number;
  }[];
  remainingDelivery?: {
    blockTypeId: string;
    orderedQty: number;
    deliveredQty: number;
  }[];
}

interface OrderFormItem {
  blockTypeId: string;
  quantity: number;
  unitPrice: number;
}

const STATUSES: OrderStatus[] = [
  "CONFIRMED",
  "SCHEDULED",
  "IN_PRODUCTION",
  "CURING",
  "READY_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  CONFIRMED: "SCHEDULED",
  SCHEDULED: "IN_PRODUCTION",
  IN_PRODUCTION: "CURING",
  CURING: "READY_FOR_DELIVERY",
};

const statusStyle: Record<OrderStatus, string> = {
  CONFIRMED: "bg-sky-50 text-sky-700 ring-sky-600/20",
  SCHEDULED: "bg-violet-50 text-violet-700 ring-violet-600/20",
  IN_PRODUCTION: "bg-amber-50 text-amber-700 ring-amber-600/20",
  CURING: "bg-orange-50 text-orange-700 ring-orange-600/20",
  READY_FOR_DELIVERY: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  DELIVERED: "bg-green-50 text-green-700 ring-green-600/20",
  CANCELLED: "bg-red-50 text-red-700 ring-red-600/20",
};

const emptyForm = {
  clientId: "",
  deliveryAddress: "",
  deliveryInstructions: "",
  notes: "",
  discount: 0,
  deliveryFee: 0,
  plannedStartDate: "",
  plannedCompletionDate: "",
  promisedDeliveryDate: "",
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

export default function AllOrders() {
  const token = useSelector(useCurrentToken);
  const canCreate = useCan("order:create");
  const canCancel = useCan("order:cancel");
  const canStatus = useCan("order:status");

  const [view, setView] = useState<"list" | "create" | "details">("list");

  const [orders, setOrders] = useState<Order[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [blockTypes, setBlockTypes] = useState<BlockType[]>([]);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [page, setPage] = useState(1);
  const [limit] = useState(5);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [statusTarget, setStatusTarget] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">("");
  const [statusReason, setStatusReason] = useState("");

  const [pdf, setPdf] = useState<{
    blob: Blob;
    fileName: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [invoiceFor, setInvoiceFor] = useState<string | null>(null);

  const [form, setForm] = useState({ ...emptyForm });
  const [items, setItems] = useState<OrderFormItem[]>([
    { blockTypeId: "", quantity: 1, unitPrice: 0 },
  ]);

  const inputClass = "ui-input";

  // =====================================================
  // FETCH ORDERS
  // =====================================================

  const fetchOrders = useCallback(async () => {
    if (!token) return;

    setLoading(true);

    try {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", String(limit));

      if (searchTerm.trim()) {
        params.set("searchTerm", searchTerm.trim());
      }

      if (statusFilter) params.set("status", statusFilter);
      if (clientFilter) params.set("clientId", clientFilter);

      const res = await api.get(`/api/v1/orders?${params.toString()}`);

      const data: Order[] = res.data?.data || [];
      const serverTotal = Number(res.data?.meta?.total) || 0;
      const pages = Math.max(1, Math.ceil(serverTotal / limit));

      setOrders(data);
      setTotal(serverTotal);
      setTotalPages(pages);

      if (page > pages) setPage(pages);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [token, page, limit, searchTerm, statusFilter, clientFilter]);

  useEffect(() => {
    if (view === "list") fetchOrders();
  }, [view, fetchOrders]);

  // =====================================================
  // LOAD CLIENTS + BLOCK TYPES
  // =====================================================

  useEffect(() => {
    if (!token || view !== "create") return;

    const loadOptions = async () => {
      const [clientRes, blockRes] = await Promise.allSettled([
        api.get(`/api/v1/clients?page=1&limit=100`),
        api.get(`/api/v1/block-types?isActive=true`),
      ]);

      if (clientRes.status === "fulfilled") {
        setClients(clientRes.value.data?.data || []);
      } else {
        console.error(
          "Clients error:",
          clientRes.reason?.response ?? clientRes.reason,
        );
        toast.error(
          `Clients: ${clientRes.reason?.response?.data?.message || "failed to load"}`,
        );
      }

      if (blockRes.status === "fulfilled") {
        setBlockTypes(
          (blockRes.value.data?.data || []).filter(
            (item: BlockType) => item.isActive !== false,
          ),
        );
      } else {
        console.error(
          "Block types error:",
          blockRes.reason?.response ?? blockRes.reason,
        );
        toast.error(
          `Block types: ${blockRes.reason?.response?.data?.message || "failed to load"}`,
        );
      }
    };

    loadOptions();
  }, [token, view]);

  // =====================================================
  // OPEN CREATE FORM
  // =====================================================

  const openCreate = () => {
    setForm({ ...emptyForm });
    setItems([{ blockTypeId: "", quantity: 1, unitPrice: 0 }]);
    setView("create");
  };

  // =====================================================
  // FORM HANDLERS
  // =====================================================

  const updateForm = (key: keyof typeof emptyForm, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (
    index: number,
    key: keyof OrderFormItem,
    value: string | number,
  ) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    );
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { blockTypeId: "", quantity: 1, unitPrice: 0 },
    ]);
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const subtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );

  const totalAmount =
    subtotal - Number(form.discount || 0) + Number(form.deliveryFee || 0);

  // ⬇️ ekhane boshao
  const selectBlockType = (index: number, blockTypeId: string) => {
    const type = blockTypes.find((b) => b.id === blockTypeId);

    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              blockTypeId,
              unitPrice: type ? Number(type.defaultUnitPrice ?? 0) : 0,
            }
          : item,
      ),
    );
  };
  // =====================================================
  // CREATE ORDER
  // =====================================================

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!token) return toast.error("Please login first");

    if (!form.clientId) {
      return toast.error("Please select a client");
    }

    if (!form.deliveryAddress.trim()) {
      return toast.error("Delivery address is required");
    }

    if (
      items.some(
        (item) =>
          !item.blockTypeId ||
          !Number.isInteger(Number(item.quantity)) ||
          Number(item.quantity) <= 0 ||
          !Number.isFinite(Number(item.unitPrice)) ||
          Number(item.unitPrice) < 0,
      )
    ) {
      return toast.error("Please check all order items");
    }

    if (new Set(items.map((item) => item.blockTypeId)).size !== items.length) {
      return toast.error("A block type cannot be added more than once");
    }

    if (
      Number(form.discount) < 0 ||
      Number(form.deliveryFee) < 0 ||
      Number(form.discount) > subtotal
    ) {
      return toast.error("Invalid discount or delivery fee");
    }

    setSaving(true);

    try {
      const payload = {
        clientId: form.clientId,
        deliveryAddress: form.deliveryAddress.trim(),
        deliveryInstructions: form.deliveryInstructions || undefined,
        notes: form.notes || undefined,
        discount: Number(form.discount),
        deliveryFee: Number(form.deliveryFee),
        plannedStartDate: form.plannedStartDate || undefined,
        plannedCompletionDate: form.plannedCompletionDate || undefined,
        promisedDeliveryDate: form.promisedDeliveryDate || undefined,
        items: items.map((item) => ({
          blockTypeId: item.blockTypeId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
      };

      await api.post(`/api/v1/orders`, payload);

      toast.success("Order created successfully");

      setView("list");
      setPage(1);
      setSearchTerm("");
      setStatusFilter("");
      setClientFilter("");
      setForm({ ...emptyForm });
      setItems([{ blockTypeId: "", quantity: 1, unitPrice: 0 }]);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to create order");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // VIEW DETAILS
  // =====================================================

  const openDetails = async (order: Order) => {
    if (!token) return;

    setActionLoading(true);

    try {
      const res = await api.get(`/api/v1/orders/${order.id}`);

      setSelectedOrder(res.data?.data || order);
      setView("details");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to load order details",
      );
    } finally {
      setActionLoading(false);
    }
  };

  // =====================================================
  // INVOICE PDF
  // =====================================================

  const printInvoice = async (order: Order) => {
    if (!token) return;

    setInvoiceFor(order.id);

    try {
      // the list rows have no payments / sales rep → always load the full order
      const res = await api.get(`/api/v1/orders/${order.id}`);
      const full = (res.data?.data || order) as InvoiceOrder;
      const { blob, fileName } = await getInvoicePdfBlob(full);

      setPdf({
        blob,
        fileName,
        title: `Invoice · ${order.orderNumber}`,
        subtitle: order.client?.name,
      });
    } catch (error: any) {
      console.error(error);
      toast.error(
        error?.response?.data?.message || "Could not create the invoice",
      );
    } finally {
      setInvoiceFor(null);
    }
  };

  // =====================================================
  // CANCEL ORDER
  // =====================================================

  const submitCancel = async () => {
    if (!token || !cancelTarget) return;

    if (!cancelReason.trim()) {
      return toast.error("Cancellation reason is required");
    }

    setActionLoading(true);

    try {
      await api.patch(
        `/api/v1/orders/${cancelTarget.id}/cancel`,
        { reason: cancelReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      toast.success("Order cancelled");

      setCancelTarget(null);
      setCancelReason("");
      await fetchOrders();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not cancel order");
    } finally {
      setActionLoading(false);
    }
  };

  // =====================================================
  // CHANGE STATUS
  // =====================================================

  const submitStatusChange = async () => {
    if (!token || !statusTarget || !nextStatus) return;

    setActionLoading(true);

    try {
      await api.patch(
        `/api/v1/orders/${statusTarget.id}/status`,
        {
          status: nextStatus,
          reason: statusReason.trim() || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      toast.success("Order status updated");

      setStatusTarget(null);
      setNextStatus("");
      setStatusReason("");

      if (view === "details") {
        await openDetails(statusTarget);
      } else {
        await fetchOrders();
      }
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Could not update order status",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const pages = getPagination(page, totalPages);

  // =====================================================
  // HEADER
  // =====================================================

  const Header = ({
    title,
    subtitle,
    extra,
  }: {
    title: string;
    subtitle: string;
    extra?: React.ReactNode;
  }) => (
    <PageBanner
      eyebrow="Order Management"
      title={title}
      description={subtitle}
      icon={ShoppingCart}
      actions={
        <>
          <button
            type="button"
            onClick={() => setView("list")}
            className="ui-btn ui-btn-banner"
          >
            <ArrowLeft size={16} />
            Back to All Orders
          </button>
          {extra}
        </>
      }
    />
  );

  // =====================================================
  // CREATE ORDER VIEW
  // =====================================================

  if (view === "create") {
    return (
      <div className="ui-page">
        <Header
          title="Create Order"
          subtitle="Select a client, add products and set delivery information."
        />

        <form onSubmit={handleCreate} className="space-y-6">
          {/* CUSTOMER */}

          <section className="ui-card">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                Client & Delivery
              </h2>
            </div>

            <div className="ui-form-grid p-5">
              <div>
                <label className="ui-label">Client *</label>

                <select
                  required
                  value={form.clientId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const client = clients.find((c) => c.id === id);

                    setForm((prev) => ({
                      ...prev,
                      clientId: id,
                      deliveryAddress:
                        prev.deliveryAddress || client?.deliveryAddress || "",
                    }));
                  }}
                  className={inputClass}
                >
                  <option value="">Select client</option>

                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name} — {client.phone}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="ui-label">Delivery Address *</label>

                <input
                  required
                  value={form.deliveryAddress}
                  onChange={(e) =>
                    updateForm("deliveryAddress", e.target.value)
                  }
                  placeholder="Delivery address"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="ui-label">Delivery Instructions</label>

                <textarea
                  value={form.deliveryInstructions}
                  onChange={(e) =>
                    updateForm("deliveryInstructions", e.target.value)
                  }
                  placeholder="Delivery instructions (optional)"
                  className={`${inputClass} min-h-20`}
                />
              </div>
            </div>
          </section>

          {/* ITEMS */}

          <section className="overflow-hidden ui-card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">Order Items</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Each block type can only be added once.
                </p>
              </div>

              <button
                type="button"
                onClick={addItem}
                className="ui-btn ui-btn-soft"
              >
                <Plus size={16} />
                Add Item
              </button>
            </div>

            <div className="space-y-4 p-5">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_auto] sm:items-end"
                >
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Block Type *
                    </label>

                    <select
                      required
                      value={item.blockTypeId}
                      onChange={(e) => selectBlockType(index, e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select block type</option>

                      {blockTypes.map((type) => (
                        <option
                          key={type.id}
                          value={type.id}
                          disabled={items.some(
                            (other, i) =>
                              i !== index && other.blockTypeId === type.id,
                          )}
                        >
                          {type.name} — {money(type.defaultUnitPrice)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Quantity *
                    </label>

                    <input
                      required
                      type="number"
                      min={1}
                      step={1}
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, "quantity", Number(e.target.value))
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Unit Price (FCFA) *
                    </label>

                    <input
                      required
                      type="number"
                      min={0}
                      step={1}
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateItem(index, "unitPrice", Number(e.target.value))
                      }
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    disabled={items.length === 1}
                    title="Remove item"
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-red-100 bg-white px-3 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <X size={16} />
                    <span className="sm:hidden">Remove item</span>
                  </button>

                  <div className="text-right text-sm font-semibold text-slate-700 sm:col-span-4">
                    Line Total: {money(item.quantity * item.unitPrice)}
                  </div>
                </div>
              ))}
            </div>

            {blockTypes.length === 0 && (
              <p className="px-5 pb-5 text-sm text-amber-700">
                No block types loaded. Check the block-types API endpoint and
                create active block types first.
              </p>
            )}
          </section>

          {/* SCHEDULE */}

          <section className="ui-card">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">Schedule & Notes</h2>
            </div>

            <div className="ui-form-grid p-5">
              <div>
                <label className="ui-label">Planned Start</label>
                <input
                  type="date"
                  value={form.plannedStartDate}
                  onChange={(e) =>
                    updateForm("plannedStartDate", e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="ui-label">Planned Completion</label>
                <input
                  type="date"
                  value={form.plannedCompletionDate}
                  onChange={(e) =>
                    updateForm("plannedCompletionDate", e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="ui-label">Promised Delivery</label>
                <input
                  type="date"
                  value={form.promisedDeliveryDate}
                  onChange={(e) =>
                    updateForm("promisedDeliveryDate", e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2 xl:col-span-4">
                <label className="ui-label">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => updateForm("notes", e.target.value)}
                  placeholder="Internal order notes"
                  className={`${inputClass} min-h-20`}
                />
              </div>
            </div>
          </section>

          {/* TOTALS */}

          <section className="ui-card p-5 sm:p-6">
            <h2 className="mb-5 font-semibold text-slate-900">Order Summary</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="ui-label">Discount (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  max={subtotal}
                  step={1}
                  value={form.discount}
                  onChange={(e) =>
                    updateForm("discount", Number(e.target.value))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="ui-label">Delivery Fee (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.deliveryFee}
                  onChange={(e) =>
                    updateForm("deliveryFee", Number(e.target.value))
                  }
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col justify-center rounded-xl bg-brand-50 p-4">
                <span className="text-sm text-brand-700">Total Amount</span>
                <span className="mt-1 text-2xl font-bold text-brand-900">
                  {money(totalAmount)}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>

              <div className="flex justify-between text-slate-500">
                <span>Discount</span>
                <span>− {money(form.discount)}</span>
              </div>

              <div className="flex justify-between text-slate-500">
                <span>Delivery Fee</span>
                <span>{money(form.deliveryFee)}</span>
              </div>

              <div className="flex justify-between border-t border-slate-100 pt-3 font-bold text-slate-900">
                <span>Grand Total</span>
                <span>{money(totalAmount)}</span>
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setView("list")}
              disabled={saving}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || blockTypes.length === 0}
              className="ui-btn ui-btn-primary ui-btn-lg"
            >
              {saving ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <Plus size={17} />
              )}
              {saving ? "Creating Order..." : "Create Order"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =====================================================
  // ORDER DETAILS VIEW
  // =====================================================

  if (view === "details" && selectedOrder) {
    const order = selectedOrder;

    const computedSubtotal = order.items.reduce(
      (sum, item) => sum + Number(item.unitPrice) * item.quantity,
      0,
    );

    const computedTotal =
      order.total ??
      computedSubtotal -
        Number(order.discount || 0) +
        Number(order.deliveryFee || 0);

    return (
      <div className="ui-page">
        <Header
          title={order.orderNumber}
          subtitle="Order details, payment summary and production progress."
          extra={
            <button
              type="button"
              onClick={() => printInvoice(order)}
              disabled={invoiceFor === order.id}
              className="ui-btn ui-btn-banner-solid"
            >
              {invoiceFor === order.id ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Printer size={16} />
              )}
              Print Invoice
            </button>
          }
        />

        <PageWorkspace
          asideTitle="Payment summary"
          aside={
            <>
              <StatTile
                label="Subtotal"
                value={money(order.subtotal ?? computedSubtotal)}
                icon={Receipt}
                tone="slate"
              />
              <StatTile
                label="Grand Total"
                value={money(computedTotal)}
                icon={Wallet}
                tone="brand"
              />
              <StatTile
                label="Paid"
                value={money(order.paid)}
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatTile
                label="Outstanding"
                value={money(order.outstanding)}
                icon={AlertCircle}
                tone={Number(order.outstanding || 0) > 0 ? "amber" : "emerald"}
              />
            </>
          }
        >
          <section className="ui-card p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-sm text-slate-500">Order Number</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">
                  {order.orderNumber}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Created: {dateFormat(order.orderDate)}
                </p>
              </div>

              <span
                className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
                  statusStyle[order.status] || "bg-slate-100 text-slate-700"
                }`}
              >
                {order.status.replaceAll("_", " ")}
              </span>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="ui-card p-5">
              <h2 className="font-semibold text-slate-900">
                Client Information
              </h2>

              <p className="mt-4 font-semibold text-slate-800">
                {order.client?.name || "—"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {order.client?.phone || "—"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {order.client?.city || "—"}
              </p>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Delivery Address
                </p>
                <p className="mt-2 text-sm text-slate-700">
                  {order.deliveryAddress}
                </p>
                {order.deliveryInstructions && (
                  <p className="mt-2 text-sm text-slate-500">
                    {order.deliveryInstructions}
                  </p>
                )}
              </div>
            </div>

            <div className="ui-card p-5">
              <h2 className="font-semibold text-slate-900">
                Schedule Information
              </h2>

              <div className="mt-4 space-y-4">
                {[
                  ["Order Date", order.orderDate],
                  ["Planned Start", order.plannedStartDate],
                  ["Planned Completion", order.plannedCompletionDate],
                  ["Promised Delivery", order.promisedDeliveryDate],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span className="text-slate-500">{label}</span>
                    <span className="font-medium text-slate-800">
                      {dateFormat(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="overflow-hidden ui-card">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">Order Items</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Block Type</th>
                    <th className="px-5 py-3">Quantity</th>
                    <th className="px-5 py-3">Unit Price</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-4 font-medium text-slate-800">
                        {item.blockType?.name || item.blockTypeId}
                      </td>
                      <td className="px-5 py-4">{item.quantity}</td>
                      <td className="px-5 py-4">{money(item.unitPrice)}</td>
                      <td className="px-5 py-4 text-right font-semibold">
                        {money(Number(item.unitPrice) * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5 sm:ml-auto sm:max-w-sm">
              <div className="flex justify-between text-sm text-slate-500">
                <span>Subtotal</span>
                <span>{money(order.subtotal ?? computedSubtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Discount</span>
                <span>− {money(order.discount)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Delivery Fee</span>
                <span>{money(order.deliveryFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 font-bold text-slate-900">
                <span>Total</span>
                <span>{money(computedTotal)}</span>
              </div>
            </div>
          </section>

          <OrderPaymentPanel
            orderId={order.id}
            orderNumber={order.orderNumber}
            clientName={order.client?.name || "Customer"}
            orderTotal={computedTotal}
            initialPaid={Number(order.paid || 0)}
            onUpdated={() => {
              void openDetails(order);
              void fetchOrders();
            }}
          />
          {(order.remainingProduction || order.remainingDelivery) && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {order.remainingProduction && (
                <div className="ui-card p-5">
                  <h2 className="font-semibold text-slate-900">
                    Production Progress
                  </h2>

                  <div className="mt-4 space-y-4">
                    {order.remainingProduction.map((item) => (
                      <div key={item.blockTypeId}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-slate-600">
                            {order.items.find(
                              (i) => i.blockTypeId === item.blockTypeId,
                            )?.blockType?.name || item.blockTypeId}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {item.allocatedQty} / {item.orderedQty}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand-600"
                            style={{
                              width: `${
                                item.orderedQty
                                  ? Math.min(
                                      100,
                                      (item.allocatedQty / item.orderedQty) *
                                        100,
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          Remaining: {item.remainingQty}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {order.remainingDelivery && (
                <div className="ui-card p-5">
                  <h2 className="font-semibold text-slate-900">
                    Delivery Progress
                  </h2>

                  <div className="mt-4 space-y-4">
                    {order.remainingDelivery.map((item) => (
                      <div key={item.blockTypeId}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-slate-600">
                            {order.items.find(
                              (i) => i.blockTypeId === item.blockTypeId,
                            )?.blockType?.name || item.blockTypeId}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {item.deliveredQty} / {item.orderedQty}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-green-600"
                            style={{
                              width: `${
                                item.orderedQty
                                  ? Math.min(
                                      100,
                                      (item.deliveredQty / item.orderedQty) *
                                        100,
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {order.notes && (
            <section className="ui-card p-5">
              <h2 className="font-semibold text-slate-900">Notes</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {order.notes}
              </p>
            </section>
          )}

          <div className="flex flex-wrap gap-3">
            {canStatus && NEXT_STATUS[order.status] && (
              <button
                type="button"
                onClick={() => {
                  setStatusTarget(order);
                  setNextStatus(NEXT_STATUS[order.status] || "");
                }}
                className="ui-btn ui-btn-primary"
              >
                Move to {NEXT_STATUS[order.status]?.replaceAll("_", " ")}
              </button>
            )}

            {canCancel &&
              !["DELIVERED", "CANCELLED"].includes(order.status) && (
                <button
                  type="button"
                  onClick={() => setCancelTarget(order)}
                  className="ui-btn ui-btn-secondary"
                >
                  <Ban size={16} />
                  Cancel Order
                </button>
              )}
          </div>
        </PageWorkspace>

        {/* Shared confirmation dialogs rendered below */}
        {renderDialogs()}
      </div>
    );
  }

  // =====================================================
  // LIST VIEW
  // =====================================================

  function renderDialogs() {
    return (
      <>
        <PdfPreviewModal
          open={!!pdf}
          pdfBlob={pdf?.blob ?? null}
          fileName={pdf?.fileName ?? ""}
          title={pdf?.title}
          subtitle={pdf?.subtitle}
          onClose={() => setPdf(null)}
        />

        {cancelTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
            <div className="ui-modal">
              <h3 className="text-xl font-bold text-slate-900">Cancel Order</h3>
              <p className="mt-2 text-sm text-slate-500">
                {cancelTarget.orderNumber}. Enter a cancellation reason.
              </p>

              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Cancellation reason..."
                className={`${inputClass} mt-4 min-h-28`}
              />

              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setCancelTarget(null);
                    setCancelReason("");
                  }}
                  className="ui-btn ui-btn-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={submitCancel}
                  className="ui-btn ui-btn-danger"
                >
                  {actionLoading ? "Cancelling..." : "Confirm Cancel"}
                </button>
              </div>
            </div>
          </div>
        )}

        {statusTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
            <div className="ui-modal">
              <h3 className="text-xl font-bold text-slate-900">
                Update Order Status
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {statusTarget.orderNumber}
              </p>

              <label className="mb-2 mt-5 block text-sm font-medium text-slate-700">
                New Status
              </label>
              <select
                value={nextStatus}
                onChange={(e) =>
                  setNextStatus(e.target.value as OrderStatus | "")
                }
                className={inputClass}
              >
                <option value="">Select next status</option>
                {NEXT_STATUS[statusTarget.status] && (
                  <option value={NEXT_STATUS[statusTarget.status]}>
                    {NEXT_STATUS[statusTarget.status]?.replaceAll("_", " ")}
                  </option>
                )}
              </select>

              <label className="mb-2 mt-4 block text-sm font-medium text-slate-700">
                Reason (optional)
              </label>
              <textarea
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Add a note..."
                className={`${inputClass} min-h-20`}
              />

              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setStatusTarget(null);
                    setNextStatus("");
                    setStatusReason("");
                  }}
                  className="ui-btn ui-btn-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={actionLoading || !nextStatus}
                  onClick={submitStatusChange}
                  className="ui-btn ui-btn-primary"
                >
                  {actionLoading ? "Updating..." : "Update Status"}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Order Management"
        title="All Orders"
        description="Manage orders, production stages and customer deliveries."
        icon={Package}
        actions={
          canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="ui-btn ui-btn-banner-solid"
            >
              <Plus size={18} />
              Create Order
            </button>
          )
        }
      />

      <PageWorkspace
        asideTitle="Orders overview"
        aside={
          <>
            <StatTile
              label="Total Orders"
              value={total.toLocaleString()}
              hint={`Page ${page} of ${totalPages} · ${limit} per page`}
              icon={ClipboardList}
              tone="brand"
            />
            <StatTile
              label="In progress"
              value={
                orders.filter((o) =>
                  [
                    "CONFIRMED",
                    "SCHEDULED",
                    "IN_PRODUCTION",
                    "CURING",
                  ].includes(o.status),
                ).length
              }
              hint="On this page"
              icon={Factory}
              tone="sky"
            />
            <StatTile
              label="Ready for delivery"
              value={
                orders.filter((o) => o.status === "READY_FOR_DELIVERY").length
              }
              hint="On this page"
              icon={Truck}
              tone="amber"
            />
            <StatTile
              label="Delivered"
              value={orders.filter((o) => o.status === "DELIVERED").length}
              hint="On this page"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatTile
              label="Cancelled"
              value={orders.filter((o) => o.status === "CANCELLED").length}
              hint="On this page"
              icon={XCircle}
              tone="rose"
            />
          </>
        }
      >
        {/* FILTERS */}

        <div className="ui-card p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_220px_auto]">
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
                placeholder="Search order number or client..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All Statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>

            <input
              value={clientFilter}
              onChange={(e) => {
                setClientFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Client ID filter"
              className={inputClass}
            />

            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("");
                setClientFilter("");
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
              <h2 className="font-semibold text-slate-900">Order Directory</h2>
              <p className="mt-1 text-xs text-slate-500">{total} order(s)</p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={fetchOrders}
              className="ui-btn ui-btn-secondary"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Order</th>
                  <th className="px-5 py-4 font-semibold">Client</th>
                  <th className="px-5 py-4 font-semibold">Items</th>
                  <th className="px-5 py-4 font-semibold">Order Date</th>
                  <th className="px-5 py-4 font-semibold">Total</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Actions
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
                        Loading orders...
                      </p>
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <ShoppingCart
                        size={34}
                        className="mx-auto text-slate-300"
                      />
                      <p className="mt-3 font-semibold text-slate-700">
                        No orders found
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Create an order or change your filters.
                      </p>

                      {canCreate && (
                        <button
                          type="button"
                          onClick={openCreate}
                          className="ui-btn ui-btn-primary mt-4"
                        >
                          <Plus size={16} />
                          Create First Order
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const subtotal = order.items.reduce(
                      (sum, item) =>
                        sum + Number(item.unitPrice) * item.quantity,
                      0,
                    );

                    const totalAmount =
                      subtotal -
                      Number(order.discount || 0) +
                      Number(order.deliveryFee || 0);

                    return (
                      <tr
                        key={order.id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {order.orderNumber}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {order.id}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {order.client?.name || "—"}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {order.client?.phone || "—"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-700">
                            {order.items.length} type(s)
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {order.items.reduce(
                              (sum, item) => sum + item.quantity,
                              0,
                            )}{" "}
                            total units
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          <div className="flex items-center gap-2">
                            <CalendarDays
                              size={14}
                              className="text-slate-400"
                            />
                            {dateFormat(order.orderDate)}
                          </div>
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {money(totalAmount)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                              statusStyle[order.status] ||
                              "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {order.status.replaceAll("_", " ")}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openDetails(order)}
                              disabled={actionLoading}
                              className="ui-btn ui-btn-soft ui-btn-sm"
                            >
                              <Eye size={14} />
                              View
                            </button>

                            <button
                              type="button"
                              onClick={() => printInvoice(order)}
                              disabled={invoiceFor !== null}
                              title="Print invoice"
                              className="ui-btn ui-btn-secondary ui-btn-sm"
                            >
                              {invoiceFor === order.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Printer size={14} />
                              )}
                              Invoice
                            </button>

                            {canStatus && NEXT_STATUS[order.status] && (
                              <button
                                type="button"
                                onClick={() => {
                                  setStatusTarget(order);
                                  setNextStatus(
                                    NEXT_STATUS[order.status] || "",
                                  );
                                }}
                                className="ui-btn ui-btn-secondary ui-btn-sm"
                              >
                                Update
                              </button>
                            )}

                            {canCancel &&
                              !["DELIVERED", "CANCELLED"].includes(
                                order.status,
                              ) && (
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(order)}
                                  className="ui-btn ui-btn-danger-soft ui-btn-sm"
                                >
                                  <Ban size={13} />
                                  Cancel
                                </button>
                              )}
                          </div>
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

      {renderDialogs()}
    </div>
  );
}
