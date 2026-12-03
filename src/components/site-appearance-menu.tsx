import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { getMarketingTheme, setMarketingTheme } from "@/lib/marketing-theme.ts";
import { cn } from "@/lib/utils.ts";

export type SiteAppearance = "light" | "dark" | "light-red" | "dark-red";

function currentAppearance(resolvedTheme: string | undefined): SiteAppearance {
  const red = getMarketingTheme() === "red";
  const dark = resolvedTheme === "dark";
  if (red && dark) return "dark-red";
  if (red) return "light-red";
  return dark ? "dark" : "light";
}

function applyAppearance(mode: SiteAppearance, setTheme: (theme: string) => void) {
  setMarketingTheme(mode === "light-red" || mode === "dark-red" ? "red" : "brand");
  setTheme(mode === "dark" || mode === "dark-red" ? "dark" : "light");
}

function RedSwatch({ solid }: { solid: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-4 rounded-full border border-[#ff2d35]",
        solid ? "bg-[#ff2d35]" : "bg-[#fff1f2]",
      )}
    />
  );
}

export function SiteAppearanceMenu({ triggerClassName }: { triggerClassName?: string }) {
  const { t } = useTranslation("site");
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [appearance, setAppearance] = useState<SiteAppearance>(() => {
    if (typeof document === "undefined") return "light";
    return currentAppearance(document.documentElement.classList.contains("dark") ? "dark" : "light");
  });

  useEffect(() => {
    setMounted(true);
    const sync = () => setAppearance(currentAppearance(resolvedTheme));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-marketing-theme", "class"],
    });
    return () => observer.disconnect();
  }, [resolvedTheme]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [open]);

  const choose = (mode: SiteAppearance) => {
    setAppearance(mode);
    setOpen(false);
    applyAppearance(mode, setTheme);
  };

  const options = [
    ["light", t("auth.register.themeLight"), "sun"],
    ["dark", t("auth.register.themeDark"), "moon"],
    ["light-red", t("auth.register.themeLightRed"), "light-red"],
    ["dark-red", t("auth.register.themeDarkRed"), "dark-red"],
  ] as const;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((on) => !on)}
        aria-label={options.find(([id]) => id === appearance)?.[1] ?? t("auth.register.themeLight")}
        aria-expanded={open}
        className={
          triggerClassName ??
          "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-white/15 dark:bg-transparent dark:text-white dark:hover:bg-white/10"
        }
      >
        {appearance === "light-red" || appearance === "dark-red" ? (
          <RedSwatch solid={appearance === "dark-red"} />
        ) : mounted && appearance === "dark" ? (
          <Moon className="size-4" />
        ) : (
          <Sun className="size-4" />
        )}
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-[#171920]">
          {options.map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => choose(id)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-100 dark:text-white dark:hover:bg-white/10",
                appearance === id && "text-mkt",
              )}
            >
              {icon === "sun" ? <Sun className="size-4" /> : null}
              {icon === "moon" ? <Moon className="size-4" /> : null}
              {icon === "light-red" ? <RedSwatch solid={false} /> : null}
              {icon === "dark-red" ? <RedSwatch solid /> : null}
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
