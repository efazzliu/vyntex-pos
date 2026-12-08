import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { SiteLanguageToggle } from "@/components/site-language-toggle.tsx";
import Navbar from "@/components/navbar.tsx";
import { isSupabaseConfigured, supabase } from "@/lib/supabase.ts";
import {
  clearPasswordRecoveryPending,
  isPasswordRecoveryPending,
  markPasswordRecoveryPending,
} from "@/lib/password-recovery.ts";
import { APP_VERSION_LABEL, VYNTEX_APP_LOGO_SRC } from "@/lib/site-constants.ts";

type UpdatePasswordPageProps = {
  /** Where to go after a successful reset (web dashboard vs phone app). */
  afterReset?: string;
  /** Phone shell: compact form without marketing chrome. */
  formOnly?: boolean;
};

export default function UpdatePasswordPage({
  afterReset = "/dashboard",
  formOnly = false,
}: UpdatePasswordPageProps) {
  const { t } = useTranslation("site");
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        markPasswordRecoveryPending();
      }
      if (session?.user) {
        setHasSession(true);
        setReady(true);
      }
    });

    void (async () => {
      await supabase.auth.getSession().then(({ data: { session } }) => {
        if (!mounted) return;
        if (session?.user) {
          setHasSession(true);
        }
        setReady(true);
      });
    })();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      return void toast.error(t("auth.login.supabaseNotConfigured"));
    }
    if (password.length < 8) {
      return void toast.error(t("auth.updatePassword.errorLength"));
    }
    if (password !== confirm) {
      return void toast.error(t("auth.updatePassword.errorMismatch"));
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message);
        return;
      }
      clearPasswordRecoveryPending();
      toast.success(t("auth.updatePassword.successToast"));
      navigate(afterReset, { replace: true });
    } finally {
      setLoading(false);
    }
  };

  const body = !ready ? (
    <p className="text-sm text-slate-500">{t("auth.updatePassword.loading")}</p>
  ) : !hasSession ? (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{t("auth.updatePassword.missingSession")}</p>
      <Button asChild className="h-11 w-full rounded-xl bg-brand hover:bg-brand-hover">
        <Link to="/login">{t("auth.updatePassword.backToLogin")}</Link>
      </Button>
    </div>
  ) : (
    <>
      <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t("auth.updatePassword.secureBadge")}
      </p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">{t("auth.updatePassword.heading")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("auth.updatePassword.subtitle")}</p>
      {isPasswordRecoveryPending() ? null : (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {t("auth.updatePassword.signedInHint")}
        </p>
      )}
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="new-password" className="text-slate-800">
            {t("auth.updatePassword.newPasswordLabel")}
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="new-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-11 text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-brand/40"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
              aria-label={showPassword ? t("auth.updatePassword.hidePassword") : t("auth.updatePassword.showPassword")}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm-password" className="text-slate-800">
            {t("auth.updatePassword.confirmPasswordLabel")}
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-brand/40"
            />
          </div>
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-xl bg-gradient-to-r from-brand to-brand-sky text-white shadow-lg shadow-brand/30 transition hover:scale-[1.01] hover:from-brand-hover hover:to-brand-hover"
        >
          {loading ? t("auth.updatePassword.submitLoading") : t("auth.updatePassword.submit")}
        </Button>
      </form>
    </>
  );

  if (formOnly) {
    return (
      <div className="site-marketing relative min-h-dvh w-full bg-white">
        <div className="absolute right-4 top-4 z-10">
          <SiteLanguageToggle triggerClassName="border-slate-200 bg-white" />
        </div>
        <div className="flex min-h-dvh w-full items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">{body}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="site-marketing relative min-h-dvh w-full bg-gradient-to-b from-slate-50 via-white to-slate-100">
      <Navbar />
      <div className="flex min-h-[calc(100dvh-4rem)] w-full items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <img src={VYNTEX_APP_LOGO_SRC} alt="Vyntex POS" className="h-10 w-10" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Vyntex POS</p>
              <p className="text-xs text-slate-500">v{APP_VERSION_LABEL}</p>
            </div>
          </div>
          {body}
        </div>
      </div>
    </div>
  );
}
