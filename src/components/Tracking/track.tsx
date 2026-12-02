"use client";

import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Factory,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

/* =========================================================
   Types matching the backend OrderTrackingService response
========================================================= */

type TrackingStatus =
  | "CONFIRMED"
  | "SCHEDULED"
  | "IN_PRODUCTION"
  | "CURING"
  | "READY_FOR_DELIVERY"
  | "PARTIALLY_DELIVERED"
  | "DELIVERED"
  | "CANCELLED"
  | string;

type TrackingItem = {
  blockType: string;
  size: string;
  ordered: number;
  allocated: number;
  delivered: number;
  remaining: number;
  released: number;
};

type TrackingTimelineStep = {
  key: string;
  label: string;
  completed: boolean;
  date: string | null;
};

type TrackingBatch = {
  batchNumber: string;
  blockType: string;
  size: string;
  productionDate: string | null;
  readyDate: string | null;
  acceptedQty: number;
  rejectedQty: number;
  qualityStatus: string;
  productionStatus: string;
  qualityApprovedAt: string | null;
  allocatedQty: number;
  deliveredQty: number;
};

type TrackingSchedule = {
  plannedDate: string;
  plannedQty: number;
  blockType: string;
  size: string;
};

type TrackingDeliveryItem = {
  quantity: number;
  blockType: string;
  size: string;
};

type TrackingDelivery = {
  deliveryNumber: string;
  status: string;
  plannedDate: string | null;
  actualDate: string | null;
  destination: string;
  items: TrackingDeliveryItem[];
};

type TrackingData = {
  orderNumber: string;
  status: TrackingStatus;
  orderDate: string;
  lastUpdated: string;
  promisedDeliveryDate: string | null;
  plannedStartDate: string | null;
  plannedCompletionDate: string | null;
  deliveredAt: string | null;
  deliveryAddress: string;

  client: {
    name: string;
    city: string;
  };

  summary: {
    totalOrdered: number;
    totalAllocated: number;
    totalScheduled: number;
    totalDelivered: number;
    totalRemaining: number;
    deliveryProgress: number;
  };

  items: TrackingItem[];

  timeline: TrackingTimelineStep[];

  production: {
    batches: TrackingBatch[];
    schedules: TrackingSchedule[];
  };

  deliveries: TrackingDelivery[];

  cancellation: {
    reason: string | null;
  } | null;

  trackingFlags?: {
    hasCuring: boolean;
    hasDeliveryInTransit: boolean;
    deliveredByDelivery: number;
  };
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  data?: TrackingData;
};

type OrderTrackingProps = {
  orderNumber: string;
};

/* =========================================================
   Configuration and helpers
========================================================= */

const API_BASE_URL = process.env.NEXT_PUBLIC_BASE_API;

