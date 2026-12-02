export type PhotoEntity = "FARMER" | "INTAKE" | "STORAGE" | "BATCH" | "KERNEL" | "MACHINE" | "DAILY";

export type ReadingField = {
  key: string;
  labelEn: string;
  labelFr: string;
  unit?: string;
  type: "number" | "text";
  min?: number | null;
  max?: number | null;
};

export type Stage = {
  id: string;
  code: string;
  nameEn: string;
  nameFr: string;
  line: "MAIN" | "KERNEL";
  sortOrder: number;
  defaultUnit: "KG" | "LITRE" | "BAG" | "UNIT";
  isRequired: boolean;
  isActive: boolean;
  readingFields: ReadingField[];
};

export type Grade = { id: string; code: string; nameEn: string; nameFr: string; sortOrder: number; isActive: boolean };

export type PriceRule = { id: string; gradeId: string | null; pricePerKg: string | number; effectiveFrom: string };

export type Settings = {
  currency: string;
  massBalanceTolerancePct: number | null;
  maxGrossKg: number;
  deductionNeedsApproval: boolean;
};

export type Farmer = {
  id: string;
  farmerNumber?: string;
  name: string;
  phone: string;
  whatsapp?: string | null;
  village?: string | null;
  language?: "EN" | "FR";
  paymentMethod?: "CASH" | "MOBILE_MONEY" | "BANK";
  mobileMoneyNumber?: string | null;
  photoUrl?: string | null;
  _pending?: boolean;
};

export type StorageArea = {
  id: string;
  code: string;
  name: string;
  capacityKg?: string | number | null;
  currentKg: number;
  lotsWaiting: number;
  fillPercent: number | null;
  latestPhoto?: { url: string; takenAt: string } | null;
};

export type Machine = {
  id: string;
  code: string;
  name: string;
  capacityPerHr?: string | number | null;
  capacityUnit: string;
  currentStatus: "RUNNING" | "DOWN" | "IDLE";
  currentEvent?: { id: string; type: "RUNNING" | "DOWN"; startedAt: string; reason?: string | null } | null;
};

export type WaitingIntake = {
  id: string;
  intakeNumber?: string;
  receivedAt: string;
  acceptedKg: string | number;
  remainingKg: string | number;
  storageAreaId: string | null;
  farmer: { id: string; name: string };
  _pending?: boolean;
};

export type OpenBatch = {
  id: string;
  batchNumber?: string;
  startedAt: string;
  shift?: string | null;
  currentStageId: string | null;
  inputKg: string | number;
  _pending?: boolean;
};

export type Photo = {
  id: string;
  url: string;
  caption?: string | null;
  takenAt: string;
  stageId?: string | null;
  entityType?: PhotoEntity;
  uploadedBy?: { name: string } | null;
};

export type Me = { id: string; name: string; role: string; preferredLocale: "EN" | "FR" } | null;

export type Bootstrap = {
  serverTime: string;
  farmers: Farmer[];
  storageAreas: StorageArea[];
  machines: Machine[];
  openBatches: OpenBatch[];
  waitingIntakes: WaitingIntake[];
  stages: Stage[];
  grades: Grade[];
  prices: PriceRule[];
  settings: Settings;
  me: Me;
};

export const n = (v: unknown) => Number(v || 0);

export const hm = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

/** price the server will most likely use (grade rule first, else general). The server decides. */
export const guessPrice = (prices: PriceRule[], gradeId: string | null) => {
  const own = gradeId ? prices.find((p) => p.gradeId === gradeId) : undefined;
  const general = prices.find((p) => p.gradeId === null);
  const rule = own || general;
  return rule ? n(rule.pricePerKg) : null;
};

export const ROLE = {
  admin: ["OWNER", "ADMIN"],
  reception: ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR", "RECEPTION_CLERK", "QUALITY_OFFICER"],
  production: ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR"],
  operator: ["OWNER", "ADMIN", "PRODUCTION_SUPERVISOR", "MACHINE_OPERATOR"],
  money: ["OWNER", "ADMIN", "CASHIER", "ACCOUNTANT"],
} as const;

export const can = (me: Me | undefined, group: keyof typeof ROLE) =>
  !me || (ROLE[group] as readonly string[]).includes(me.role); // unknown (offline first run) = show, server still checks

/** Accepts 6XX XX XX XX, 2376…, +237 6… — the server makes it +2376XXXXXXXX */
export const phoneOk = (v: string) => {
  const d = v.replace(/[^\d+]/g, "");
  return /^[26]\d{8}$/.test(d) || /^(\+|00)?237[26]\d{8}$/.test(d) || /^\+\d{8,15}$/.test(d);
};

/** % only when both values were measured — never guessed */
export const pctOf = (part: number | null, whole: number | null) =>
  part === null || whole === null || !whole ? null : Math.round((part / whole) * 10000) / 100;
