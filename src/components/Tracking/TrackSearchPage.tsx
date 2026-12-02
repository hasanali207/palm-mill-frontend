"use client";

import { Clock3, Package, Search, ShieldCheck, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function TrackSearchPage() {
  const router = useRouter();
  const [trackingNumber, setTrackingNumber] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const orderNumber = trackingNumber.trim();

    if (!orderNumber) return;

    router.push(`/tracking/${encodeURIComponent(orderNumber)}`);
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="bg-primary px-4 py-16 text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">
            <Package className="h-4 w-4" />
            Order Tracking
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Track Your Order
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-primary-foreground/80 sm:text-base">
            Enter your order number to check its current status, production
            progress, and delivery information.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 rounded-xl bg-background p-3 shadow-lg sm:flex-row"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
              <Search className="h-5 w-5 shrink-0 text-muted-foreground" />

              <input
                type="text"
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder="Enter order number (e.g. ORD-10001)"
                aria-label="Order number"
                autoComplete="off"
                required
                className="h-12 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>

            <button
              type="submit"
              disabled={!trackingNumber.trim()}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              Track Order
            </button>
          </form>

          <p className="mt-4 text-xs text-primary-foreground/70">
            Please enter the order number provided when your order was placed.
          </p>
        </div>
      </section>

      <section className="px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Search className="h-5 w-5" />
              </div>

              <h2 className="font-semibold text-foreground">Easy Tracking</h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Enter your order number to view the latest available order
                information.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Clock3 className="h-5 w-5" />
              </div>

              <h2 className="font-semibold text-foreground">
                Production Updates
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Follow your order status and production progress as updates
                become available.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Truck className="h-5 w-5" />
              </div>

              <h2 className="font-semibold text-foreground">
                Delivery Information
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Check delivery details and the current fulfillment status of
                your order.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-card p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

            <div>
              <h2 className="font-semibold text-foreground">
                Need help tracking your order?
              </h2>

              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Double-check your order number. If you still cannot find your
                order, contact the business for assistance.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
