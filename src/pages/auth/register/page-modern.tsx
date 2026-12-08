import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { ArrowRight, Building2, Eye, EyeOff, Headphones, Layers, Lock, Mail, MapPin, Phone, Rocket, UserRound, Zap } from "lucide-react";
import { Input } from "@/components/ui/input.tsx";
import { SiteLanguageToggle } from "@/components/site-language-toggle.tsx";
import { getPublicAppOrigin } from "@/lib/auth-redirects.ts";
import { supabase } from "@/lib/supabase.ts";
import { isEmailBanned } from "@/lib/supabase-pos/admin-ops.ts";
import { toast } from "sonner";
import { FREE_TRIAL_QUERY_VALUE, USER_META_APP_TRIAL, USER_META_SIGNUP_PLAN } from "@/lib/free-trial.ts";
import { TIER_ORDER, TIER_PRICES, type TierId } from "@/lib/tier-prices.ts";
import { SiteAppearanceMenu } from "@/components/site-appearance-menu.tsx";
import { MARKETING_DEVICE_ART, useMarketingAppearance } from "@/lib/marketing-theme.ts";
import { VYNTEX_APP_LOGO_SRC } from "@/lib/site-constants.ts";
import { cn } from "@/lib/utils.ts";

const NAV = [
  { href: "/", labelKey: "nav.home" },
  { href: "/features", labelKey: "nav.features" },
  { href: "/vyn-types", labelKey: "nav.vynTypes" },
  { href: "/pricing", labelKey: "nav.pricing" },
  { href: "/faq", labelKey: "nav.faq" },
  { href: "/about", labelKey: "nav.about" },
  { href: "/contact", labelKey: "auth.register.navContact" },
] as const;

const PERKS = [
  { icon: Zap, title: "perkSetupTitle", text: "perkSetupText" },
  { icon: Layers, title: "perkAllTitle", text: "perkAllText" },
  { icon: Headphones, title: "perkSupportTitle", text: "perkSupportText" },
] as const;

const fieldClass =
  "h-12 rounded-xl border-neutral-200 bg-white pl-10 text-sm text-neutral-900 shadow-none placeholder:text-neutral-400 focus-visible:border-mkt/70 focus-visible:ring-mkt/25 dark:border-white/10 dark:bg-[#171920] dark:text-white dark:placeholder:text-white/35";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.7 7.1l6.3 5.3C37.4 38.4 44 33 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden>
      <path d="M16.7 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.9-2.2.9-1.3 1.3-2.5 1.3-2.6-.1 0-2.5-1-2.6-3.8zM14.8 6.2c.6-.8 1.1-1.9.9-3-1 .1-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.5 2.9-1.4z" />
    </svg>
  );
}

