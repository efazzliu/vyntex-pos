import { useEffect, useState } from "react";
import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase.ts";
import { isPasswordRecoveryPending } from "@/lib/password-recovery.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";

type RedirectIfAuthedProps = {
  /** Default destination when a session already exists (e.g. phone app uses `/app`). */
  redirectTo?: string;
};

function safeNextPath(raw: string | null, fallback: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}

/**
 * For /login and /register: if already signed in, send user to the dashboard.
 * Password-recovery sessions go to /update-password instead.
 */
export function RedirectIfAuthed({ redirectTo = "/dashboard" }: RedirectIfAuthedProps) {
  const [params] = useSearchParams();
  const destination = safeNextPath(params.get("next"), redirectTo);
  const [state, setState] = useState<"loading" | "authed" | "anon" | "recovery">("loading");

  useEffect(() => {
    let mounted = true;

    const resolve = (session: { user?: unknown } | null) => {
      if (!mounted) return;
      if (isPasswordRecoveryPending()) {
        setState("recovery");
        return;
      }
      setState(session?.user ? "authed" : "anon");
    };

    void supabase.auth.getSession().then(({ data: { session } }) => {
      resolve(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY" || isPasswordRecoveryPending()) {
        setState("recovery");
        return;
      }
      resolve(session);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (state === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
    );
  }

  if (state === "recovery") {
    return <Navigate to="/update-password" replace />;
  }

  if (state === "authed") {
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
