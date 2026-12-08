import { useEffect } from "react";
import { supabase } from "@/lib/supabase.ts";
import { markPasswordRecoveryPending } from "@/lib/password-recovery.ts";

/**
 * Watches Supabase auth for PASSWORD_RECOVERY so login/authed redirects
 * send the user to /update-password instead of the dashboard.
 */
export function PasswordRecoveryListener() {
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        markPasswordRecoveryPending();
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  return null;
}
