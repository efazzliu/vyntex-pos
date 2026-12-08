import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BarChart3, Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck, UserRound, Zap } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { isSupabaseConfigured, supabase } from "@/lib/supabase.ts";
import { getPasswordResetRedirectTo, getPublicAppOrigin } from "@/lib/auth-redirects.ts";
import { isEmailBanned } from "@/lib/supabase-pos/admin-ops.ts";
import { registerUrlWithFreeTrial } from "@/lib/free-trial.ts";
import { toast } from "sonner";
import { SiteLanguageToggle } from "@/components/site-language-toggle.tsx";
import Navbar from "@/components/navbar.tsx";
import { APP_VERSION_LABEL } from "@/lib/site-constants.ts";
import { MARKETING_DEVICE_ART, useMarketingAppearance, useMarketingLogoSrc } from "@/lib/marketing-theme.ts";

const REMEMBER_EMAIL_KEY = "vyntex.login.email";

function safeReturnPath(from: unknown): string | null {
  if (typeof from !== "string" || !from.startsWith("/") || from.startsWith("//")) {
    return null;
  }
  return from;
}

type LoginPageProps = {
  defaultAfterLogin?: string;
  showManagerCodeLink?: boolean;
  /** When false, hide “create account” (phone app is login-only). Default true for web. */
  showCreateAccountLink?: boolean;
  /** Phone app: link to waiter PIN login. */
  showWaiterLink?: boolean;
  /** Phone app: only the sign-in form — no marketing nav or hero panel. */
  formOnly?: boolean;
};

