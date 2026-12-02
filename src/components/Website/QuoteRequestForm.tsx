"use client";

import api from "@/lib/axios";
import {
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PhoneInput from "./PhoneInput";

/* ==========================================================================
   Website "Get your quote" form with phone / email OTP verification.

   Flow: fill form → "Send my request" → WhatsApp (default) / SMS / email
         → 6-digit code ("Send by SMS instead" if WhatsApp doesn't arrive)
         → verified → request saved → success card with QR-number.

   Backend: /api/v1/public/block-types, /quote-requests/otp/send,
            /quote-requests/otp/verify, /quote-requests
   ========================================================================== */

type Lang = "EN" | "FR";
type Channel = "WHATSAPP" | "PHONE" | "EMAIL";
type Channels = Record<Channel, boolean> & { default: Channel };

type BlockType = {
  id: string;
  name: string;
  size: string;
  defaultUnitPrice: string | number;
};

const T = {
  EN: {
    badge: "Free quote · reply within 24h",
    title: "Tell us about your project",
    subtitle: "Complete the details below to request your quote.",
    secContact: "Your contact",
    secBlocks: "Blocks you need",
    secProject: "About your project",
    optional: "optional",
    blocks: "blocks",
    estimate: "Estimated",
    estimateNote: "Final price confirmed by our team",
    loadingBlocks: "Loading blocks…",
    noBlocks: "Block list unavailable — describe what you need below.",
    fullName: "Full name",
    fullNamePh: "Your full name",
    phone: "Phone number",
    email: "Email address",
    emailPh: "you@example.com",
    blockType: "Block type",
    chooseBlock: "Choose a block",
    quantity: "Estimated quantity",
    city: "City",
    cityPh: "Douala",
    details: "Project details",
    detailsPh:
      "Tell us about your project, delivery address, required sizes or preferred delivery date...",
    submit: "Send my request",
    footnote:
      "* Required fields. We verify your phone or email so our team can reach you.",
    perBlock: "/ block",
    // otp
    verifyTitle: "Verify your contact",
    verifyIntro: "We'll send a 6-digit code to make sure we can reach you.",
    viaWhatsApp: "WhatsApp",
    viaSms: "Text message (SMS)",
    viaEmail: "Email",
    recommended: "Recommended",
    waHint:
      "Open WhatsApp — tap “Copy code” in our message, then paste it here.",
    noCode: "Didn't get it?",
    notAvailable: "Not available yet",
    addEmail: "Enter your email to receive the code",
    sendBySms: "Send by SMS instead",
    sendCode: "Send code",
    stepChoose: "Method",
    stepCode: "Code",
    enterCode: "Enter the code sent to",
    verifyBtn: "Verify & send request",
    resendIn: "Resend in",
    resend: "Resend code",
    change: "Use another method",
    // done
    doneTitle: "Request received!",
    doneText:
      "Thank you. Our team will contact you within 24 hours. Keep this reference:",
    newRequest: "Send another request",
    // errors
    errName: "Please enter your full name",
    errPhone: "Please enter your phone number",
    errEmail: "Please enter a valid email",
    errBlock: "Please choose a block type",
    errQty: "Quantity must be a positive number",
    errGeneric: "Something went wrong. Please try again.",
  },
  FR: {
    badge: "Devis gratuit · réponse sous 24h",
    title: "Parlez-nous de votre projet",
    subtitle: "Remplissez les détails ci-dessous pour demander votre devis.",
    secContact: "Vos coordonnées",
    secBlocks: "Blocs souhaités",
    secProject: "Votre projet",
    optional: "facultatif",
    blocks: "blocs",
    estimate: "Estimation",
    estimateNote: "Prix final confirmé par notre équipe",
    loadingBlocks: "Chargement des blocs…",
    noBlocks: "Liste indisponible — décrivez votre besoin ci-dessous.",
    fullName: "Nom complet",
    fullNamePh: "Votre nom complet",
    phone: "Numéro de téléphone",
    email: "Adresse e-mail",
    emailPh: "vous@exemple.com",
    blockType: "Type de bloc",
    chooseBlock: "Choisir un bloc",
    quantity: "Quantité estimée",
    city: "Ville",
    cityPh: "Douala",
    details: "Détails du projet",
    detailsPh:
      "Décrivez votre projet, l'adresse de livraison, les tailles ou la date de livraison souhaitée...",
    submit: "Envoyer ma demande",
    footnote:
      "* Champs obligatoires. Nous vérifions votre téléphone ou e-mail pour pouvoir vous joindre.",
    perBlock: "/ bloc",
    verifyTitle: "Vérifiez votre contact",
    verifyIntro:
      "Nous allons envoyer un code à 6 chiffres pour être sûrs de pouvoir vous joindre.",
    viaWhatsApp: "WhatsApp",
    viaSms: "SMS",
    viaEmail: "E-mail",
    recommended: "Recommandé",
    waHint:
      "Ouvrez WhatsApp — appuyez sur « Copier le code » dans notre message, puis collez-le ici.",
    noCode: "Pas reçu ?",
    notAvailable: "Bientôt disponible",
    addEmail: "Entrez votre e-mail pour recevoir le code",
    sendBySms: "Recevoir par SMS",
    sendCode: "Envoyer le code",
    stepChoose: "Méthode",
    stepCode: "Code",
    enterCode: "Entrez le code envoyé au",
    verifyBtn: "Vérifier et envoyer",
    resendIn: "Renvoyer dans",
    resend: "Renvoyer le code",
    change: "Utiliser une autre méthode",
    doneTitle: "Demande reçue !",
    doneText:
      "Merci. Notre équipe vous contactera sous 24 heures. Gardez cette référence :",
    newRequest: "Envoyer une autre demande",
    errName: "Veuillez entrer votre nom complet",
    errPhone: "Veuillez entrer votre numéro de téléphone",
    errEmail: "Veuillez entrer un e-mail valide",
    errBlock: "Veuillez choisir un type de bloc",
    errQty: "La quantité doit être un nombre positif",
    errGeneric: "Une erreur est survenue. Veuillez réessayer.",
  },
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const apiError = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/* ======================================================================== */

export default function QuoteRequestForm({
  locale = "EN",
  className = "",
}: {
  locale?: Lang;
  className?: string;
}) {
  const t = T[locale];

  const [blockTypes, setBlockTypes] = useState<BlockType[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    blockTypeId: "",
    quantity: "",
    city: "",
    projectDetails: "",
    website: "", // honeypot — hidden from humans
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [otpOpen, setOtpOpen] = useState(false);
  const [doneNumber, setDoneNumber] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0); // remounts the phone picker on reset

  // one key per form "session" → a double click never creates two requests
  const idempotencyKey = useRef(newKey());

  useEffect(() => {
    api
      .get("/api/v1/public/block-types")
      .then((res) => setBlockTypes(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setBlocksLoading(false));
  }, []);

  const selectedBlock = blockTypes.find((b) => b.id === form.blockTypeId);
  const estimate =
    selectedBlock && Number(form.quantity) > 0
      ? Number(selectedBlock.defaultUnitPrice) * Number(form.quantity)
      : 0;

  const set =
    (key: keyof typeof form) =>
    (
      e: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setErrors((er) => ({ ...er, [key]: "" }));
    };

  const validate = () => {
    const er: Record<string, string> = {};
    if (form.fullName.trim().length < 2) er.fullName = t.errName;
    // E.164: + country code + at least 6 national digits
    if (form.phone.replace(/\D/g, "").length < 8) er.phone = t.errPhone;
    if (form.email && !EMAIL_RE.test(form.email.trim())) er.email = t.errEmail;
    if (!form.blockTypeId) er.blockTypeId = t.errBlock;
    if (form.quantity && !(Number(form.quantity) > 0)) er.quantity = t.errQty;
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (form.website) return; // bot
    if (validate()) setOtpOpen(true);
  };

  const setField = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  /** called by the OTP dialog once a verification token is issued */
  const submitWithToken = async (verificationToken: string) => {
    const res = await api.post("/api/v1/public/quote-requests", {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || undefined,
      city: form.city.trim() || undefined,
      blockTypeId: form.blockTypeId,
      quantity: form.quantity ? Number(form.quantity) : undefined,
      projectDetails: form.projectDetails.trim() || undefined,
      locale,
      website: form.website,
      verificationToken,
      idempotencyKey: idempotencyKey.current,
    });
    setDoneNumber(res.data?.data?.requestNumber ?? "—");
    setOtpOpen(false);
  };

  const reset = () => {
    setForm({
      fullName: "",
      phone: "",
      email: "",
      blockTypeId: "",
      quantity: "",
      city: "",
      projectDetails: "",
      website: "",
    });
    setDoneNumber(null);
    setFormKey((k) => k + 1);
    idempotencyKey.current = newKey();
  };

  const fcfa = (n: number) =>
    `${new Intl.NumberFormat("fr-FR").format(n)} FCFA`;

  /* ------------------------------ success ------------------------------ */
  if (doneNumber) {
    return (
      <div
        className={`relative max-w-5xl mx-auto overflow-hidden rounded-2xl border border-border bg-white p-8 text-center shadow-[0_24px_60px_-32px_rgb(31_26_22/0.4)] sm:p-10 ${className}`}
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-brand-400 to-primary" />
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
          <CheckCircle2 className="h-8 w-8" />
        </span>
        <h3 className="mt-5 text-2xl font-extrabold text-slate-900">
          {t.doneTitle}
        </h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
          {t.doneText}
        </p>
        <p className="mx-auto mt-4 inline-block rounded-lg border border-dashed border-brand-300 bg-primary-soft px-5 py-2.5 font-mono text-lg font-bold tracking-wider text-brand-700">
          {doneNumber}
        </p>
        <div>
          <button
            type="button"
            onClick={reset}
            className="mt-6 text-sm font-semibold text-primary hover:underline"
          >
            {t.newRequest}
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------- form -------------------------------- */
  return (
    <>
      <form
        key={formKey}
        onSubmit={onSubmit}
        noValidate
        className={`relative max-w-5xl mx-auto overflow-hidden my-4 rounded-2xl border border-border bg-white shadow-[0_24px_60px_-32px_rgb(31_26_22/0.4)] ${className}`}
      >
        {/* brand line */}
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-brand-400 to-primary" />

        <div className="p-6 sm:p-8">
          {/* ---------- header ---------- */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-primary-soft px-3 py-1 text-[11px] font-semibold text-brand-700">
            <Clock className="h-3.5 w-3.5" /> {t.badge}
          </span>
          <h3 className="mt-3 text-[22px] font-extrabold tracking-tight text-slate-900">
            {t.title}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{t.subtitle}</p>

          {/* ---------- 1. contact ---------- */}
          <Section n={1} title={t.secContact}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fullName} required error={errors.fullName}>
                <IconInput icon={User}>
                  <input
                    value={form.fullName}
                    onChange={set("fullName")}
                    placeholder={t.fullNamePh}
                    autoComplete="name"
                    aria-invalid={!!errors.fullName}
                    className="ui-input min-h-12 rounded-xl pl-10"
                  />
                </IconInput>
              </Field>

              <Field label={t.phone} required error={errors.phone}>
                <PhoneInput
                  lang={locale}
                  invalid={!!errors.phone}
                  onChange={(e164) => setField("phone", e164)}
                />
              </Field>

              <Field
                label={t.email}
                optional={t.optional}
                error={errors.email}
                wide
              >
                <IconInput icon={Mail}>
                  <input
                    type="email"
                    value={form.email}
                    onChange={set("email")}
                    placeholder={t.emailPh}
                    autoComplete="email"
                    aria-invalid={!!errors.email}
                    className="ui-input min-h-12 rounded-xl pl-10"
                  />
                </IconInput>
              </Field>
            </div>
          </Section>

          {/* ---------- 2. blocks ---------- */}
          <Section n={2} title={t.secBlocks}>
            <Field label={t.blockType} required error={errors.blockTypeId}>
              {blocksLoading ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="ui-skeleton h-[76px] rounded-xl" />
                  ))}
                </div>
              ) : blockTypes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-slate-500">
                  {t.noBlocks}
                </p>
              ) : (
                <div
                  role="radiogroup"
                  aria-label={t.blockType}
                  className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                >
                  {blockTypes.map((b) => {
                    const active = form.blockTypeId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setField("blockTypeId", b.id)}
                        className={`relative rounded-xl border p-3 text-left transition-all ${
                          active
                            ? "border-primary bg-primary-soft ring-[3px] ring-primary/15"
                            : errors.blockTypeId
                              ? "border-rose-300 hover:border-rose-400"
                              : "border-border hover:-translate-y-px hover:border-slate-300 hover:shadow-sm"
                        }`}
                      >
                        <span
                          className={`absolute top-2.5 right-2.5 grid h-4 w-4 place-items-center rounded-full border ${
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {active && (
                            <Check className="h-3 w-3" strokeWidth={3} />
                          )}
                        </span>
                        <span className="block pr-5 text-[13px] leading-snug font-semibold text-slate-900">
                          {b.name}
                        </span>
                        <span className="mt-1.5 block text-sm font-extrabold text-primary">
                          {fcfa(Number(b.defaultUnitPrice))}
                          <span className="ml-1 text-[11px] font-medium text-slate-400">
                            {t.perBlock}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Field>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label={t.quantity}
                optional={t.optional}
                error={errors.quantity}
              >
                <IconInput icon={Boxes}>
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={form.quantity}
                    onChange={set("quantity")}
                    placeholder="1000"
                    aria-invalid={!!errors.quantity}
                    className="ui-input min-h-12 rounded-xl pr-16 pl-10"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-medium text-slate-400">
                    {t.blocks}
                  </span>
                </IconInput>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[500, 1000, 2000, 5000].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setField("quantity", String(q))}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        Number(form.quantity) === q
                          ? "border-primary bg-primary text-white"
                          : "border-border text-slate-600 hover:border-primary/50 hover:text-primary"
                      }`}
                    >
                      {q.toLocaleString("fr-FR")}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label={t.city} optional={t.optional}>
                <IconInput icon={MapPin}>
                  <input
                    value={form.city}
                    onChange={set("city")}
                    placeholder={t.cityPh}
                    autoComplete="address-level2"
                    className="ui-input min-h-12 rounded-xl pl-10"
                  />
                </IconInput>
              </Field>
            </div>

            {estimate > 0 && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#1c1713] px-4 py-3 text-white">
                <div>
                  <p className="text-[11px] tracking-wider text-[#cfc6bb] uppercase">
                    {t.estimate}
                  </p>
                  <p className="text-xs text-[#a69c90]">{t.estimateNote}</p>
                </div>
                <p className="text-lg font-extrabold text-brand-300 tabular-nums">
                  ≈ {fcfa(estimate)}
                </p>
              </div>
            )}
          </Section>

          {/* ---------- 3. project ---------- */}
          <Section n={3} title={t.secProject}>
            <textarea
              value={form.projectDetails}
              onChange={set("projectDetails")}
              placeholder={t.detailsPh}
              maxLength={2000}
              aria-label={t.details}
              className="ui-input min-h-28 rounded-xl"
            />
            <p className="mt-1 text-right text-[11px] text-slate-400">
              {form.projectDetails.length}/2000
            </p>
          </Section>

          {/* honeypot: invisible to people, bots fill it */}
          <input
            type="text"
            name="website"
            value={form.website}
            onChange={set("website")}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />

          <button
            type="submit"
            className="ui-btn ui-btn-primary ui-btn-lg mt-6 w-full rounded-xl text-base"
          >
            {t.submit} <ArrowRight className="h-4 w-4" />
          </button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> {t.footnote}
          </p>
        </div>
      </form>

      {otpOpen && (
        <OtpDialog
          lang={locale}
          phone={form.phone.trim()}
          email={form.email.trim() || null}
          onEmailChange={(email) => setForm((f) => ({ ...f, email }))}
          onClose={() => setOtpOpen(false)}
          onVerified={submitWithToken}
        />
      )}
    </>
  );
}

function Section({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-7">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#1c1713] text-[11px] font-bold text-white">
          {n}
        </span>
        <h4 className="text-sm font-bold text-slate-900">{title}</h4>
        <span className="h-px flex-1 bg-border" />
      </div>
      {children}
    </section>
  );
}

function IconInput({
  icon: Icon,
  children,
}: {
  icon: typeof Mail;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  optional,
  error,
  wide,
  children,
}: {
  label: string;
  required?: boolean;
  optional?: string;
  error?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label className={`ui-label ${required ? "ui-label-required" : ""}`}>
        {label}
        {optional && !required && (
          <span className="ml-1 font-normal text-slate-400">({optional})</span>
        )}
      </label>
      {children}
      {error && <p className="ui-error-text">{error}</p>}
    </div>
  );
}

/* ==========================================================================
   OTP dialog
   ========================================================================== */

function OtpDialog({
  lang,
  phone,
  email,
  onEmailChange,
  onClose,
  onVerified,
}: {
  lang: Lang;
  phone: string;
  email: string | null;
  onEmailChange: (email: string) => void;
  onClose: () => void;
  onVerified: (token: string) => Promise<void>;
}) {
  const t = T[lang];

  const [channels, setChannels] = useState<Channels | null>(null);
  const [emailDraft, setEmailDraft] = useState(email ?? "");
  const [channel, setChannel] = useState<Channel>("WHATSAPP");
  const [step, setStep] = useState<"choose" | "code">("choose");
  const [verificationId, setVerificationId] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const code = useMemo(() => digits.join(""), [digits]);

  // which methods are switched on in the backend (WhatsApp only after Meta approval)
  useEffect(() => {
    api
      .get("/api/v1/public/quote-requests/otp/channels")
      .then((res) => {
        const c: Channels = res.data?.data;
        setChannels(c);
        setChannel(c.default);
      })
      .catch(() => {
        // older backend / network issue → plain SMS
        setChannels({
          WHATSAPP: false,
          PHONE: true,
          EMAIL: true,
          default: "PHONE",
        });
        setChannel("PHONE");
      });
  }, []);

  // resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) =>
      e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const sendCode = async (via: Channel = channel) => {
    const emailToUse = emailDraft.trim();
    if (via === "EMAIL" && !EMAIL_RE.test(emailToUse)) {
      setError(t.errEmail);
      return;
    }
    if (via === "EMAIL") onEmailChange(emailToUse); // form must carry the verified email

    setBusy(true);
    setError("");
    setChannel(via);
    try {
      const res = await api.post("/api/v1/public/quote-requests/otp/send", {
        channel: via,
        destination: via === "EMAIL" ? emailToUse : phone,
        locale: lang,
      });
      const d = res.data?.data;
      setVerificationId(d.verificationId);
      setSentTo(d.sentTo);
      setCooldown(d.resendInSeconds ?? 60);
      setDigits(Array(6).fill(""));
      setStep("code");
      setTimeout(() => inputs.current[0]?.focus(), 50);
    } catch (e) {
      setError(apiError(e, t.errGeneric));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.post("/api/v1/public/quote-requests/otp/verify", {
        verificationId,
        code: value,
      });
      await onVerified(res.data.data.verificationToken);
    } catch (e) {
      setError(apiError(e, t.errGeneric));
      setDigits(Array(6).fill(""));
      inputs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    const nextDigits = digits.map((x, idx) => (idx === i ? d : x));
    setDigits(nextDigits);
    setError("");
    if (d && i < 5) inputs.current[i + 1]?.focus();
    if (nextDigits.every(Boolean)) void verify(nextDigits.join(""));
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0)
      inputs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) inputs.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const nextDigits = Array(6)
      .fill("")
      .map((_, i) => pasted[i] ?? "");
    setDigits(nextDigits);
    inputs.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6) void verify(pasted);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-title"
        className="relative w-full max-w-md overflow-hidden rounded-t-2xl bg-white p-6 shadow-(--shadow-pop) sm:rounded-2xl sm:p-7"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-brand-400 to-primary" />
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute top-4 right-4 grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary ring-1 ring-brand-100">
            {step === "choose" ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <KeyRound className="h-6 w-6" />
            )}
          </span>
          {/* step indicator */}
          <div className="flex items-center gap-2 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-primary">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-white">
                {step === "code" ? (
                  <Check className="h-3 w-3" strokeWidth={3} />
                ) : (
                  1
                )}
              </span>
              {t.stepChoose}
            </span>
            <span
              className={`h-px w-6 ${step === "code" ? "bg-primary" : "bg-border"}`}
            />
            <span
              className={`flex items-center gap-1.5 ${step === "code" ? "text-primary" : "text-slate-400"}`}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-full ${
                  step === "code"
                    ? "bg-primary text-white"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                2
              </span>
              {t.stepCode}
            </span>
          </div>
        </div>
        <h3
          id="otp-title"
          className="mt-4 text-xl font-extrabold text-slate-900"
        >
          {t.verifyTitle}
        </h3>

        {step === "choose" ? (
          <>
            <p className="mt-1 text-sm text-slate-500">{t.verifyIntro}</p>

            <div className="mt-5 space-y-2.5">
              {!channels && (
                <div className="ui-skeleton h-16 w-full rounded-xl" />
              )}
              {channels && (
                <>
                  <ChannelOption
                    active={channel === "WHATSAPP"}
                    disabled={!channels.WHATSAPP}
                    disabledLabel={t.notAvailable}
                    onClick={() => setChannel("WHATSAPP")}
                    icon={MessageCircle}
                    iconClass="bg-[#25d366] text-white"
                    title={t.viaWhatsApp}
                    badge={channels.WHATSAPP ? t.recommended : undefined}
                    detail={phone}
                  />
                  <ChannelOption
                    active={channel === "PHONE"}
                    disabled={!channels.PHONE}
                    disabledLabel={t.notAvailable}
                    onClick={() => setChannel("PHONE")}
                    icon={MessageSquare}
                    title={t.viaSms}
                    detail={phone}
                  />
                  <ChannelOption
                    active={channel === "EMAIL"}
                    disabled={!channels.EMAIL}
                    disabledLabel={t.notAvailable}
                    onClick={() => setChannel("EMAIL")}
                    icon={Mail}
                    title={t.viaEmail}
                    detail={emailDraft.trim() || t.addEmail}
                  />
                  {channel === "EMAIL" && channels.EMAIL && !email && (
                    <input
                      type="email"
                      autoFocus
                      value={emailDraft}
                      onChange={(e) => {
                        setEmailDraft(e.target.value);
                        setError("");
                      }}
                      placeholder={t.emailPh}
                      autoComplete="email"
                      className="ui-input"
                    />
                  )}
                </>
              )}
            </div>

            {error && <p className="ui-error-text mt-3">{error}</p>}

            <button
              type="button"
              onClick={() => sendCode()}
              disabled={busy || !channels}
              className="ui-btn ui-btn-primary ui-btn-lg mt-5 w-full"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.sendCode}
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-500">
              {t.enterCode}{" "}
              <span className="font-semibold text-slate-800">{sentTo}</span>
            </p>

            {channel === "WHATSAPP" && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#25d366]/10 px-3 py-2 text-xs text-[#0b6b34]">
                <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t.waHint}
              </p>
            )}

            <div className="mt-5 flex justify-between gap-2">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  onPaste={onPaste}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  disabled={busy}
                  aria-label={`Digit ${i + 1}`}
                  aria-invalid={!!error}
                  className={`ui-input h-14 w-full min-w-0 rounded-xl px-0 text-center text-2xl font-bold tracking-normal ${
                    d ? "border-primary bg-primary-soft" : ""
                  }`}
                />
              ))}
            </div>

            {error && <p className="ui-error-text mt-3">{error}</p>}

            <button
              type="button"
              onClick={() => verify()}
              disabled={busy || code.length !== 6}
              className="ui-btn ui-btn-primary ui-btn-lg mt-5 w-full"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.verifyBtn}
            </button>

            <div className="mt-4 flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep("choose");
                  setError("");
                }}
                disabled={busy}
                className="text-slate-500 hover:text-slate-800"
              >
                {t.change}
              </button>
              {cooldown > 0 ? (
                <span className="text-slate-400">
                  {t.resendIn} {cooldown}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => sendCode()}
                  disabled={busy}
                  className="font-semibold text-primary hover:underline"
                >
                  {t.resend}
                </button>
              )}
            </div>

            {/* WhatsApp can't tell us right away if the number has no WhatsApp → offer SMS */}
            {channel === "WHATSAPP" && channels?.PHONE && cooldown <= 0 && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm">
                <span className="text-slate-500">{t.noCode}</span>
                <button
                  type="button"
                  onClick={() => sendCode("PHONE")}
                  disabled={busy}
                  className="ui-btn ui-btn-secondary ui-btn-sm"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {t.sendBySms}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ChannelOption({
  active,
  disabled,
  disabledLabel,
  onClick,
  icon: Icon,
  iconClass,
  title,
  badge,
  detail,
}: {
  active: boolean;
  disabled?: boolean;
  disabledLabel?: string;
  onClick: () => void;
  icon: typeof Mail;
  iconClass?: string;
  title: string;
  badge?: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active && !disabled}
      className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${
        disabled
          ? "cursor-not-allowed border-dashed border-border bg-slate-50 opacity-60"
          : active
            ? "border-primary bg-primary-soft ring-4 ring-primary/10"
            : "border-border hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
          iconClass ??
          (active ? "bg-primary text-white" : "bg-slate-100 text-slate-500")
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {title}
          {badge && !disabled && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 uppercase">
              {badge}
            </span>
          )}
          {disabled && disabledLabel && (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-600 uppercase">
              {disabledLabel}
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-slate-500">{detail}</span>
      </span>
      <span
        className={`ml-auto h-4 w-4 shrink-0 rounded-full border-2 ${
          active && !disabled
            ? "border-primary bg-primary shadow-[inset_0_0_0_2px_white]"
            : "border-slate-300"
        }`}
      />
    </button>
  );
}
