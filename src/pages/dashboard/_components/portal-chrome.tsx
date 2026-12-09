import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Building2, Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import { isAuthEmailVerified } from "@/lib/auth-email-verified.ts";
import { VYNTEX_RED_LOGO_SRC } from "@/lib/marketing-theme.ts";
import { clearDashboardRestaurantId } from "@/hooks/use-dashboard-restaurant.ts";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { usePlatformAdmin } from "@/hooks/use-platform-admin.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { useDashboardLocale } from "./dashboard-locale-context.tsx";
import { DashboardProfileMenu, profileInitials } from "./dashboard-profile-menu.tsx";

export const portalShell = "w-full min-w-0 px-4 pb-10 pt-4 sm:px-6 md:px-6 md:pt-5 lg:px-7";

export const portalCard =
  "rounded-[1.35rem] border border-slate-200/70 bg-white shadow-[0_12px_32px_-22px_rgba(15,23,42,0.35)]";

export function portalShortName(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "";
  if (trimmed.includes("@")) return trimmed.split("@")[0] ?? trimmed;
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

/** Filled red hills fading left with a white V on top, as in the portal photo. */
export function PortalHills() {
  return (
    <div className="pointer-events-none absolute -top-5 bottom-0 -right-4 left-0 overflow-hidden sm:-right-6 lg:-right-7" aria-hidden>
      <div
        className="absolute inset-y-0 right-0 w-[min(52rem,70%)] bg-[radial-gradient(ellipse_70%_90%_at_100%_20%,rgba(254,205,211,0.55),transparent_70%)]"
      />
      <svg
        className="absolute inset-y-0 right-0 h-full w-[min(46rem,62%)]"
        viewBox="0 0 700 140"
        fill="none"
        preserveAspectRatio="none"
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent 0%, #000 22%, #000 40%, rgba(0,0,0,0.35) 75%, transparent 100%), linear-gradient(to right, transparent 0%, #000 45%)",
          maskComposite: "intersect",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, #000 22%, #000 40%, rgba(0,0,0,0.35) 75%, transparent 100%), linear-gradient(to right, transparent 0%, #000 45%)",
          WebkitMaskComposite: "source-in",
        }}
      >
        <defs>
          <linearGradient id="hillBack" x1="0" y1="0" x2="700" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fecdd3" stopOpacity="0" />
            <stop offset="0.45" stopColor="#fda4af" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fb7185" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="hillMid" x1="0" y1="0" x2="700" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fda4af" stopOpacity="0" />
            <stop offset="0.5" stopColor="#f43f5e" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ef2436" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ef2436" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fb7185" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <path d="M0 140C120 140 200 96 300 60C380 32 440 30 500 52C560 74 620 40 700 18V140H0Z" fill="url(#hillBack)" />
        <path d="M140 140C240 140 300 104 380 66C440 38 490 34 540 56C590 78 640 28 700 8V140H140Z" fill="url(#hillMid)" />
        <path d="M330 140C420 140 470 108 540 74C590 50 640 20 700 0V140H330Z" fill="url(#hillFront)" opacity="0.7" />
      </svg>
      <img
        src={VYNTEX_RED_LOGO_SRC}
        alt=""
        className="absolute right-5 top-1/2 h-28 w-28 -translate-y-1/2 object-contain opacity-90 brightness-0 invert"
      />
    </div>
  );
}

type PortalSearchBinding = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

const PortalSearchContext = createContext<{
  binding: PortalSearchBinding | null;
  setBinding: (binding: PortalSearchBinding | null) => void;
} | null>(null);

/** Lets a page filter through the dashboard search bar. */
export function PortalSearchProvider({ children }: { children: ReactNode }) {
  const [binding, setBindingState] = useState<PortalSearchBinding | null>(null);
  const setBinding = useCallback((next: PortalSearchBinding | null) => {
    setBindingState(next);
  }, []);
  const value = useMemo(() => ({ binding, setBinding }), [binding, setBinding]);
  return <PortalSearchContext.Provider value={value}>{children}</PortalSearchContext.Provider>;
}

export function usePortalPageSearch(
  value: string,
  onChange: (value: string) => void,
  placeholder?: string,
) {
  const setBinding = useContext(PortalSearchContext)?.setBinding;
  useEffect(() => {
    if (!setBinding) return;
    setBinding({ value, onChange, placeholder });
    return () => setBinding(null);
  }, [setBinding, value, onChange, placeholder]);
}

export const DASHBOARD_HEADER_LEADING_ID = "dashboard-header-leading";

/** Renders page crumbs inside the dashboard top bar, left of search. */
export function DashboardHeaderLeading({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setSlot(document.getElementById(DASHBOARD_HEADER_LEADING_ID));
  }, []);
  if (!slot) return null;
  return createPortal(children, slot);
}