function formatDate(value?: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value?: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatNumber(value?: number | null): string {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function readableStatus(status?: string | null): string {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusClass(status?: string | null): string {
  const normalized = status?.toUpperCase() ?? "";

  if (normalized.includes("CANCEL") || normalized.includes("REJECT")) {
    return "bg-red-100 text-red-700 ring-red-200";
  }

  if (
    normalized.includes("DELIVERED") ||
    normalized.includes("COMPLETED") ||
    normalized.includes("APPROVED")
  ) {
    return "bg-emerald-100 text-emerald-700 ring-emerald-200";
  }

  if (
    normalized.includes("PRODUCTION") ||
    normalized.includes("IN_PROGRESS") ||
    normalized.includes("IN_TRANSIT") ||
    normalized.includes("LOADED") ||
    normalized.includes("DEPART")
  ) {
    return "bg-blue-100 text-blue-700 ring-blue-200";
  }

  if (
    normalized.includes("PENDING") ||
    normalized.includes("CONFIRMED") ||
    normalized.includes("SCHEDULED") ||
    normalized.includes("CURING")
  ) {
    return "bg-amber-100 text-amber-700 ring-amber-200";
  }

  if (normalized.includes("READY") || normalized.includes("PARTIALLY")) {
    return "bg-cyan-100 text-cyan-700 ring-cyan-200";
  }

  return "bg-slate-100 text-slate-700 ring-slate-200";
}

/* =========================================================
   Reusable UI components
========================================================= */

function StatusBadge({ status }: { status?: string | null }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusClass(status)}`}
    >
      {readableStatus(status)}
    </span>
  );
}

function SectionHeading({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
        {icon}
      </div>

      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>

        {description && (
          <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>

          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>

          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>

        <div className="rounded-xl bg-cyan-50 p-3 text-cyan-700">{icon}</div>
      </div>
    </div>
  );
}

/* =========================================================
   Main component
========================================================= */

export default function track({ orderNumber }: OrderTrackingProps) {
  const [tracking, setTracking] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchTracking = useCallback(
    async (showRefreshIndicator = false) => {
      const normalizedOrderNumber = orderNumber?.trim() ?? "";

      if (!normalizedOrderNumber) {
        setTracking(null);
        setError("Please provide a valid order number.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!API_BASE_URL) {
        setTracking(null);
        setError(
          "Tracking service is not configured. Please configure NEXT_PUBLIC_BASE_API.",
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (showRefreshIndicator) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const baseUrl = API_BASE_URL.replace(/\/+$/, "");

        const response = await fetch(
          `${baseUrl}/api/v1/order-tracking/${encodeURIComponent(normalizedOrderNumber)}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
            cache: "no-store",
          },
        );

        const responseText = await response.text();

        let result: ApiResponse;

        try {
          result = JSON.parse(responseText) as ApiResponse;
        } catch {
          throw new Error(
            response.ok
              ? "The server returned an invalid response."
              : `Unable to retrieve tracking information (HTTP ${response.status}).`,
          );
        }

        if (!response.ok) {
          throw new Error(
            result.message ||
              `Unable to retrieve tracking information (HTTP ${response.status}).`,
          );
        }

        if (result.success === false) {
          throw new Error(result.message || "Unable to find this order.");
        }

        if (!result.data?.orderNumber || !result.data.summary) {
          throw new Error(
            result.message ||
              "The server response is missing required tracking information.",
          );
        }

        setTracking(result.data);
      } catch (fetchError) {
        if (!showRefreshIndicator) {
          setTracking(null);
        }

        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Something went wrong while loading tracking details.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderNumber],
  );

  useEffect(() => {
    void fetchTracking();
  }, [fetchTracking]);

  /* =======================================================
     Loading state
  ======================================================= */

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <div className="mx-auto flex min-h-64 max-w-4xl items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-11 w-11 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-700" />

            <p className="mt-4 font-semibold text-slate-900">
              Loading order tracking details...
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Order: {orderNumber || "Not provided"}
            </p>
          </div>
        </div>
      </main>
    );
  }

  /* =======================================================
     Error state
  ======================================================= */

  if (error || !tracking) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-xl">
          <Link
            href="/tracking"
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft size={17} />
            Back to tracking
          </Link>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertCircle size={30} />
            </div>

            <h1 className="mt-5 text-2xl font-bold text-slate-900">
              Unable to Track Order
            </h1>

            <p className="mt-3 text-sm leading-6 text-slate-500">
              {error || "No tracking information was found for this order."}
            </p>

            <div className="mt-6 rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Order number</p>

              <p className="mt-1 break-all font-semibold text-slate-900">
                {orderNumber || "Missing"}
              </p>
            </div>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void fetchTracking()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cyan-700 px-5 text-sm font-semibold text-white transition hover:bg-cyan-800"
              >
                <RefreshCw size={16} />
                Try Again
              </button>

              <Link
                href="/tracking"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Package size={16} />
                Search Another Order
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /* =======================================================
     Exact backend response fields
  ======================================================= */

  const summary = tracking.summary;
  const items = tracking.items ?? [];
  const timeline = tracking.timeline ?? [];
  const batches = tracking.production?.batches ?? [];
  const schedules = tracking.production?.schedules ?? [];
  const deliveries = tracking.deliveries ?? [];

  const isCancelled = tracking.status === "CANCELLED";

  const deliveryProgress = Math.max(
    0,
    Math.min(summary.deliveryProgress ?? 0, 100),
  );

  const destination = tracking.deliveryAddress || "Not available";

  /* =======================================================
     Main tracking page
  ======================================================= */

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Back and refresh */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tracking"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft size={17} />
            Back to tracking
          </Link>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchTracking(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Refresh error */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <AlertCircle size={20} className="mt-0.5 shrink-0" />

            <div>
              <p className="font-semibold">Unable to refresh tracking</p>
              <p className="mt-1 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* Order overview */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Tracking order
                </p>

                <h1 className="mt-1 break-all text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {tracking.orderNumber}
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                  Ordered on {formatDate(tracking.orderDate)}
                </p>
              </div>

              <div className="flex flex-col items-start gap-2 sm:items-end">
                <StatusBadge status={tracking.status} />

                <p className="text-xs text-slate-500">
                  Last updated {formatDateTime(tracking.lastUpdated)}
                </p>
              </div>
            </div>
          </div>

          {isCancelled && (
            <div className="border-b border-red-100 bg-red-50 px-5 py-4 text-sm text-red-800 sm:px-7">
              <div className="flex items-start gap-3">
                <XCircle size={20} className="mt-0.5 shrink-0" />

                <div>
                  <p className="font-semibold">
                    This order has been cancelled.
                  </p>

                  {tracking.cancellation?.reason && (
                    <p className="mt-1 leading-6">
                      Reason: {tracking.cancellation.reason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-6 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Customer
              </p>

              <p className="mt-2 font-semibold text-slate-900">
                {tracking.client?.name || "Not available"}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {tracking.client?.city || "City not provided"}
              </p>
            </div>

            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <MapPin size={15} />
                Delivery destination
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                {destination}
              </p>
            </div>

            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <CalendarDays size={15} />
                Promised delivery
              </p>

              <p className="mt-2 font-semibold text-slate-900">
                {formatDate(tracking.promisedDeliveryDate)}
              </p>

              {tracking.deliveredAt && (
                <p className="mt-2 text-sm text-emerald-700">
                  Delivered on {formatDate(tracking.deliveredAt)}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Quantity summary */}
        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total ordered"
            value={formatNumber(summary.totalOrdered)}
            description="Blocks in this order"
            icon={<Package size={21} />}
          />

          <StatCard
            label="Allocated"
            value={formatNumber(summary.totalAllocated)}
            description="Quantity allocated from batches"
            icon={<Factory size={21} />}
          />

          <StatCard
            label="Delivered"
            value={formatNumber(summary.totalDelivered)}
            description="Recorded delivered quantity"
            icon={<Truck size={21} />}
          />

          <StatCard
            label="Remaining"
            value={formatNumber(summary.totalRemaining)}
            description="Quantity not yet delivered"
            icon={<Clock3 size={21} />}
          />
        </section>

        {/* Delivery progress */}
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Delivery progress
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Based on the quantity recorded as delivered.
              </p>
            </div>

            <p className="text-3xl font-extrabold text-cyan-700">
              {deliveryProgress}%
            </p>
          </div>

          <div
            className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={deliveryProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Delivery progress"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-600 to-emerald-500 transition-all duration-700"
              style={{ width: `${deliveryProgress}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
            <span>
              Delivered: {formatNumber(summary.totalDelivered)} blocks
            </span>

            <span>
              Remaining: {formatNumber(summary.totalRemaining)} blocks
            </span>
          </div>

          <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Total scheduled</p>
              <p className="mt-1 font-bold text-slate-900">
                {formatNumber(summary.totalScheduled)} blocks
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Planned start</p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatDate(tracking.plannedStartDate)}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Planned completion</p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatDate(tracking.plannedCompletionDate)}
              </p>
            </div>
          </div>
        </section>

        {/* Order timeline */}
        {!isCancelled && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <SectionHeading
              icon={<Clock3 size={21} />}
              title="Order journey"
              description="Track the progress of your order from confirmation to delivery."
            />

            {timeline.length === 0 ? (
              <EmptyState message="No order timeline information is available." />
            ) : (
              <div className="space-y-0">
                {timeline.map((step, index) => (
                  <div
                    key={step.key}
                    className="relative flex gap-4 pb-7 last:pb-0"
                  >
                    {index !== timeline.length - 1 && (
                      <div
                        className={`absolute left-[17px] top-9 h-[calc(100%-20px)] w-0.5 ${
                          step.completed ? "bg-emerald-300" : "bg-slate-200"
                        }`}
                      />
                    )}

                    <div
                      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        step.completed
                          ? "bg-emerald-100 text-emerald-700 ring-4 ring-emerald-50"
                          : "bg-slate-100 text-slate-400 ring-4 ring-white"
                      }`}
                    >
                      {step.completed ? (
                        <CheckCircle2 size={20} />
                      ) : (
                        <Clock3 size={18} />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p
                          className={`font-semibold ${
                            step.completed ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          {step.label}
                        </p>

                        {step.date && (
                          <p className="mt-1 text-sm text-slate-500">
                            {formatDateTime(step.date)}
                          </p>
                        )}
                      </div>

                      <span
                        className={`text-xs font-semibold ${
                          step.completed ? "text-emerald-700" : "text-slate-400"
                        }`}
                      >
                        {step.completed ? "Completed" : "Pending"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Order items */}
        <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 sm:p-7">
            <SectionHeading
              icon={<Package size={21} />}
              title="Order items"
              description="Quantity breakdown for every block type."
            />
          </div>

          {items.length === 0 ? (
            <div className="p-5 sm:p-7">
              <EmptyState message="No order items are available." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Block type</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Ordered
                    </th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Allocated
                    </th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Delivered
                    </th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Remaining
                    </th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Released
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {items.map((item, index) => (
                    <tr
                      key={`${item.blockType}-${item.size}-${index}`}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {item.blockType}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Size: {item.size}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-slate-700">
                        {formatNumber(item.ordered)}
                      </td>

                      <td className="px-5 py-4 text-right text-slate-700">
                        {formatNumber(item.allocated)}
                      </td>

                      <td className="px-5 py-4 text-right font-semibold text-emerald-700">
                        {formatNumber(item.delivered)}
                      </td>

                      <td className="px-5 py-4 text-right font-semibold text-slate-900">
                        {formatNumber(item.remaining)}
                      </td>

                      <td className="px-5 py-4 text-right text-amber-700">
                        {formatNumber(item.released)}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot className="border-t border-slate-200 bg-slate-50">
                  <tr>
                    <td className="px-5 py-4 font-bold text-slate-900">
                      Total
                    </td>

                    <td className="px-5 py-4 text-right font-bold text-slate-900">
                      {formatNumber(summary.totalOrdered)}
                    </td>

                    <td className="px-5 py-4 text-right font-bold text-slate-900">
                      {formatNumber(summary.totalAllocated)}
                    </td>

                    <td className="px-5 py-4 text-right font-bold text-emerald-700">
                      {formatNumber(summary.totalDelivered)}
                    </td>

                    <td className="px-5 py-4 text-right font-bold text-slate-900">
                      {formatNumber(summary.totalRemaining)}
                    </td>

                    <td className="px-5 py-4 text-right text-slate-500">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {/* Production batches */}
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            icon={<Factory size={21} />}
            title="Production & quality"
            description="Batch production, accepted quantity and quality approval information."
          />

          {batches.length === 0 ? (
            <EmptyState message="No production batches have been allocated to this order yet." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {batches.map((batch, index) => (
                <article
                  key={`${batch.batchNumber}-${batch.size}-${index}`}
                  className="rounded-2xl border border-slate-200 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                        Batch number
                      </p>

                      <h3 className="mt-1 break-all font-bold text-slate-900">
                        {batch.batchNumber}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {batch.blockType} · {batch.size}
                      </p>
                    </div>

                    <StatusBadge status={batch.qualityStatus} />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Accepted</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {formatNumber(batch.acceptedQty)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Rejected</p>
                      <p className="mt-1 text-lg font-bold text-red-600">
                        {formatNumber(batch.rejectedQty)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Allocated</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {formatNumber(batch.allocatedQty)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Delivered</p>
                      <p className="mt-1 font-bold text-emerald-700">
                        {formatNumber(batch.deliveredQty)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">
                        Production status
                      </p>
                      <div className="mt-2">
                        <StatusBadge status={batch.productionStatus} />
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Quality status</p>
                      <div className="mt-2">
                        <StatusBadge status={batch.qualityStatus} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Production date</span>
                      <span className="text-right font-medium text-slate-700">
                        {formatDate(batch.productionDate)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Ready date</span>
                      <span className="text-right font-medium text-slate-700">
                        {formatDate(batch.readyDate)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Quality approved</span>
                      <span className="text-right font-medium text-slate-700">
                        {formatDateTime(batch.qualityApprovedAt)}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Production schedules */}
          <div className="mt-8 border-t border-slate-100 pt-7">
            <SectionHeading
              icon={<CalendarDays size={21} />}
              title="Production schedule"
              description="Planned production dates and quantities."
            />

            {schedules.length === 0 ? (
              <EmptyState message="No production schedules are available." />
            ) : (
              <div className="space-y-3">
                {schedules.map((schedule, index) => (
                  <article
                    key={`${schedule.blockType}-${schedule.size}-${schedule.plannedDate}-${index}`}
                    className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {schedule.blockType}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Size: {schedule.size}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="font-semibold text-slate-900">
                        {formatNumber(schedule.plannedQty)} blocks
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Planned: {formatDate(schedule.plannedDate)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Deliveries */}
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            icon={<Truck size={21} />}
            title="Delivery information"
            description="Dispatch records, delivery dates and quantities."
          />

          {deliveries.length === 0 ? (
            <EmptyState message="No delivery records are available yet." />
          ) : (
            <div className="space-y-4">
              {deliveries.map((delivery, index) => (
                <article
                  key={`${delivery.deliveryNumber}-${index}`}
                  className="rounded-2xl border border-slate-200 p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                        Delivery number
                      </p>

                      <h3 className="mt-1 break-all font-bold text-slate-900">
                        {delivery.deliveryNumber}
                      </h3>
                    </div>

                    <StatusBadge status={delivery.status} />
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500">Planned delivery</p>

                      <p className="mt-1 font-medium text-slate-800">
                        {formatDate(delivery.plannedDate)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Actual delivery</p>

                      <p className="mt-1 font-medium text-slate-800">
                        {formatDate(delivery.actualDate)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <MapPin size={14} />
                      Destination
                    </p>

                    <p className="mt-2 text-sm leading-6 text-slate-700">
                      {delivery.destination || "Not available"}
                    </p>
                  </div>

                  <div className="mt-5">
                    <h4 className="mb-3 text-sm font-semibold text-slate-900">
                      Delivery items
                    </h4>

                    {delivery.items.length === 0 ? (
                      <EmptyState message="No delivery items recorded." />
                    ) : (
                      <div className="space-y-2">
                        {delivery.items.map((item, itemIndex) => (
                          <div
                            key={`${item.blockType}-${item.size}-${itemIndex}`}
                            className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"
                          >
                            <div>
                              <p className="font-medium text-slate-800">
                                {item.blockType}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                Size: {item.size}
                              </p>
                            </div>

                            <span className="shrink-0 font-bold text-slate-900">
                              {formatNumber(item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Cancellation */}
        {isCancelled && (
          <section className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-5 sm:p-7">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 shrink-0 text-red-600" size={22} />

              <div>
                <h2 className="font-bold text-red-800">Order cancellation</h2>

                <p className="mt-2 text-sm leading-6 text-red-700">
                  {tracking.cancellation?.reason ||
                    "This order has been cancelled. No cancellation reason was provided."}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Tracking notice */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-cyan-100 bg-cyan-50 p-4 text-sm text-cyan-950">
          <ShieldCheck className="mt-0.5 shrink-0 text-cyan-700" size={20} />

          <div>
            <p className="font-semibold">Tracking information</p>

            <p className="mt-1 leading-6 text-cyan-900/80">
              This page displays information currently recorded in our system.
              Production, quality and delivery information may change as your
              order progresses.
            </p>
          </div>
        </div>

        {/* Bottom actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
          <Link
            href="/tracking"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft size={16} />
            Track another order
          </Link>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchTracking(true)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cyan-700 px-5 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh details
          </button>
        </div>
      </div>
    </main>
  );
}
