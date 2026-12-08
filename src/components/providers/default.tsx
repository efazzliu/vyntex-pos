import { ConvexProvider } from "./convex.tsx";
import { PasswordRecoveryListener } from "./password-recovery-listener.tsx";
import { QueryClientProvider } from "./query-client.tsx";
import { SiteLocaleProvider } from "./site-locale-provider.tsx";
import { SupabaseProvider } from "./supabase.tsx";
import { ThemeProvider } from "./theme.tsx";
import { TooltipProvider } from "../ui/tooltip.tsx";

export function DefaultProviders({ children }: { children: React.ReactNode }) {
  return (
    <SupabaseProvider>
      <PasswordRecoveryListener />
      <ConvexProvider>
        <QueryClientProvider>
          <SiteLocaleProvider>
            <TooltipProvider>
              <ThemeProvider>{children}</ThemeProvider>
            </TooltipProvider>
          </SiteLocaleProvider>
        </QueryClientProvider>
      </ConvexProvider>
    </SupabaseProvider>
  );
}
