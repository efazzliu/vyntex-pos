import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  ChevronRight,
  CloudCog,
  Copy,
  Globe,
  Landmark,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Percent,
  Phone,
  Plus,
  Printer,
  ReceiptText,
  Settings,
  SlidersHorizontal,
  Store,
  Tag,
  Users,
  WifiOff,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import { dashboardTypeLabel } from "@/lib/dashboard-i18n.ts";
import {
  fetchDashboardBusinessProfile,
  saveDashboardBusinessProfile,
  type DashboardBusinessProfile,
} from "@/lib/supabase-pos/business-profile.ts";
import { listTemplates, saveTemplate } from "@/lib/supabase-pos/templates-ops.ts";
import type { DashboardPosDevice } from "@/lib/supabase-pos/device-presence.ts";
import type { DashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { portalCard as card } from "@/pages/dashboard/_components/portal-chrome.tsx";
import { VenuePrintersSection } from "./venue-printers.tsx";
import { VenueUsersSection, VenueUsersAddButton } from "./venue-users.tsx";
import { VenueDataSyncSection } from "./venue-data-sync.tsx";

type ReceiptTemplate = Awaited<ReturnType<typeof listTemplates>>[number];

const SECTIONS = ["general", "printers", "users", "fiscal", "data", "advanced"] as const;
type SettingsSection = (typeof SECTIONS)[number];

const TIMEZONES = ["Europe/Pristina", "Europe/Tirane", "Europe/Skopje", "Europe/Belgrade", "Europe/Rome", "Europe/Berlin", "Europe/London"];

function timezoneLabel(timezone: string) {
  try {
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "shortOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return offset ? `${timezone} (${offset})` : timezone;
  } catch {
    return timezone;
  }
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
      {children}
      {required ? <span className="ml-0.5 text-[#ef2436]">*</span> : null}
    </span>
  );
}

function IconInput({ icon: Icon, className, ...props }: ComponentProps<typeof Input> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
      <Input
        {...props}
        className={cn(
          "h-10 rounded-xl border-slate-200 bg-white pl-9 text-[13px] shadow-none focus-visible:border-[#ef2436]/40 focus-visible:ring-[#ef2436]/10",
          className,
        )}
      />
    </div>
  );
}