export default function RegisterPageModern() {
  const { t } = useTranslation("site");
  const { resolvedTheme } = useTheme();
  const appearance = useMarketingAppearance();
  const [themeReady, setThemeReady] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const trialSignup = searchParams.get("trial") === FREE_TRIAL_QUERY_VALUE;
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [planChoice, setPlanChoice] = useState<"free" | TierId>("free");
  const [loading, setLoading] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  useEffect(() => setThemeReady(true), []);
  const isDark = themeReady && resolvedTheme === "dark";
  const heroSrc = MARKETING_DEVICE_ART[themeReady ? appearance : "light"];
  const marketingRed = appearance === "light-red" || appearance === "dark-red";

  const loginHref = searchParams.toString() ? `/login?${searchParams.toString()}` : "/login";

  const accountIsValid = () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password.trim()) {
      toast.error(t("auth.register.errorFillRequired"));
      return false;
    }
    if (password.length < 6) {
      toast.error(t("auth.register.errorPasswordMin"));
      return false;
    }
    if (password !== confirmPassword) {
      toast.error(t("auth.register.errorPasswordMismatch"));
      return false;
    }
    return true;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (accountIsValid()) setStep(2);
      return;
    }
    if (step === 2) {
      if (!businessName.trim()) return void toast.error(t("auth.register.errorBusinessName"));
      setStep(3);
      return;
    }
    if (!accountIsValid()) return;
    if (!businessName.trim()) {
      setStep(2);
      return void toast.error(t("auth.register.errorBusinessName"));
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    try {
      if (await isEmailBanned(email.trim())) {
        return void toast.error("Ky email është i bllokuar dhe nuk mund të regjistrohet në site.");
      }
    } catch {
      /* ban check unavailable — allow sign-up */
    }

    setLoading(true);
    const userData: Record<string, string> = {
      full_name: fullName,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      business_name: businessName.trim(),
      business_phone: businessPhone.trim(),
      business_address: businessAddress.trim(),
      [USER_META_SIGNUP_PLAN]: planChoice === "free" ? "professional" : planChoice,
    };
    if (planChoice === "free") userData[USER_META_APP_TRIAL] = FREE_TRIAL_QUERY_VALUE;

    const emailRedirectTo = `${getPublicAppOrigin()}/login`;
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: userData, emailRedirectTo },
    });
    setLoading(false);
    if (error) {
      const msg = error.message.toLowerCase();
      const alreadyRegistered =
        msg.includes("already registered") || msg.includes("user already registered");
      if (alreadyRegistered) {
        setResendingVerification(true);
        try {
          const { error: resendError } = await supabase.auth.resend({
            type: "signup",
            email: email.trim(),
            options: { emailRedirectTo },
          });
          if (resendError) return void toast.error(resendError.message);
          return void toast.success(t("auth.register.toastAlreadyRegistered"));
        } finally {
          setResendingVerification(false);
        }
      }
      return void toast.error(error.message);
    }
    toast.success(t("auth.register.toastSuccess"));
    const next = new URLSearchParams(searchParams);
    if (planChoice === "free") next.set("trial", FREE_TRIAL_QUERY_VALUE);
    else next.delete("trial");
    const query = next.toString();
    navigate(query ? `/login?${query}` : "/login");
  };

  const continueWith = async (provider: "google" | "apple") => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${getPublicAppOrigin()}/login` },
    });
    if (error) toast.error(error.message);
  };

  const steps = [
    { n: "1", label: t("auth.register.stepCreate"), active: step === 1, done: step > 1 },
    { n: "2", label: t("auth.register.stepBusiness"), active: step === 2, done: step > 2 },
    { n: "3", label: t("auth.register.stepSetup"), active: step === 3, done: false },
  ];
  const cardTitle =
    step === 2 ? t("auth.register.businessTitle") : step === 3 ? t("auth.register.setupTitle") : t("auth.register.cardTitle");
  const cardSubtitle =
    step === 2
      ? t("auth.register.businessSubtitle")
      : step === 3
        ? t("auth.register.setupSubtitle")
        : t("auth.register.cardSubtitle");
  const submitLabel =
    step === 2 ? t("auth.register.continue") : step === 3 ? t("auth.register.completeSetup") : t("auth.register.createAccount");

  return (
    <div className="site-marketing relative flex min-h-svh flex-col overflow-x-hidden bg-[#f4f7fb] text-neutral-950 dark:bg-[#07080d] dark:text-white">
      <div className="pointer-events-none absolute -left-24 top-24 h-80 w-80 rounded-full bg-mkt/15 blur-3xl dark:bg-mkt/30" aria-hidden />
      <div className="pointer-events-none absolute right-[-4rem] top-16 h-[36rem] w-[36rem] rounded-full bg-mkt/10 blur-3xl dark:bg-mkt/20" aria-hidden />

      <header className="relative z-20 border-b border-neutral-200 dark:border-white/5">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-6 sm:px-10 lg:px-16 xl:px-24">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <img src={VYNTEX_APP_LOGO_SRC} alt="" className="h-8 w-8" />
            <span className="text-lg font-extrabold tracking-tight">
              Vyntex<span className="text-mkt">POS</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="rounded-md px-2.5 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950 dark:text-white/75 dark:hover:text-white"
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <SiteAppearanceMenu />
            <SiteLanguageToggle
              variant="label"
              triggerClassName="h-10 border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 dark:border-white/15 dark:bg-transparent dark:text-white dark:hover:bg-white/10"
            />
            <button
              type="button"
              onClick={() => navigate(loginHref)}
              className="hidden h-10 items-center rounded-full border border-neutral-200 bg-white px-5 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 dark:border-white/20 dark:bg-transparent dark:text-white dark:hover:bg-white/10 sm:inline-flex"
            >
              {t("auth.register.loginWord")}
            </button>
            <a
              href="#create-account"
              className="inline-flex h-10 items-center gap-1 rounded-full bg-mkt px-4 text-sm font-semibold text-white sm:px-5"
            >
              {t("auth.register.badge")}
              <ArrowRight className="size-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 grid w-full flex-1 content-start items-start gap-8 px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(28rem,36rem)] lg:gap-12 lg:px-16 lg:py-10 xl:px-24">
        <section className="flex min-w-0 flex-col">
          <span
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-mkt/30 bg-mkt/10 px-3 py-1 text-xs font-semibold text-mkt"
          >
            <Rocket className="size-3.5" />
            {t("auth.register.badge")}
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            {t("auth.register.titleLine1")}
            <br />
            Vyntex<span className="text-mkt">POS</span> {t("auth.register.titleToday")}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-500 dark:text-white/60 sm:text-[15px]">
            {t("auth.register.lead")}
          </p>
          {trialSignup ? (
            <p className="mt-4 max-w-md rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-700 dark:border-white/10 dark:bg-white/5 dark:text-white/80">
              <strong className="font-semibold text-neutral-950 dark:text-white">{t("auth.register.trialBold")}</strong>{" "}
              {t("auth.register.trialRest")}
            </p>
          ) : null}
          <ul className="mt-8 space-y-5">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-mkt/10 text-mkt"
                >
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block text-sm font-bold">{t(`auth.register.${title}`)}</span>
                  <span className="mt-0.5 block text-sm text-neutral-500 dark:text-white/55">{t(`auth.register.${text}`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="relative mt-8 hidden w-full max-w-3xl lg:block">
            {isDark ? (
              <div
                aria-hidden
                className="pointer-events-none absolute bottom-[8%] left-1/2 h-28 w-[78%] -translate-x-1/2 rounded-full blur-3xl"
                style={{
                  background: marketingRed
                    ? "radial-gradient(circle, rgba(255,45,53,0.42), transparent 70%)"
                    : "radial-gradient(circle, rgba(0,121,235,0.42), transparent 70%)",
                }}
              />
            ) : null}
            <img
              src={heroSrc}
              alt=""
              draggable={false}
              className="relative z-10 block h-auto w-full select-none"
              style={{
                filter: isDark
                  ? "drop-shadow(0 26px 22px rgba(0,0,0,0.5))"
                  : "drop-shadow(0 12px 14px rgba(15,23,42,0.08))",
              }}
            />
          </div>
        </section>

        <section
          id="create-account"
          className="relative w-full rounded-[1.6rem] border border-neutral-200 bg-white p-5 shadow-[0_16px_50px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#12141a]/95 dark:shadow-[0_0_80px_var(--mkt-glow)] sm:p-8 lg:p-9"
        >
          <ol className="grid grid-cols-3 gap-2">
            {steps.map((step, index) => (
              <li key={step.n} className="relative text-center">
                {index < steps.length - 1 ? (
                  <span className="absolute left-1/2 top-4 h-px w-full bg-neutral-200 dark:bg-white/15" aria-hidden />
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (step.done) setStep(Number(step.n) as 1 | 2 | 3);
                  }}
                  className={cn(
                    "relative z-10 mx-auto flex size-8 items-center justify-center rounded-full text-sm font-bold",
                    step.active || step.done
                      ? "bg-mkt text-white shadow-[0_0_18px_var(--mkt-glow-strong)]"
                      : "border border-neutral-200 bg-white text-neutral-400 dark:border-white/15 dark:bg-[#12141a] dark:text-white/45",
                    step.done && "cursor-pointer",
                  )}
                >
                  {step.n}
                </button>
                <span className={cn("mt-2 block text-[11px] font-semibold", step.active || step.done ? "text-mkt" : "text-neutral-400 dark:text-white/40")}>
                  {step.label}
                </span>
              </li>
            ))}
          </ol>

          <h2 className="mt-6 text-center text-2xl font-extrabold tracking-tight">{cardTitle}</h2>
          <p className="mt-1 text-center text-sm text-neutral-500 dark:text-white/50">{cardSubtitle}</p>

          <form onSubmit={handleRegister} className="mt-6 space-y-3">
            {step === 1 ? (
            <>
            <div className="grid grid-cols-2 gap-3">
              <label className="relative block">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder={t("auth.register.firstName")}
                  aria-label={t("auth.register.firstName")}
                  className={fieldClass}
                  autoComplete="given-name"
                  required
                />
              </label>
              <label className="relative block">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder={t("auth.register.lastName")}
                  aria-label={t("auth.register.lastName")}
                  className={fieldClass}
                  autoComplete="family-name"
                  required
                />
              </label>
            </div>
            <label className="relative block">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.register.emailAddress")}
                aria-label={t("auth.register.emailAddress")}
                className={fieldClass}
                autoComplete="email"
                required
              />
            </label>
            <label className="relative block">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.register.passwordLabel")}
                aria-label={t("auth.register.passwordLabel")}
                className={cn(fieldClass, "pr-11")}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((on) => !on)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:text-white/40 dark:hover:text-white"
                aria-label={showPassword ? t("auth.register.hidePassword") : t("auth.register.showPassword")}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </label>
            <label className="relative block">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
              <Input
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("auth.register.confirmPasswordLabel")}
                aria-label={t("auth.register.confirmPasswordLabel")}
                className={cn(fieldClass, "pr-11")}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((on) => !on)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:text-white/40 dark:hover:text-white"
                aria-label={showConfirm ? t("auth.register.hidePassword") : t("auth.register.showPassword")}
              >
                {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </label>
            </>
            ) : null}

            {step === 2 ? (
              <>
                <label className="relative block">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
                  <Input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={t("auth.register.businessName")}
                    aria-label={t("auth.register.businessName")}
                    className={fieldClass}
                    autoComplete="organization"
                    required
                  />
                </label>
                <label className="relative block">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
                  <Input
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                    placeholder={t("auth.register.businessPhone")}
                    aria-label={t("auth.register.businessPhone")}
                    className={fieldClass}
                    autoComplete="tel"
                  />
                </label>
                <label className="relative block">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400 dark:text-white/35" />
                  <Input
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    placeholder={t("auth.register.businessAddress")}
                    aria-label={t("auth.register.businessAddress")}
                    className={fieldClass}
                    autoComplete="street-address"
                  />
                </label>
              </>
            ) : null}

            {step === 3 ? (
              <div className="space-y-2" role="radiogroup" aria-label={t("auth.register.choosePlan")}>
                {TIER_ORDER.map((id) => {
                  const selected = planChoice === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPlanChoice(id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors",
                        selected
                          ? "border-mkt bg-mkt/10"
                          : "border-neutral-200 hover:border-neutral-300 dark:border-white/10 dark:hover:border-white/20",
                      )}
                    >
                      <span className="text-sm font-semibold">{t(`pricing.tiers.${id}.name`)}</span>
                      <span className="text-sm font-bold text-neutral-700 dark:text-white/80">
                        ${TIER_PRICES[id].monthly}
                        <span className="font-medium text-neutral-400 dark:text-white/40">{t("pricing.perMonth")}</span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={planChoice === "free"}
                  onClick={() => setPlanChoice("free")}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors",
                    planChoice === "free"
                      ? "border-mkt bg-mkt/10"
                      : "border-neutral-200 hover:border-neutral-300 dark:border-white/10 dark:hover:border-white/20",
                  )}
                >
                  <span>
                    <span className="block text-sm font-semibold">{t("auth.register.continueFree")}</span>
                    <span className="mt-0.5 block text-xs text-neutral-500 dark:text-white/50">
                      {t("auth.register.trialBold")} {t("auth.register.trialRest")}
                    </span>
                  </span>
                </button>
              </div>
            ) : null}

            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((current) => (current === 3 ? 2 : 1))}
                className="text-sm font-semibold text-neutral-500 hover:text-neutral-800 dark:text-white/50 dark:hover:text-white"
              >
                {t("auth.register.back")}
              </button>
            ) : null}

            <button
              type="submit"
              disabled={loading || resendingVerification}
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-mkt text-sm font-bold text-white shadow-[0_10px_28px_var(--mkt-glow-strong)] transition-opacity hover:bg-mkt-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? t("auth.register.submitLoading")
                : resendingVerification
                  ? t("auth.register.resendingVerification")
                  : submitLabel}
              {loading || resendingVerification ? null : <ArrowRight className="size-4" />}
            </button>
          </form>

          {step === 1 ? (
          <>
          <div className="my-5 flex items-center gap-3 text-xs text-neutral-400 dark:text-white/35">
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
            {t("auth.register.orContinue")}
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void continueWith("google")}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-[#171920] dark:text-white dark:hover:bg-white/5 sm:text-sm"
            >
              <GoogleMark />
              {t("auth.register.continueGoogle")}
            </button>
            <button
              type="button"
              onClick={() => void continueWith("apple")}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-[#171920] dark:text-white dark:hover:bg-white/5 sm:text-sm"
            >
              <AppleMark />
              {t("auth.register.continueApple")}
            </button>
          </div>
          </>
          ) : null}

          <p className="mt-5 text-center text-sm text-neutral-500 dark:text-white/50">
            {t("auth.register.alreadyHave")}{" "}
            <Link to={loginHref} className="font-semibold text-mkt hover:underline">
              {t("auth.register.loginWord")}
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
