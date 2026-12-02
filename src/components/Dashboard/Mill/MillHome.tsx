"use client";

import { PageBanner, StatTile } from "@/components/Dashboard/shared/PageLayout";
import { ROLE_PAGES, type PageKey } from "@/lib/route";
import { todayMill, useMillCache, useServerData } from "@/lib/mill/hooks";
import { fcfa, kgL, nameL, pctL, useLang } from "@/lib/mill/i18n";
import { can, hm } from "@/lib/mill/types";
import { BarChart3, Boxes, Cog, Droplets, Factory, Home, Nut, Scale, Users, Wallet, Wrench } from "lucide-react";
import Link from "next/link";
import { Badge, btn, Empty, Section, Table, Td, useBase, useRole } from "./ui";

export default function MillHome() {
  const cache = useMillCache();
  const base = useBase();
  const role = useRole();
  const { t, lang } = useLang();
  const cur = cache?.settings.currency || "XAF";
  const { data: report, offline } = useServerData<any>(`/mill-reports/daily?date=${todayMill()}`);
  const s = report?.summary;

  const allowed = new Set<PageKey>(role ? ROLE_PAGES[role] : []);
  const ALL_ACTIONS: { page: PageKey; icon: typeof Home; title: string; sub: string }[] = [
    { page: "reception", icon: Scale, title: t("Reception / weighbridge", "Réception / pont-bascule"), sub: t("Gross, tare, grade, ticket", "Brut, tare, qualité, ticket") },
    { page: "suppliers", icon: Users, title: t("Suppliers", "Fournisseurs"), sub: t("Phone, WhatsApp, balance", "Téléphone, WhatsApp, solde") },
    { page: "storage", icon: Boxes, title: t("Storage areas", "Zones de stockage"), sub: t("Kg waiting in each area", "Kg en attente par zone") },
    { page: "batches", icon: Factory, title: t("Batches & stages", "Lots et étapes"), sub: t("Stages, readings, OER", "Étapes, relevés, OER") },
    { page: "kernel", icon: Nut, title: t("Palm kernel", "Palmistes"), sub: t("Nuts in, kernels out", "Noix entrées, amandes sorties") },
    { page: "machines", icon: Wrench, title: t("Machines", "Machines"), sub: t("Running / down time", "Marche / arrêt") },
    { page: "payments", icon: Wallet, title: t("Supplier payments", "Paiements fournisseurs"), sub: t("Due, advances, payments", "Dû, avances, paiements") },
    { page: "report", icon: BarChart3, title: t("Daily report", "Rapport journalier"), sub: t("With all pictures", "Avec toutes les photos") },
    { page: "settings", icon: Cog, title: t("Settings", "Paramètres"), sub: t("Prices, grades, stages", "Prix, qualités, étapes") },
  ];
  const ACTIONS = ALL_ACTIONS.filter((a) => allowed.has(a.page));

  const waitingKg = (cache?.storageAreas || []).reduce((x, a) => x + Number(a.currentKg || 0), 0);
  const running = (cache?.machines || []).filter((m) => m.currentStatus === "RUNNING").length;
  const down = (cache?.machines || []).filter((m) => m.currentStatus === "DOWN").length;
  const stageName = (id: string | null) => nameL(cache?.stages.find((x) => x.id === id), lang) || t("Not started", "Pas commencé");

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow={t("Today", "Aujourd'hui")}
        title={process.env.NEXT_PUBLIC_MILL_NAME || t("Palm Oil Mill", "Huilerie de palme")}
        description={offline ? t("Offline — figures from the phone", "Hors ligne — chiffres du téléphone") : undefined}
        icon={Home}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label={t("FFB accepted today", "Régimes acceptés")} value={s ? kgL(s.acceptedKg, lang) : "—"} hint={s ? `${t("rejected", "rejeté")} ${kgL(s.rejectedKg, lang)} · ${s.farmersServed} ${t("supplier(s)", "fournisseur(s)")}` : undefined} icon={Scale} tone="brand" />
        <StatTile label="CPO · OER" value={s ? kgL(s.cpoKg, lang) : "—"} hint={s ? `OER ${pctL(s.oerPercent, lang)}` : undefined} icon={Droplets} tone="amber" />
        <StatTile label={t("In storage", "En stock")} value={kgL(waitingKg, lang)} hint={`${cache?.waitingIntakes.length || 0} tickets`} icon={Boxes} tone="sky" />
        <StatTile label={t("Machines", "Machines")} value={`${running} ▶ · ${down} ⚠`} hint={s ? `${t("down today", "arrêt aujourd'hui")} ${hm(s.machineDownMinutes)}` : undefined} icon={Wrench} tone={down ? "rose" : "emerald"} />
        {s && can(cache?.me, "money") && (
          <>
            <StatTile label={t("Due on today's tickets", "Dû sur tickets du jour")} value={fcfa(s.amountDue, lang, cur)} icon={Wallet} tone="violet" />
            <StatTile label={t("Owed to suppliers", "Dû aux fournisseurs")} value={fcfa(s.owedToSuppliers, lang, cur)} hint={`${t("paid today", "payé aujourd'hui")} ${fcfa(s.paidToday, lang, cur)}`} icon={Wallet} tone="rose" />
          </>
        )}
      </div>

      {s?.awaitingApproval > 0 && can(cache?.me, "admin") && (
        <Link href={`${base}/batches`} className="block rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 font-semibold text-rose-800">
          ⚠ {s.awaitingApproval} {t("batch(es) waiting for your approval", "lot(s) en attente de votre approbation")} →
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ACTIONS.map((a) => (
          <Link key={a.page} href={`${base}/${a.page}`} className="ui-card flex items-center gap-4 p-5 transition hover:shadow-md">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <a.icon className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-slate-900">{a.title}</span>
              <span className="block truncate text-sm text-slate-500">{a.sub}</span>
            </span>
          </Link>
        ))}
      </div>

      <Section title={t("Batches running", "Lots en cours")} bodyClass="p-0">
        {!cache?.openBatches.length ? (
          <Empty>{t("No batch running.", "Aucun lot en cours.")}</Empty>
        ) : (
          <Table minWidth={560} head={[t("Batch", "Lot"), t("FFB in", "Régimes"), t("Stage", "Étape"), ""]}>
            {cache.openBatches.map((b) => (
              <tr key={b.id}>
                <Td className="font-semibold">{b.batchNumber || <Badge tone="warning">{t("on phone", "sur téléphone")}</Badge>}</Td>
                <Td>{kgL(b.inputKg, lang)}</Td>
                <Td>{stageName(b.currentStageId)}</Td>
                <Td className="text-right">
                  {allowed.has("batches") && (
                    <Link href={`${base}/batches/view?id=${b.id}`} className={btn("secondary", "sm")}>
                      {t("Open", "Ouvrir")}
                    </Link>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </div>
  );
}