function Block({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
          <Icon className="size-[18px] text-[#ef2436]" strokeWidth={1.8} />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function PreferenceCard({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200/70 p-3.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
        <Icon className="size-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-slate-500">{description}</span>
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]"
      />
    </label>
  );
}

function InfoCard({
  icon: Icon,
  title,
  description,
  aside,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  aside: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 p-3.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#ef2436]">
        <Icon className="size-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-slate-500">{description}</span>
      </span>
      <span className="shrink-0">{aside}</span>
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
      <span className="text-slate-500">{label}</span>
      <span className="min-w-0 truncate text-right font-medium text-slate-800">{children}</span>
    </div>
  );
}

export function VenueSettingsPanel({
  venue,
  staff,
  devices,
  roleLabel,
  onSaved,
  onStaffChanged,
}: {
  venue: DashboardRestaurant;
  staff: Array<{
    id: string;
    name: string;
    role: string;
    is_active: boolean | null;
    created_at?: string | null;
    permissions?: Record<string, unknown> | null;
  }> | null;
  devices: DashboardPosDevice[] | null;
  roleLabel: (role: string) => string;
  onSaved: () => Promise<void>;
  onStaffChanged: () => Promise<void>;
}) {
  const { t, lang } = useDashboardLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const sectionParam = searchParams.get("section");
  const section: SettingsSection = SECTIONS.includes(sectionParam as SettingsSection)
    ? (sectionParam as SettingsSection)
    : "general";

  const [profile, setProfile] = useState<DashboardBusinessProfile | null>(null);
  const [initialProfile, setInitialProfile] = useState<DashboardBusinessProfile | null>(null);
  const [receipt, setReceipt] = useState<ReceiptTemplate | null>(null);
  const [initialReceipt, setInitialReceipt] = useState<ReceiptTemplate | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [usersAddTick, setUsersAddTick] = useState(0);
  const [usersPane, setUsersPane] = useState<"users" | "permissions">("users");

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    void Promise.all([fetchDashboardBusinessProfile(venue.id), listTemplates(venue.licenseKey)])
      .then(([businessProfile, templates]) => {
        if (cancelled) return;
        const fiscal = templates.find((tpl) => tpl.templateType === "fiscal_receipt") ?? null;
        setProfile(businessProfile);
        setInitialProfile(structuredClone(businessProfile));
        setReceipt(fiscal);
        setInitialReceipt(fiscal ? structuredClone(fiscal) : null);
      })
      .catch((reason) => !cancelled && setLoadError(reason instanceof Error ? reason.message : String(reason)));
    return () => {
      cancelled = true;
    };
  }, [venue.id, venue.licenseKey]);

  const dirty =
    JSON.stringify(profile) !== JSON.stringify(initialProfile) ||
    JSON.stringify(receipt) !== JSON.stringify(initialReceipt);

  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of staff ?? []) counts.set(member.role, (counts.get(member.role) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [staff]);

  const update = <K extends keyof DashboardBusinessProfile>(key: K, value: DashboardBusinessProfile[K]) => {
    setProfile((current) => (current ? { ...current, [key]: value } : current));
  };
  const updateReceiptLabel = (key: "headerText" | "footerText", value: string) => {
    setReceipt((current) => (current ? { ...current, labels: { ...current.labels, [key]: value } } : current));
  };
  const updateReceiptToggle = (key: "logo" | "taxDetails", value: boolean) => {
    setReceipt((current) => (current ? { ...current, toggles: { ...current.toggles, [key]: value } } : current));
  };

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      await saveDashboardBusinessProfile(profile);
      if (receipt) {
        await saveTemplate({
          licenseKey: venue.licenseKey,
          templateType: "fiscal_receipt",
          toggles: receipt.toggles,
          labels: receipt.labels,
          styles: receipt.styles,
          printerId: receipt.printerId ?? undefined,
        });
      }
      setInitialProfile(structuredClone(profile));
      setInitialReceipt(receipt ? structuredClone(receipt) : null);
      await onSaved();
      toast.success(t("portal.vs_saved"));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setProfile(initialProfile ? structuredClone(initialProfile) : null);
    setReceipt(initialReceipt ? structuredClone(initialReceipt) : null);
  };

  const copyId = () => {
    void navigator.clipboard.writeText(venue.licenseKey).then(() => toast.success(t("portal.vd_copied")));
  };

  const nav: Array<{ id: SettingsSection; icon: LucideIcon; title: string; description: string }> = [
    { id: "general", icon: Settings, title: t("portal.vs_general"), description: t("portal.vs_general_desc") },
    { id: "printers", icon: Printer, title: t("portal.vs_printers"), description: t("portal.vs_printers_desc") },
    { id: "users", icon: Users, title: t("portal.vs_users"), description: t("portal.vs_users_desc") },
    { id: "fiscal", icon: Layers, title: t("portal.vs_fiscal"), description: t("portal.vs_fiscal_desc") },
    { id: "data", icon: CloudCog, title: t("portal.vs_data"), description: t("portal.vs_data_desc") },
    { id: "advanced", icon: SlidersHorizontal, title: t("portal.vs_advanced"), description: t("portal.vs_advanced_desc") },
  ];
  const current = nav.find((n) => n.id === section) ?? nav[0];
  const editable = section === "general" || section === "fiscal" || section === "advanced";

  const setSection = (next: SettingsSection) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", "settings");
    if (next === "general") params.delete("section");
    else params.set("section", next);
    setSearchParams(params);
  };

  const timezoneOptions = profile && !TIMEZONES.includes(profile.timezone) && profile.timezone
    ? [profile.timezone, ...TIMEZONES]
    : TIMEZONES;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className={cn(card, "p-2")}>
        <ul className="divide-y divide-slate-100">
          {nav.map((item) => {
            const active = item.id === section;
            return (
              <li key={item.id} className="py-0.5">
                <button
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                    active ? "bg-rose-50" : "hover:bg-slate-50",
                  )}
                >
                  <item.icon
                    className={cn("size-5 shrink-0", active ? "text-[#ef2436]" : "text-slate-500")}
                    strokeWidth={1.7}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[13.5px] font-semibold", active ? "text-[#ef2436]" : "text-slate-900")}>
                      {item.title}
                    </span>
                    <span className="block truncate text-[11.5px] text-slate-500">{item.description}</span>
                  </span>
                  {active ? <ChevronRight className="size-4 shrink-0 text-[#ef2436]" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className={cn(card, "p-5")}>
        <div className="mb-5 flex items-center gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436]">
            <current.icon className="size-5" strokeWidth={1.7} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[1.2rem] font-bold tracking-tight text-slate-900">{t(`portal.vs_${section}_title`)}</h2>
            <p className="text-[13px] text-slate-500">{t(`portal.vs_${section}_subtitle`, { venue: venue.name })}</p>
          </div>
          {section === "printers" ? (
            <Link
              to="/dashboard/downloads"
              className="ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-[#d31028]"
            >
              <Plus className="size-4" />
              {t("portal.dv_add")}
            </Link>
          ) : section === "users" && usersPane === "users" ? (
            <VenueUsersAddButton onClick={() => setUsersAddTick((n) => n + 1)} />
          ) : null}
        </div>

        {loadError ? (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">{loadError}</p>
        ) : !profile ? (
          <div className="space-y-3">
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-4">
            {section === "general" ? (
              <>
                <Block icon={Store} title={t("portal.vs_location_info")}>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <label>
                      <FieldLabel required>{t("portal.vs_location_name")}</FieldLabel>
                      <IconInput icon={Building2} value={profile.name} onChange={(e) => update("name", e.target.value)} />
                    </label>
                    <div>
                      <FieldLabel>{t("portal.vs_location_id")}</FieldLabel>
                      <div className="flex gap-2">
                        <div className="min-w-0 flex-1">
                          <IconInput icon={Tag} value={venue.licenseKey} readOnly className="bg-slate-50 text-slate-600" />
                        </div>
                        <button
                          type="button"
                          onClick={copyId}
                          aria-label={t("portal.vd_copy")}
                          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                        >
                          <Copy className="size-4" />
                        </button>
                      </div>
                    </div>
                    <label>
                      <FieldLabel>{t("portal.vd_address")}</FieldLabel>
                      <IconInput icon={MapPin} value={profile.address} onChange={(e) => update("address", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vd_phone")}</FieldLabel>
                      <IconInput icon={Phone} value={profile.phone} onChange={(e) => update("phone", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vd_email")}</FieldLabel>
                      <IconInput
                        icon={Mail}
                        type="email"
                        value={profile.email}
                        onChange={(e) => update("email", e.target.value)}
                      />
                    </label>
                    <div>
                      <FieldLabel>{t("portal.vd_timezone")}</FieldLabel>
                      <Select value={profile.timezone} onValueChange={(value) => update("timezone", value)}>
                        <SelectTrigger className="h-10 w-full rounded-xl border-slate-200 text-[13px]">
                          <span className="flex items-center gap-2">
                            <Globe className="size-4 text-slate-400" strokeWidth={1.8} />
                            <SelectValue />
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {timezoneOptions.map((tz) => (
                            <SelectItem key={tz} value={tz}>
                              {timezoneLabel(tz)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </Block>

                <Block icon={SlidersHorizontal} title={t("portal.vs_preferences")}>
                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoCard
                      icon={CloudCog}
                      title={t("portal.vs_auto_sync")}
                      description={t("portal.vs_auto_sync_desc")}
                      aside={
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          {t("portal.vs_always_on")}
                        </span>
                      }
                    />
                    <InfoCard
                      icon={Bell}
                      title={t("portal.vs_notifications")}
                      description={t("portal.vs_notifications_desc")}
                      aside={
                        <Link
                          to="/dashboard/settings?tab=notifications"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11.5px] font-semibold text-[#ef2436] hover:bg-rose-50"
                        >
                          {t("portal.vs_manage")}
                          <ArrowRight className="size-3" />
                        </Link>
                      }
                    />
                    {receipt ? (
                      <>
                      <PreferenceCard
                        icon={ReceiptText}
                        title={t("portal.vs_pref_logo")}
                        description={t("portal.vs_pref_logo_desc")}
                        checked={receipt.toggles.logo}
                        onChange={(checked) => updateReceiptToggle("logo", checked)}
                      />
                      <PreferenceCard
                        icon={Percent}
                        title={t("portal.vs_pref_tax")}
                        description={t("portal.vs_pref_tax_desc")}
                        checked={receipt.toggles.taxDetails}
                        onChange={(checked) => updateReceiptToggle("taxDetails", checked)}
                      />
                      </>
                    ) : null}
                  </div>
                </Block>
              </>
            ) : null}

            {section === "printers" ? (
              <VenuePrintersSection venueId={venue.id} licenseKey={venue.licenseKey} devices={devices} />
            ) : null}

            {section === "users" ? (
              <VenueUsersSection
                venueId={venue.id}
                licenseKey={venue.licenseKey}
                staff={staff}
                roleLabel={roleLabel}
                addTick={usersAddTick}
                pane={usersPane}
                onPaneChange={setUsersPane}
                onChanged={onStaffChanged}
              />
            ) : null}

{section === "fiscal" ? (
              <>
                <Block icon={Landmark} title={t("portal.vs_tax_ids")}>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <label className="sm:col-span-2">
                      <FieldLabel>{t("portal.vs_legal_name")}</FieldLabel>
                      <IconInput icon={Building2} value={profile.legalName} onChange={(e) => update("legalName", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_tax_number")}</FieldLabel>
                      <IconInput icon={Tag} value={profile.taxNumber} onChange={(e) => update("taxNumber", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_vat_number")}</FieldLabel>
                      <IconInput icon={Tag} value={profile.vatNumber} onChange={(e) => update("vatNumber", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_default_vat")}</FieldLabel>
                      <IconInput
                        icon={Percent}
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={Math.round(profile.defaultVatRate * 10000) / 100}
                        onChange={(e) => update("defaultVatRate", Number(e.target.value) / 100)}
                      />
                    </label>
                  </div>
                  <p className="mt-3 text-[12px] text-amber-700">{t("portal.vs_vat_hint")}</p>
                </Block>
                {receipt ? (
                  <Block icon={ReceiptText} title={t("portal.vs_receipt")}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label>
                        <FieldLabel>{t("portal.vs_receipt_header")}</FieldLabel>
                        <Textarea
                          rows={4}
                          value={receipt.labels.headerText}
                          onChange={(e) => updateReceiptLabel("headerText", e.target.value)}
                          className="rounded-xl text-[13px]"
                        />
                      </label>
                      <label>
                        <FieldLabel>{t("portal.vs_receipt_footer")}</FieldLabel>
                        <Textarea
                          rows={4}
                          value={receipt.labels.footerText}
                          onChange={(e) => updateReceiptLabel("footerText", e.target.value)}
                          className="rounded-xl text-[13px]"
                        />
                      </label>
                    </div>
                  </Block>
                ) : null}
              </>
            ) : null}

            {section === "data" ? (
              <VenueDataSyncSection venue={venue} devices={devices} onRefresh={onSaved} />
            ) : null}

            {section === "advanced" ? (
              <>
                <Block icon={SlidersHorizontal} title={t("portal.vs_regional")}>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel>{t("portal.vd_type")}</FieldLabel>
                      <IconInput icon={Store} value={dashboardTypeLabel(profile.type, lang)} readOnly className="bg-slate-50 text-slate-600" />
                    </div>
                    <label>
                      <FieldLabel>{t("portal.vs_website")}</FieldLabel>
                      <IconInput icon={Globe} value={profile.website} onChange={(e) => update("website", e.target.value)} placeholder="https://" />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_city")}</FieldLabel>
                      <IconInput icon={MapPin} value={profile.city} onChange={(e) => update("city", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_postal_code")}</FieldLabel>
                      <IconInput icon={Mail} value={profile.postalCode} onChange={(e) => update("postalCode", e.target.value)} />
                    </label>
                    <label>
                      <FieldLabel>{t("portal.vs_country")}</FieldLabel>
                      <IconInput icon={Globe} value={profile.country} onChange={(e) => update("country", e.target.value)} />
                    </label>
                    <div>
                      <FieldLabel>{t("portal.vs_currency")}</FieldLabel>
                      <Select value={profile.currency} onValueChange={(value) => update("currency", value)}>
                        <SelectTrigger className="h-10 w-full rounded-xl border-slate-200 text-[13px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="EUR">EUR — Euro</SelectItem>
                          <SelectItem value="ALL">ALL — Albanian Lek</SelectItem>
                          <SelectItem value="Lek">Lek — Albanian Lek (legacy)</SelectItem>
                          <SelectItem value="USD">USD — US Dollar</SelectItem>
                          <SelectItem value="GBP">GBP — British Pound</SelectItem>
                          <SelectItem value="CHF">CHF — Swiss Franc</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <FieldLabel>{t("portal.vs_language")}</FieldLabel>
                      <Select value={profile.language} onValueChange={(value) => update("language", value as "en" | "sq")}>
                        <SelectTrigger className="h-10 w-full rounded-xl border-slate-200 text-[13px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="sq">Shqip</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </Block>

                <Block icon={WifiOff} title={t("portal.vs_offline_title")}>
                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoCard
                      icon={WifiOff}
                      title={t("portal.vs_offline_mode")}
                      description={t("portal.vs_offline_mode_desc")}
                      aside={
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          {t("portal.vs_always_on")}
                        </span>
                      }
                    />
                    <InfoCard
                      icon={CloudCog}
                      title={t("portal.vs_offline_autosync")}
                      description={t("portal.vs_offline_autosync_desc")}
                      aside={
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          {t("portal.vs_always_on")}
                        </span>
                      }
                    />
                  </div>
                  <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] text-slate-500">{t("portal.vs_offline_hint")}</p>
                </Block>

                <Block icon={KeyRound} title={t("portal.vs_support_title")}>
                  <div className="divide-y divide-slate-100">
                    <InfoRow label={t("portal.vd_key")}>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-[12.5px]">{venue.licenseKey}</span>
                        <button
                          type="button"
                          onClick={copyId}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11.5px] font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          {t("portal.vd_copy")}
                        </button>
                      </span>
                    </InfoRow>
                    <InfoRow label={t("portal.vd_plan")}>{venue.plan}</InfoRow>
                    <InfoRow label={t("portal.vd_devices_used")}>
                      {(devices ?? []).filter((d) => !d.disconnected_at).length || venue.registeredDeviceIds.length}
                      {" / "}
                      {venue.maxTerminals}
                    </InfoRow>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSection("data")}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <CloudCog className="size-4" />
                      {t("portal.vsync_view_log")}
                    </button>
                    <Link
                      to="/dashboard/devices"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="size-4" />
                      {t("portal.vs_open_devices")}
                    </Link>
                  </div>
                </Block>
              </>
            ) : null}

            {editable ? (
              <div className="flex items-center justify-end gap-2.5 pt-1">
                {dirty ? <span className="mr-auto text-[12px] text-slate-500">{t("portal.vs_unsaved")}</span> : null}
                <button
                  type="button"
                  onClick={discard}
                  disabled={!dirty || saving}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("portal.vs_discard")}
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={!dirty || saving}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-[#d31028] disabled:opacity-50"
                >
                  {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  {t("portal.vs_save")}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}