export default function LoginPageModern({
  defaultAfterLogin = "/dashboard",
  showManagerCodeLink = false,
  showCreateAccountLink = true,
  showWaiterLink = false,
  formOnly = false,
}: LoginPageProps) {
  const { t } = useTranslation("site");
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const returnTo =
    safeReturnPath(params.get("next")) ??
    safeReturnPath((location.state as { from?: unknown } | null)?.from) ??
    defaultAfterLogin;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [remember, setRemember] = useState(true);
  const appearance = useMarketingAppearance();
  const logoSrc = useMarketingLogoSrc();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      return void toast.error(t("auth.login.supabaseNotConfigured"));
    }
    try {
      if (await isEmailBanned(email.trim())) {
        return void toast.error("Ky llogari është e bllokuar. Kontaktoni mbështetjen.");
      }
    } catch {
      /* ban check unavailable */
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      const code = (error as { code?: string }).code?.toLowerCase();
      const msg = error.message?.toLowerCase() ?? "";
      if (
        code === "email_not_confirmed" ||
        msg.includes("email not confirmed") ||
        msg.includes("email_not_confirmed")
      ) {
        return void toast.error(t("auth.login.verifyEmail"));
      }
      return void toast.error(error.message);
    }
    if (!data.session) {
      return void toast.error(t("auth.login.verifyEmail"));
    }
    try {
      if (remember) localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_EMAIL_KEY);
    } catch {
      /* ignore */
    }
    toast.success(t("auth.login.successToast"));
    navigate(returnTo, { replace: true });
  };

  const handlePasswordReset = async () => {
    const emailNorm = email.trim();
    if (!emailNorm) return void toast.error(t("auth.login.enterEmailFirst"));
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailNorm, {
        redirectTo: getPasswordResetRedirectTo(),
      });
      if (error) return void toast.error(error.message);
      toast.success(t("auth.login.resetEmailSent"));
    } finally {
      setSendingReset(false);
    }
  };

  const handleResendVerification = async () => {
    const emailNorm = email.trim();
    if (!emailNorm) return void toast.error(t("auth.login.enterEmailFirst"));
    setSendingVerification(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: emailNorm,
        options: {
          emailRedirectTo: `${getPublicAppOrigin()}/login`,
        },
      });
      if (error) return void toast.error(error.message);
      toast.success(t("auth.login.verificationEmailSent"));
    } finally {
      setSendingVerification(false);
    }
  };

  const form = (
    <>
      {!isSupabaseConfigured ? (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {t("auth.login.supabaseNotConfigured")}
        </p>
      ) : null}
      <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t("auth.login.secureBadge")}
      </p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">{t("auth.login.heading")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("auth.login.subtitle")}</p>
      <form onSubmit={handleLogin} className="mt-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-slate-800">
            {t("auth.login.emailLabel")}
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-brand/40"
            />
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <button
              type="button"
              onClick={() => void handlePasswordReset()}
              disabled={sendingReset}
              className="text-brand"
            >
              {sendingReset ? t("auth.login.sendingReset") : t("auth.login.forgotPassword")}
            </button>
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              disabled={sendingVerification}
              className="text-brand"
            >
              {sendingVerification
                ? t("auth.login.sendingVerification")
                : t("auth.login.resendVerification")}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-slate-800">
            {t("auth.login.passwordLabel")}
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-11 text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-brand/40"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-gradient-to-r from-brand to-brand-sky text-white shadow-lg shadow-brand/30 transition hover:scale-[1.01] hover:from-brand-hover hover:to-brand-hover">
          {loading ? t("auth.login.submitLoading") : t("auth.login.submit")}
        </Button>
      </form>
      {showCreateAccountLink ? (
        <p className="mt-5 text-center text-sm text-slate-600">
          {t("auth.login.noAccount")}{" "}
          <Link to={registerUrlWithFreeTrial()} className="font-semibold text-brand hover:underline">
            {t("auth.login.createAccount")}
          </Link>
        </p>
      ) : null}
      {showManagerCodeLink ? (
        <p className="mt-4 text-center text-sm">
          <Link to="/redeem-code" className="text-brand">
            {t("auth.login.managerCodeLink")}
          </Link>
        </p>
      ) : null}
      {showWaiterLink ? (
        <p className="mt-4 text-center text-sm">
          <Link to="/waiter" className="text-brand">
            {t("phone.waiter.loginLink")}
          </Link>
        </p>
      ) : null}
    </>
  );

  if (formOnly) {
    return (
      <div className="site-marketing relative min-h-dvh w-full bg-white">
        <div className="absolute right-4 top-4 z-10">
          <SiteLanguageToggle triggerClassName="border-slate-200 bg-white" />
        </div>
        <div className="flex min-h-dvh w-full items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">{form}</div>
        </div>
      </div>
    );
  }

  const fieldClass =
    "h-12 rounded-xl border-neutral-200 bg-white pl-10 text-sm text-neutral-900 shadow-none placeholder:text-neutral-400 focus-visible:border-mkt/70 focus-visible:ring-mkt/25 dark:border-white/10 dark:bg-[#171920] dark:text-white dark:placeholder:text-white/35";
  const perks = [
    { icon: Zap, label: t("home.hero.perkFast") },
    { icon: ShieldCheck, label: t("home.hero.perkSecure") },
    { icon: BarChart3, label: t("home.hero.perkBuilt") },
  ] as const;

  return (
    <div className="site-marketing relative flex min-h-svh flex-col overflow-hidden bg-[#f7f8fb] text-neutral-950 dark:bg-[#07080d] dark:text-white">
      <div className="pointer-events-none absolute -left-40 top-10 h-[32rem] w-[32rem] rounded-full bg-mkt/10 blur-3xl dark:bg-mkt/20" aria-hidden />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[28rem] w-[28rem] rounded-full bg-mkt/10 blur-3xl dark:bg-mkt/15" aria-hidden />

      <Navbar />

      <main className="relative z-10 grid w-full flex-1 items-center gap-10 px-6 pb-12 pt-24 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,28rem)] lg:gap-16 lg:px-16 lg:pb-10 lg:pt-28 xl:px-24">
        <section className="hidden min-w-0 lg:block">
          <div className="flex items-center gap-2.5">
            <img src={logoSrc} alt="" className="h-10 w-10 object-contain" />
            <span className="text-2xl font-extrabold tracking-tight">
              Vyntex<span className="text-mkt">POS</span>
            </span>
          </div>
          <p className="mt-3 text-sm text-neutral-500 dark:text-white/55">{t("auth.login.productLine")}</p>
          <h1 className="mt-8 max-w-xl text-4xl font-extrabold leading-[1.08] tracking-tight xl:text-5xl">
            {t("home.hero.line1")}
            <br />
            {t("home.hero.line2")} <span className="text-mkt">{t("home.hero.highlight")}</span>
          </h1>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
            {perks.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 dark:text-white/70">
                <Icon className="size-4 text-mkt" />
                {label}
              </li>
            ))}
          </ul>
          <img
            src={MARKETING_DEVICE_ART[appearance]}
            alt=""
            draggable={false}
            className="mt-8 block h-auto w-full max-w-2xl select-none"
            style={{
              filter: appearance === "dark" || appearance === "dark-red"
                ? "drop-shadow(0 26px 22px rgba(0,0,0,0.45))"
                : "drop-shadow(0 16px 16px rgba(15,23,42,0.1))",
            }}
          />
        </section>

        <section className="mx-auto w-full max-w-md rounded-[1.7rem] border border-neutral-200/80 bg-white px-6 py-8 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#12141a] dark:shadow-[0_0_80px_var(--mkt-glow)] sm:px-8 sm:py-9">
          <div className="flex items-center justify-center gap-2">
            <img src={logoSrc} alt="" className="h-8 w-8 object-contain" />
            <span className="text-xl font-extrabold tracking-tight">
              Vyntex<span className="text-mkt">POS</span>
            </span>
          </div>
          <h2 className="mt-5 text-center text-3xl font-extrabold tracking-tight">{t("auth.login.welcomeBack")}</h2>
          <p className="mt-1.5 text-center text-sm text-neutral-500 dark:text-white/55">{t("auth.login.welcomeSubtitle")}</p>

          {!isSupabaseConfigured ? (
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {t("auth.login.supabaseNotConfigured")}
            </p>
          ) : null}

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <div>
              <Label htmlFor="email" className="text-sm font-semibold text-neutral-800 dark:text-white">
                {t("auth.login.userLabel")}
              </Label>
              <div className="relative mt-1.5">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={t("auth.login.userPlaceholder")}
                  className={fieldClass}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="password" className="text-sm font-semibold text-neutral-800 dark:text-white">
                {t("auth.login.passwordLabel")}
              </Label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder={t("auth.login.passwordPlaceholder")}
                  className={`${fieldClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neutral-500 hover:text-neutral-800 dark:text-white/50 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="size-4 rounded border-neutral-300 accent-[var(--mkt-accent)]"
                />
                {t("auth.login.remember")}
              </label>
              <button
                type="button"
                onClick={() => void handlePasswordReset()}
                disabled={sendingReset}
                className="font-semibold text-mkt hover:underline disabled:opacity-60"
              >
                {sendingReset ? t("auth.login.sendingReset") : t("auth.login.forgotPassword")}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-mkt text-sm font-bold text-white shadow-[0_10px_28px_var(--mkt-glow-strong)] transition-opacity hover:bg-mkt-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="size-4" />
              {loading ? t("auth.login.submitLoading") : t("auth.register.loginWord")}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-neutral-400 dark:text-white/35">
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
            {t("auth.login.or")}
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
          </div>

          {showCreateAccountLink ? (
            <Link
              to={registerUrlWithFreeTrial()}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-neutral-200 text-sm font-semibold text-neutral-800 transition-colors hover:border-mkt/40 hover:text-mkt dark:border-white/15 dark:text-white dark:hover:bg-white/5"
            >
              {t("auth.login.createAccount")}
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => void handleResendVerification()}
            disabled={sendingVerification}
            className="mt-3 w-full text-center text-xs font-medium text-neutral-500 hover:text-mkt disabled:opacity-60 dark:text-white/45"
          >
            {sendingVerification ? t("auth.login.sendingVerification") : t("auth.login.resendVerification")}
          </button>

          {showManagerCodeLink ? (
            <p className="mt-3 text-center text-sm">
              <Link to="/redeem-code" className="text-mkt">
                {t("auth.login.managerCodeLink")}
              </Link>
            </p>
          ) : null}
          {showWaiterLink ? (
            <p className="mt-3 text-center text-sm">
              <Link to="/waiter" className="text-mkt">
                {t("phone.waiter.loginLink")}
              </Link>
            </p>
          ) : null}

          <p className="mt-6 text-center text-[11px] text-neutral-400 dark:text-white/35">
            {t("auth.login.footerCopy", { version: APP_VERSION_LABEL, year: new Date().getFullYear() })}
          </p>
        </section>
      </main>
    </div>
  );
}
