import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Bell,
  Globe,
  Headphones,
  Lock,
  LogOut,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import { useTheme } from "next-themes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";
import { useDashboardLocale } from "./dashboard-locale-context.tsx";
import { useSiteLanguage } from "@/components/providers/site-locale-provider.tsx";
import { setDashboardLang, type DashboardLang } from "@/lib/dashboard-i18n.ts";

function profileInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  if (trimmed.includes("@")) {
    const local = trimmed.split("@")[0] ?? trimmed;
    const parts = local.split(/[._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
    }
    return local.slice(0, 2).toUpperCase();
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

function profileDisplayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Account";
  if (trimmed.includes("@")) {
    const local = trimmed.split("@")[0] ?? trimmed;
    return local.length > 18 ? `${local.slice(0, 16)}…` : local;
  }
  const first = trimmed.split(/\s+/)[0] ?? trimmed;
  return first.length > 18 ? `${first.slice(0, 16)}…` : first;
}

type DashboardProfileMenuProps = {
  profileName: string;
  profileTargetPath: string;
  isAdmin?: boolean;
  emailVerified?: boolean;
  notificationCount?: number;
  onSignOut: () => void;
  trigger: ReactNode;
  align?: "start" | "center" | "end";
  contentClassName?: string;
};

export function DashboardProfileMenu({
  profileName,
  profileTargetPath,
  isAdmin = false,
  emailVerified = false,
  notificationCount = 0,
  onSignOut,
  trigger,
  align = "end",
  contentClassName,
}: DashboardProfileMenuProps) {
  const { t, lang, setLang } = useDashboardLocale();
  const { setLanguage } = useSiteLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);
  useEffect(() => setThemeMounted(true), []);

  const initials = profileInitials(profileName);
  const displayName = profileDisplayName(profileName);
  const isDark = themeMounted && resolvedTheme === "dark";
  // Match the reference menu: theme value stays English ("Light" / "Dark").
  const themeLabel = isDark ? "Dark" : "Light";
  const languageLabel =
    lang === "sq"
      ? t("settings.appearance.lang_native_sq")
      : t("settings.appearance.lang_native_en");
  const roleLabel = isAdmin
    ? t("menu.role_admin")
    : t("menu.role_owner");
  const iconClass = "size-[18px] text-[#1d4ed8] dark:text-sky-300";

  const toggleLanguage = () => {
    const next: DashboardLang = lang === "sq" ? "en" : "sq";
    setLang(next);
    setDashboardLang(next);
    setLanguage(next);
  };

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const itemClass =
    "cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-800 focus:bg-slate-50 dark:text-slate-100 dark:focus:bg-white/[0.06]";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side="bottom"
        sideOffset={8}
        avoidCollisions={false}
        className={cn(
          "w-[17.5rem] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_18px_50px_-24px_rgba(15,23,42,0.45)] dark:border-white/[0.08] dark:bg-[#0b1220]",
          contentClassName,
        )}
      >
        <div className="flex items-center gap-3 px-3 py-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#dbeafe] text-sm font-bold tracking-wide text-[#1d4ed8] dark:bg-sky-500/20 dark:text-sky-100">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {displayName}
              </p>
              {emailVerified || isAdmin ? (
                <BadgeCheck
                  className="size-4 shrink-0 fill-[#1d5ff0] text-white dark:fill-sky-400"
                  aria-label={t("menu.verified")}
                />
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {roleLabel}
            </p>
          </div>
        </div>

        <DropdownMenuSeparator className="mx-2 bg-slate-100 dark:bg-white/10" />

        <DropdownMenuItem asChild className={itemClass}>
          <Link to={profileTargetPath}>
            <User className={iconClass} strokeWidth={1.75} />
            <span className="flex-1">{t("menu.my_profile")}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/dashboard/settings?tab=notifications">
            <Bell className={iconClass} strokeWidth={1.75} />
            <span className="flex-1">{t("menu.notifications")}</span>
            {notificationCount > 0 ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-[#1d5ff0] text-[10px] font-bold text-white">
                {notificationCount > 9 ? "9+" : notificationCount}
              </span>
            ) : null}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/dashboard/settings">
            <Settings className={iconClass} strokeWidth={1.75} />
            <span className="flex-1">{t("menu.settings")}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/dashboard/security">
            <Lock className={iconClass} strokeWidth={1.75} />
            <span className="flex-1">{t("menu.security")}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          className={itemClass}
          onSelect={(e) => {
            e.preventDefault();
            toggleLanguage();
          }}
        >
          <Globe className={iconClass} strokeWidth={1.75} />
          <span className="flex-1">{t("menu.language")}</span>
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
            {languageLabel}
          </span>
        </DropdownMenuItem>

        <DropdownMenuItem
          className={itemClass}
          onSelect={(e) => {
            e.preventDefault();
            toggleTheme();
          }}
        >
          <Sparkles className={iconClass} strokeWidth={1.75} />
          <span className="flex-1">{t("menu.appearance")}</span>
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
            {themeLabel}
          </span>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="mx-2 bg-slate-100 dark:bg-white/10" />

        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/dashboard/support">
            <Headphones className={iconClass} strokeWidth={1.75} />
            <span className="flex-1">{t("menu.help_support")}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="mx-2 bg-slate-100 dark:bg-white/10" />

        <DropdownMenuItem
          className="cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-red-500 focus:bg-red-50 focus:text-red-600 dark:text-red-400 dark:focus:bg-red-500/10 dark:focus:text-red-300"
          onClick={() => void onSignOut()}
        >
          <LogOut className="size-[18px] text-red-500 dark:text-red-400" strokeWidth={1.75} />
          <span className="flex-1">{t("menu.sign_out")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { profileInitials, profileDisplayName };
