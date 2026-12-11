import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase.ts";
import {
  getPlatformAdminRole,
  type PlatformAdminRole,
} from "@/lib/platform-admin.ts";

export function usePlatformAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverAdmin, setServerAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const userId = session?.user?.id;
    if (!userId) {
      setServerAdmin(false);
      return;
    }

    void (async () => {
      const { data, error } = await supabase.rpc("vyntex_is_platform_admin");
      if (cancelled) return;
      if (error) {
        setServerAdmin(false);
        return;
      }
      setServerAdmin(data === true);
    })();

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  const email = session?.user?.email ?? null;
  const meta = session?.user?.user_metadata as { full_name?: string } | undefined;
  const name =
    (meta?.full_name && String(meta.full_name).trim()) || email || "";

  const envRole = getPlatformAdminRole(email);
  const adminRole: PlatformAdminRole | null = envRole ?? (serverAdmin ? "full" : null);

  return {
    session,
    loading,
    isPlatformAdmin: adminRole !== null,
    platformAdminRole: adminRole,
    profile: { email: email ?? "", name },
  };
}
