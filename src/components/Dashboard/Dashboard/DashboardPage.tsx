"use client";

import api from "@/lib/axios";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Factory,
  LayoutDashboard,
  Loader2,
  PackageCheck,
  RefreshCw,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSelector } from "react-redux";
import { PageBanner } from "../shared/PageLayout";

type StatSummary = {
  totalClients: number;
  totalOrders: number;
  monthlyOrders: number;
  productionInProgress: number;
  readyForDelivery: number;
  activeDeliveries: number;
  pendingQuality: number;
  monthlyRevenue: number;
};

type WeeklyRevenue = {
  date: string;
  revenue: number;
  refunds: number;
  net: number;
};
type OrderStatusSummary = { status: string; count: number };
type RecentOrder = {
  id: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  createdAt: string;
  client: { name: string; clientNumber: string };
  salesRep: { name: string };
  _count: { items: number };
};
type RecentActivity = {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  reason: string | null;
  createdAt: string;
  user: { name: string };
};
type DashboardPayload = {
  stats: StatSummary;
  inventory: {
    curingQty: number;
    availableQty: number;
    reservedQty: number;
    deliveredQty: number;
    damagedQty: number;
  };
  orderStatusBreakdown: OrderStatusSummary[];
  weeklyRevenue: WeeklyRevenue[];
  recentOrders: RecentOrder[];
  recentActivity: RecentActivity[];
  generatedAt: string;
};

const emptyDashboard: DashboardPayload = {
  stats: {
    totalClients: 0,
    totalOrders: 0,
    monthlyOrders: 0,
    productionInProgress: 0,
    readyForDelivery: 0,
    activeDeliveries: 0,
    pendingQuality: 0,
    monthlyRevenue: 0,
  },
  inventory: {
    curingQty: 0,
    availableQty: 0,
    reservedQty: 0,
    deliveredQty: 0,
    damagedQty: 0,
  },
  orderStatusBreakdown: [],
  weeklyRevenue: [],
  recentOrders: [],
  recentActivity: [],
  generatedAt: "",
};