/** Search, notifications, and profile. Shown on every dashboard page. */
export function PortalAccountTools({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { t } = useDashboardLocale();
  const { user, isAdmin } = useUserRole();
  const { session } = usePlatformAdmin();
  const ctx = useContext(PortalSearchContext);
  const [localQuery, setLocalQuery] = useState("");
  const binding = ctx?.binding ?? null;
  const displayName = user?.name?.trim() || user?.email || t("overview.welcome_user");
  const firstName = portalShortName(displayName) || t("overview.welcome_user");
  const searchValue = binding ? binding.value : localQuery;

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <label className="relative min-w-0 flex-1 md:w-72 md:flex-none">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder={binding?.placeholder ?? t("overview.search_placeholder")}
          value={searchValue}
          onChange={(e) => {
            const next = e.target.value;
            if (binding) binding.onChange(next);
            else setLocalQuery(next);
          }}
          className="h-10 w-full rounded-2xl border border-transparent bg-slate-100/80 pl-10 pr-14 text-sm text-slate-700 shadow-sm outline-none focus:border-[#ef2436]/30 focus:ring-4 focus:ring-[#ef2436]/10"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
          {t("overview.search_shortcut")}
        </kbd>
      </label>
      <Link
        to="/dashboard/settings?tab=notifications"
        className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-500 shadow-sm"
        aria-label={t("overview.notifications")}
      >
        <Bell className="size-4" />
        <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#ef2436] ring-2 ring-white" />
      </Link>
      <DashboardProfileMenu
        profileName={displayName}
        profileTargetPath={isAdmin ? "/admin" : "/dashboard/settings"}
        isAdmin={isAdmin}
        emailVerified={isAuthEmailVerified(session?.user)}
        onSignOut={() => {
          void (async () => {
            clearDashboardRestaurantId();
            await supabase.auth.signOut();
            navigate("/login", { replace: true });
          })();
        }}
        trigger={
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white py-1 pl-1 pr-2.5 shadow-sm"
            aria-label={t("nav.profile_aria")}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-[#ef2436] text-[11px] font-bold text-white">
              {profileInitials(displayName)}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[7rem] truncate text-xs font-semibold text-slate-800">{firstName}</span>
              <span className="block text-[10px] text-slate-400">
                {isAdmin ? t("portal.role_admin") : t("portal.role_owner")}
              </span>
            </span>
            <ChevronDown className="size-3.5 text-slate-400" />
          </button>
        }
      />
    </div>
  );
}

type PortalTopBarProps = {
  venues: Array<{ id: string; name: string }>;
  venueLabel: string;
  selectedVenueId?: string;
  onSelectVenue: (id: string) => void;
  statusOk: boolean | null;
  statusOkLabel: string;
  statusBadLabel: string;
  /** Replaces the venue picker and status pill, e.g. with breadcrumbs. */
  leading?: ReactNode;
  className?: string;
};

/** Venue picker and status. Search, notifications, and profile live in the shell. */
export function PortalTopBar({
  venues,
  venueLabel,
  selectedVenueId,
  onSelectVenue,
  statusOk,
  statusOkLabel,
  statusBadLabel,
  leading,
  className,
}: PortalTopBarProps) {
  const { t } = useDashboardLocale();

  return (
    <div className={cn("relative z-10 mb-5 flex min-w-0 flex-wrap items-center gap-2", className)}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {leading ?? (
        <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm"
            >
              <Building2 className="size-4 shrink-0 text-[#ef2436]" strokeWidth={1.8} />
              <span className="max-w-[14rem] truncate">{venueLabel}</span>
              <ChevronDown className="size-4 shrink-0 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 rounded-xl">
            {venues.map((venue) => {
              const selected = venue.id === selectedVenueId;
              return (
                <DropdownMenuItem
                  key={venue.id}
                  onClick={() => onSelectVenue(venue.id)}
                  className={cn("gap-2", selected && "bg-[#ef2436]/5 font-semibold text-[#ef2436]")}
                >
                  <span className="min-w-0 flex-1 truncate">{venue.name}</span>
                  {selected ? <Check className="size-4 shrink-0" /> : null}
                </DropdownMenuItem>
              );
            })}
            {venues.length === 0 ? (
              <DropdownMenuItem asChild>
                <Link to="/dashboard/get-started">{t("overview.activate_license")}</Link>
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
            statusOk === false ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700",
          )}
        >
          <span className={cn("size-1.5 rounded-full", statusOk === false ? "bg-amber-500" : "bg-emerald-500")} />
          {statusOk === false ? statusBadLabel : statusOkLabel}
        </span>
        </>
        )}
      </div>
    </div>
  );
}
