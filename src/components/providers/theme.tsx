import {
  ThemeProvider as NextThemeProvider,
  type ThemeProviderProps,
} from "next-themes";
import { applyStoredMarketingTheme } from "@/lib/marketing-theme.ts";

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  if (typeof document !== "undefined") applyStoredMarketingTheme();

  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="vyntex-theme"
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemeProvider>
  );
}