const numberFormat = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0,
});
const moneyFormat = (amount: number) => `${numberFormat.format(amount)} XAF`;
const dateFormat = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
const dateTimeFormat = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
const humanize = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const compactMoney = (amount: number) => {
  if (Math.abs(amount) >= 1_000_000)
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(amount) >= 1_000)
    return `${(amount / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return numberFormat.format(amount);
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

/* -------------------------------------------------------------------------- */
/*                                   Pieces                                   */
/* -------------------------------------------------------------------------- */

type Tone = "brand" | "gold" | "sky" | "violet" | "emerald" | "rose";

const TONES: Record<Tone, { icon: string; bar: string }> = {
  brand: {
    icon: "bg-brand-50 text-brand-700 ring-brand-100",
    bar: "bg-brand-600",
  },
  gold: { icon: "bg-gold-50 text-gold-600 ring-gold-100", bar: "bg-gold-400" },
  sky: { icon: "bg-sky-50 text-sky-700 ring-sky-100", bar: "bg-sky-500" },
  violet: {
    icon: "bg-violet-50 text-violet-700 ring-violet-100",
    bar: "bg-violet-500",
  },
  emerald: {
    icon: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    bar: "bg-emerald-500",
  },
  rose: { icon: "bg-rose-50 text-rose-700 ring-rose-100", bar: "bg-rose-500" },
};

function StatCard({
  title,
  value,
  note,
  icon: Icon,
  tone,
  suffix,
  highlight = false,
}: {
  title: string;
  value: string;
  suffix?: string;
  note: string;
  icon: typeof Users;
  tone: Tone;
  highlight?: boolean;
}) {
  if (highlight) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-brand-900 bg-gradient-to-r from-brand-800 to-brand-900 p-5 text-white shadow-(--shadow-card)">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gold-400"
        />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-brand-100/80">{title}</p>
            <p className="mt-2 text-[26px] leading-tight font-bold tracking-tight tabular-nums">
              {value}
              {suffix && (
                <span className="ml-1.5 text-sm font-semibold text-gold-300">
                  {suffix}
                </span>
              )}
            </p>
            <p className="mt-1.5 text-xs text-brand-100/70">{note}</p>
          </div>
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-gold-400 text-[#2b1a08]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-card group p-5 transition-shadow hover:shadow-(--shadow-pop)">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{title}</p>
          <p className="mt-2 truncate text-[26px] leading-tight font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{note}</p>
        </div>
        <div className={`ui-stat-icon ring-1 ${TONES[tone].icon}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const variant = ["DELIVERED", "COMPLETED", "APPROVED"].includes(normalized)
    ? "ui-badge-success"
    : ["CANCELLED", "REJECTED"].includes(normalized)
      ? "ui-badge-danger"
      : [
            "IN_PRODUCTION",
            "IN_PROGRESS",
            "IN_TRANSIT",
            "CURING",
            "SCHEDULED",
          ].includes(normalized)
        ? "ui-badge-info"
        : ["READY_FOR_DELIVERY", "PARTIALLY_DELIVERED"].includes(normalized)
          ? "ui-badge-brand"
          : "ui-badge-warning";

  return (
    <span className={`ui-badge ${variant}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {humanize(status)}
    </span>
  );
}

const statusBarColor = (status: string) => {
  const s = status.toUpperCase();
  if (["DELIVERED", "COMPLETED"].includes(s)) return "bg-emerald-500";
  if (s === "CANCELLED") return "bg-rose-400";
  if (["READY_FOR_DELIVERY", "PARTIALLY_DELIVERED"].includes(s))
    return "bg-brand-600";
  if (["IN_PRODUCTION", "CURING", "SCHEDULED"].includes(s)) return "bg-sky-500";
  return "bg-gold-400";
};

function CardHeader({
  title,
  subtitle,
  icon: Icon,
  right,
}: {
  title: string;
  subtitle: string;
  icon?: typeof Users;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
        <div>
          <h2 className="ui-card-title">{title}</h2>
          <p className="ui-card-subtitle">{subtitle}</p>
        </div>
      </div>
      {right}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <main className="ui-page" aria-busy="true">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading
        dashboard…
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="ui-card space-y-3 p-5">
            <div className="ui-skeleton h-3 w-24" />
            <div className="ui-skeleton h-7 w-32" />
            <div className="ui-skeleton h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="ui-card h-80 p-5 lg:col-span-2">
          <div className="ui-skeleton h-full w-full" />
        </div>
        <div className="ui-card h-80 p-5">
          <div className="ui-skeleton h-full w-full" />
        </div>
      </div>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Page                                    */
/* -------------------------------------------------------------------------- */

export default function DashboardPage() {
  const token = useSelector(useCurrentToken);
  const [dashboard, setDashboard] = useState<DashboardPayload>(emptyDashboard);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const response = await api.get("/api/v1/dashboard", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const payload = response.data?.data ?? response.data;
        setDashboard({ ...emptyDashboard, ...payload });
      } catch (fetchError) {
        console.error("Failed to load dashboard", fetchError);
        setError(
          "Dashboard data could not be loaded. Check your permission or API connection, then try again.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const maxRevenue = useMemo(
    () => Math.max(1, ...dashboard.weeklyRevenue.map((day) => day.revenue)),
    [dashboard.weeklyRevenue],
  );
  const totalStatusCount = useMemo(
    () =>
      Math.max(
        1,
        dashboard.orderStatusBreakdown.reduce((sum, i) => sum + i.count, 0),
      ),
    [dashboard.orderStatusBreakdown],
  );
  const weeklyNet = useMemo(
    () => dashboard.weeklyRevenue.reduce((sum, day) => sum + day.net, 0),
    [dashboard.weeklyRevenue],
  );
  const weeklyRefunds = useMemo(
    () => dashboard.weeklyRevenue.reduce((sum, day) => sum + day.refunds, 0),
    [dashboard.weeklyRevenue],
  );

  const inventoryRows = useMemo(
    () =>
      [
        {
          label: "Available",
          qty: dashboard.inventory.availableQty,
          color: "bg-brand-600",
          dot: "bg-brand-600",
        },
        {
          label: "Curing",
          qty: dashboard.inventory.curingQty,
          color: "bg-gold-400",
          dot: "bg-gold-400",
        },
        {
          label: "Reserved",
          qty: dashboard.inventory.reservedQty,
          color: "bg-sky-500",
          dot: "bg-sky-500",
        },
        {
          label: "Delivered",
          qty: dashboard.inventory.deliveredQty,
          color: "bg-violet-500",
          dot: "bg-violet-500",
        },
        {
          label: "Damaged",
          qty: dashboard.inventory.damagedQty,
          color: "bg-rose-500",
          dot: "bg-rose-500",
        },
      ] as const,
    [dashboard.inventory],
  );
  const inventoryTotal = Math.max(
    1,
    inventoryRows.reduce((sum, r) => sum + r.qty, 0),
  );

  if (loading) return <DashboardSkeleton />;

  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  /* y-axis guide values for the sales chart */
  const gridSteps = [1, 0.75, 0.5, 0.25, 0];

  return (
    <main className="ui-page">
      {/* ============================== HEADER ============================== */}
      <PageBanner
        eyebrow={today}
        title={greeting()}
        description="Here’s what’s happening with sales, production, inventory and deliveries today."
        icon={LayoutDashboard}
        actions={
          <>
            {dashboard.generatedAt && (
              <span className="hidden text-xs text-brand-100/70 md:inline">
                Updated {dateTimeFormat(dashboard.generatedAt)}
              </span>
            )}
            <button
              type="button"
              onClick={() => void fetchDashboard(true)}
              disabled={refreshing}
              className="ui-btn ui-btn-banner"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </span>
          <button
            type="button"
            onClick={() => void fetchDashboard(true)}
            className="ui-btn ui-btn-sm ui-btn-danger-soft"
          >
            Retry
          </button>
        </div>
      )}

      {/* ============================== KPI ROW ============================== */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          highlight
          title="Net revenue this month"
          value={numberFormat.format(dashboard.stats.monthlyRevenue)}
          suffix="XAF"
          note="Completed payments minus refunds"
          icon={Wallet}
          tone="gold"
        />
        <StatCard
          title="Total orders"
          value={numberFormat.format(dashboard.stats.totalOrders)}
          note={`${numberFormat.format(dashboard.stats.monthlyOrders)} created this month`}
          icon={ClipboardList}
          tone="brand"
        />
        <StatCard
          title="Production in progress"
          value={numberFormat.format(dashboard.stats.productionInProgress)}
          note="Active production batches"
          icon={Factory}
          tone="sky"
        />
        <StatCard
          title="Total clients"
          value={numberFormat.format(dashboard.stats.totalClients)}
          note="Registered customers"
          icon={Users}
          tone="violet"
        />
      </section>

      {/* ======================= SALES CHART + STATUS ======================= */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="ui-card p-5 lg:col-span-2">
          <CardHeader
            title="Sales overview"
            subtitle="Completed payments over the last 7 days"
            right={
              <div className="text-right">
                <p className="text-xs text-slate-500">7-day net</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {moneyFormat(weeklyNet)}
                </p>
              </div>
            }
          />

          <div className="relative mt-6 h-56">
            {/* grid lines */}
            <div className="pointer-events-none absolute inset-0 bottom-6 flex flex-col justify-between">
              {gridSteps.map((step) => (
                <div key={step} className="flex items-center gap-2">
                  <span className="w-10 shrink-0 text-right text-[10px] text-slate-400 tabular-nums">
                    {compactMoney(maxRevenue * step)}
                  </span>
                  <div className="h-px flex-1 border-t border-dashed border-slate-200" />
                </div>
              ))}
            </div>

            <div className="absolute inset-0 left-12 grid grid-cols-7 items-end gap-2 sm:gap-4">
              {dashboard.weeklyRevenue.map((day) => {
                const height = Math.max(
                  day.revenue > 0 ? 6 : 1.5,
                  (day.revenue / maxRevenue) * 100,
                );
                return (
                  <div
                    key={day.date}
                    className="group flex h-full min-w-0 flex-col items-center justify-end gap-2"
                  >
                    <div className="relative flex h-[calc(100%-1.5rem)] w-full items-end justify-center">
                      {/* tooltip */}
                      <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden -translate-y-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] whitespace-nowrap text-white shadow-lg group-hover:block">
                        <p className="font-semibold">
                          {moneyFormat(day.revenue)}
                        </p>
                        {day.refunds > 0 && (
                          <p className="text-rose-300">
                            −{moneyFormat(day.refunds)} refunds
                          </p>
                        )}
                      </div>
                      <div
                        className="w-full max-w-11 rounded-t-md bg-gradient-to-t from-brand-700 to-brand-500 transition-all duration-300 group-hover:from-brand-800 group-hover:to-gold-300"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">
                      {new Intl.DateTimeFormat("en-GB", {
                        weekday: "short",
                        timeZone: "UTC",
                      }).format(new Date(`${day.date}T12:00:00Z`))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Gross received</p>
              <p className="font-semibold text-slate-900 tabular-nums">
                {moneyFormat(
                  dashboard.weeklyRevenue.reduce((s, d) => s + d.revenue, 0),
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Refunds</p>
              <p className="font-semibold text-rose-600 tabular-nums">
                {weeklyRefunds > 0 ? "−" : ""}
                {moneyFormat(weeklyRefunds)}
              </p>
            </div>
            <div className="hidden sm:block">
              <p className="text-xs text-slate-500">Net</p>
              <p className="inline-flex items-center gap-1 font-semibold text-brand-700 tabular-nums">
                <ArrowUpRight className="h-3.5 w-3.5" />
                {moneyFormat(weeklyNet)}
              </p>
            </div>
          </div>
        </div>

        <div className="ui-card p-5">
          <CardHeader
            title="Order status"
            subtitle="Current order distribution"
          />

          {/* stacked distribution bar */}
          {dashboard.orderStatusBreakdown.length > 0 && (
            <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              {dashboard.orderStatusBreakdown.map((item) => (
                <div
                  key={item.status}
                  title={`${humanize(item.status)}: ${item.count}`}
                  className={statusBarColor(item.status)}
                  style={{ width: `${(item.count / totalStatusCount) * 100}%` }}
                />
              ))}
            </div>
          )}

          <div className="mt-5 space-y-3">
            {dashboard.orderStatusBreakdown.length === 0 && (
              <div className="ui-empty py-10">
                <ClipboardList className="h-8 w-8 text-slate-300" />
                No orders recorded yet.
              </div>
            )}
            {dashboard.orderStatusBreakdown.map((item) => {
              const pct = Math.round((item.count / totalStatusCount) * 100);
              return (
                <div
                  key={item.status}
                  className="flex items-center gap-3 text-sm"
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusBarColor(item.status)}`}
                  />
                  <span className="min-w-0 flex-1 truncate text-slate-600">
                    {humanize(item.status)}
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {pct}%
                  </span>
                  <span className="w-10 text-right font-semibold text-slate-900 tabular-nums">
                    {numberFormat.format(item.count)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================== RECENT ORDERS + OPERATIONS ===================== */}
      <section className="grid gap-4 xl:grid-cols-3">
        <div className="ui-card overflow-hidden xl:col-span-2">
          <div className="p-5 pb-4">
            <CardHeader
              title="Recent orders"
              subtitle="Latest order activity"
              icon={ClipboardList}
            />
          </div>
          <div className="ui-table-wrap">
            <table className="ui-table min-w-[650px]">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Client</th>
                  <th>Sales rep</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <p className="font-semibold whitespace-nowrap text-slate-900">
                        {order.orderNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {order._count.items} item type(s)
                      </p>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                          {order.client.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">
                            {order.client.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {order.client.clientNumber}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-slate-600">
                      {order.salesRep.name}
                    </td>
                    <td className="whitespace-nowrap text-slate-600">
                      {dateFormat(order.orderDate)}
                    </td>
                    <td>
                      <StatusPill status={order.status} />
                    </td>
                  </tr>
                ))}
                {dashboard.recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="ui-empty">No orders found.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ui-card p-5">
          <CardHeader
            title="Operations"
            subtitle="Items requiring attention"
            icon={Activity}
          />
          <div className="mt-5 space-y-2.5">
            {(
              [
                {
                  label: "Ready for delivery",
                  hint: "Orders ready or partially delivered",
                  value: dashboard.stats.readyForDelivery,
                  icon: PackageCheck,
                  tone: "brand",
                },
                {
                  label: "Active deliveries",
                  hint: "Planned, in transit or partial",
                  value: dashboard.stats.activeDeliveries,
                  icon: Truck,
                  tone: "sky",
                },
                {
                  label: "Quality checks pending",
                  hint: "Production batches awaiting review",
                  value: dashboard.stats.pendingQuality,
                  icon: AlertTriangle,
                  tone: "gold",
                },
                {
                  label: "Available inventory",
                  hint: "Approved stock currently available",
                  value: dashboard.inventory.availableQty,
                  icon: Boxes,
                  tone: "emerald",
                },
              ] as const
            ).map((op) => (
              <div
                key={op.label}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 transition hover:border-slate-200 hover:bg-white"
              >
                <div
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ${TONES[op.tone].icon}`}
                >
                  <op.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800">
                    {op.label}
                  </p>
                  <p className="truncate text-xs text-slate-500">{op.hint}</p>
                </div>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {numberFormat.format(op.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================= INVENTORY + AUDIT ======================= */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="ui-card p-5">
          <CardHeader
            title="Inventory summary"
            subtitle="Aggregate quantities across block types"
            icon={Boxes}
          />

          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100">
            {inventoryRows.map((row) => (
              <div
                key={row.label}
                title={`${row.label}: ${numberFormat.format(row.qty)}`}
                className={row.color}
                style={{ width: `${(row.qty / inventoryTotal) * 100}%` }}
              />
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {inventoryRows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-slate-100 p-3.5"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <span className={`h-2 w-2 rounded-full ${row.dot}`} />
                  {row.label}
                </span>
                <p className="mt-2 text-xl font-bold text-slate-900 tabular-nums">
                  {numberFormat.format(row.qty)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">blocks</p>
              </div>
            ))}
          </div>
        </div>

        <div className="ui-card p-5">
          <CardHeader
            title="Recent audit activity"
            subtitle="Latest recorded system actions"
            icon={Activity}
          />
          <ol className="relative mt-5 space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-slate-200">
            {dashboard.recentActivity.map((activity) => (
              <li key={activity.id} className="relative flex gap-3">
                <div className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-white bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-sm font-semibold text-slate-800">
                    {humanize(activity.action)}{" "}
                    <span className="font-normal text-slate-500">on</span>{" "}
                    {humanize(activity.entity)}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    By {activity.user.name} · ID {activity.entityId}
                    {activity.reason ? ` · ${activity.reason}` : ""}
                  </p>
                </div>
                <span className="shrink-0 pt-1 text-[11px] whitespace-nowrap text-slate-400">
                  {dateTimeFormat(activity.createdAt)}
                </span>
              </li>
            ))}
            {dashboard.recentActivity.length === 0 && (
              <li className="ui-empty">No audit activity recorded yet.</li>
            )}
          </ol>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> Reporting uses server
          date/time
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ArrowDownRight className="h-3.5 w-3.5" /> Refunds are deducted from
          net revenue
        </span>
      </div>
    </main>
  );
}
