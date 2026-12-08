import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Building2,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  Clock3,
  Coffee,
  Droplet,
  Globe,
  Hash,
  Home,
  Hotel,
  Loader2,
  MapPin,
  Palette,
  PencilLine,
  Phone,
  Settings2,
  Upload,
  UtensilsCrossed,
  Wine,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { cn } from "@/lib/utils.ts";
import {
  DEFAULT_PHONE_ACCESS_BRANDING,
  DEFAULT_PIN_LOGIN_BRANDING,
  normalizePhoneAccessBranding,
  normalizePinLoginBranding,
  type PhoneAccessBranding,
  type PinLoginBranding,
} from "@/lib/local-db.ts";
import {
  fetchDashboardBusinessProfile,
  saveDashboardBusinessProfile,
  type DashboardBusinessProfile,
} from "@/lib/supabase-pos/business-profile.ts";
import {
  patchGeneralPrefsKey,
  readGeneralPrefs,
  VENUE_COVER_PREF_KEY,
} from "@/lib/supabase-pos/general-prefs-store.ts";
import { uploadMenuItemPhoto } from "@/lib/supabase-pos/menu-photo-storage.ts";
import {
  fetchPhoneAccessBrandingFromCloud,
  fetchPinBrandingFromCloud,
  savePhoneAccessBrandingToCloud,
  savePinBrandingToCloud,
} from "@/lib/supabase-pos/settings-ops.ts";
import { setDashboardRestaurantId, useDashboardRestaurant } from "@/hooks/use-dashboard-restaurant.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";
import { portalShell as shell } from "@/pages/dashboard/_components/portal-chrome.tsx";

type EditSection = "general" | "address" | "contact" | "locale" | "operations" | "color" | "branding";

const TIMEZONES = [
  { value: "Europe/Pristina", label: "(GMT+01:00) Prishtina" },
  { value: "Europe/Tirane", label: "(GMT+01:00) Tirana" },
  { value: "Europe/Skopje", label: "(GMT+01:00) Skopje" },
  { value: "Europe/Belgrade", label: "(GMT+01:00) Belgrade" },
  { value: "Europe/Rome", label: "(GMT+01:00) Rome" },
  { value: "Europe/Berlin", label: "(GMT+01:00) Berlin" },
  { value: "Europe/London", label: "(GMT+00:00) London" },
];

const CITIES = ["Prishtina", "Prizren", "Peja", "Gjakova", "Ferizaj", "Mitrovica", "Gjilan", "Tirana", "Durrës", "Shkodër"];
const COUNTRIES = [
  { value: "Kosovo", flag: "🇽🇰" },
  { value: "Albania", flag: "🇦🇱" },
  { value: "North Macedonia", flag: "🇲🇰" },
  { value: "Montenegro", flag: "🇲🇪" },
  { value: "Serbia", flag: "🇷🇸" },
  { value: "Germany", flag: "🇩🇪" },
  { value: "Switzerland", flag: "🇨🇭" },
];

const BUSINESS_TYPES = [
  { id: "restaurant", icon: UtensilsCrossed, labelKey: "portal.vel_type_restaurant" },
  { id: "cafe", icon: Coffee, labelKey: "portal.vel_type_cafe" },
  { id: "bar", icon: Wine, labelKey: "portal.vel_type_bar" },
  { id: "hotel", icon: Hotel, labelKey: "portal.vel_type_hotel" },
] as const;

const LOGO_MAX_BYTES = 2 * 1024 * 1024;

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <Label className="mb-1 block text-[11.5px] font-semibold tracking-[-0.01em] text-slate-800">
        {label}
        {required ? <span className="ml-0.5 text-[#ef2436]">*</span> : null}
      </Label>
      {children}
    </label>
  );
}

function SectionCard({
  id,
  title,
  description,
  icon: Icon,
  className,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-4 rounded-[1.1rem] border border-slate-200/70 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-4",
        className,
      )}
    >
      <div className="mb-3 flex items-start gap-2.5">
        {Icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[0.7rem] border border-rose-200/80 bg-white text-[#ef2436]">
            <Icon className="size-3.5" strokeWidth={1.8} />
          </span>
        ) : null}
        <div className="min-w-0 pt-0.5">
          <h3 className="text-[14px] font-semibold leading-tight tracking-[-0.02em] text-slate-900">{title}</h3>
          {description ? <p className="mt-0.5 text-[11.5px] leading-snug text-slate-400">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

const inputClass =
  "h-9 rounded-[0.75rem] border-slate-200/90 bg-white px-3 text-[13px] text-slate-900 shadow-none placeholder:text-slate-400 focus-visible:border-[#ef2436]/35 focus-visible:ring-[#ef2436]/10";
const readonlyClass = "bg-[#f7f8fb] text-slate-600";
const selectTriggerClass = cn(inputClass, "w-full justify-between font-normal");

export function VenueEditLocationPage({ requestedId }: { requestedId: string }) {
  const navigate = useNavigate();
  const { restaurant, refresh } = useDashboardRestaurant();
  const { t } = useDashboardLocale();
  const [section, setSection] = useState<EditSection>("general");
  const [profile, setProfile] = useState<DashboardBusinessProfile | null>(null);
  const [initial, setInitial] = useState<DashboardBusinessProfile | null>(null);
  const [pinBranding, setPinBranding] = useState<PinLoginBranding>(DEFAULT_PIN_LOGIN_BRANDING);
  const [initialPin, setInitialPin] = useState<PinLoginBranding>(DEFAULT_PIN_LOGIN_BRANDING);
  const [phoneBranding, setPhoneBranding] = useState<PhoneAccessBranding>(DEFAULT_PHONE_ACCESS_BRANDING);
  const [initialPhone, setInitialPhone] = useState<PhoneAccessBranding>(DEFAULT_PHONE_ACCESS_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const photoMenuRef = useRef<HTMLDivElement>(null);

  const backTo = `/dashboard/business-settings/${requestedId}`;

  useEffect(() => {
    setDashboardRestaurantId(requestedId);
    void refresh();
  }, [requestedId, refresh]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setProfile(null);
    setInitial(null);

    void fetchDashboardBusinessProfile(requestedId)
      .then((row) => {
        if (cancelled) return;
        setProfile(structuredClone(row));
        setInitial(structuredClone(row));
      })
      .catch((reason) => {
        if (!cancelled) {
          toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
          navigate(backTo);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requestedId, navigate, t, backTo]);

  useEffect(() => {
    const key = restaurant && restaurant.id === requestedId ? restaurant.licenseKey : null;
    if (!key) return;
    let cancelled = false;
    void Promise.all([
      fetchPinBrandingFromCloud(key).catch(() => null),
      fetchPhoneAccessBrandingFromCloud(key).catch(() => null),
      readGeneralPrefs(requestedId).catch(() => ({})),
    ]).then(([pin, phone, prefs]) => {
      if (cancelled) return;
      const nextPin = normalizePinLoginBranding(pin ?? DEFAULT_PIN_LOGIN_BRANDING);
      const nextPhone = normalizePhoneAccessBranding(phone ?? DEFAULT_PHONE_ACCESS_BRANDING);
      setPinBranding(nextPin);
      setInitialPin(nextPin);
      setPhoneBranding(nextPhone);
      setInitialPhone(nextPhone);
      const cover = prefs[VENUE_COVER_PREF_KEY];
      setCoverUrl(typeof cover === "string" && cover.trim() ? cover.trim() : null);
    });
    return () => {
      cancelled = true;
    };
  }, [requestedId, restaurant]);

  useEffect(() => {
    if (!photoMenuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!photoMenuRef.current?.contains(event.target as Node)) setPhotoMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [photoMenuOpen]);

  const venue = restaurant && restaurant.id === requestedId ? restaurant : null;
  const licenseActive = venue?.licenseStatus === "active";
  const profileDirty = Boolean(profile && initial && JSON.stringify(profile) !== JSON.stringify(initial));
  const brandingDirty =
    JSON.stringify(pinBranding) !== JSON.stringify(initialPin) ||
    phoneBranding.accentColor !== initialPhone.accentColor ||
    phoneBranding.logoDataUrl !== initialPhone.logoDataUrl;
  const dirty = profileDirty || brandingDirty;

  const timezoneOptions = (() => {
    if (!profile?.timezone) return TIMEZONES;
    if (TIMEZONES.some((tz) => tz.value === profile.timezone)) return TIMEZONES;
    return [{ value: profile.timezone, label: profile.timezone }, ...TIMEZONES];
  })();

  const update = <K extends keyof DashboardBusinessProfile>(key: K, value: DashboardBusinessProfile[K]) => {
    setProfile((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const goBack = () => navigate(backTo);

  const scrollToSection = (id: EditSection) => {
    setSection(id);
  };

  const onLogoFile = (file: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast.error(t("portal.vel_logo_type"));
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error(t("portal.vel_logo_size"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) return;
      setPinBranding((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      setPhoneBranding((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  const onCoverFile = async (file: File | null) => {
    if (!file || !venue) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast.error(t("portal.vel_logo_type"));
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error(t("portal.vel_logo_size"));
      return;
    }
    setCoverBusy(true);
    setPhotoMenuOpen(false);
    try {
      const url = await uploadMenuItemPhoto({
        licenseKey: venue.licenseKey,
        file,
        itemId: "venue-cover",
      });
      await patchGeneralPrefsKey(venue.licenseKey, VENUE_COVER_PREF_KEY, () => url);
      setCoverUrl(url);
      toast.success(t("portal.vel_photo_saved"));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vel_photo_failed"));
    } finally {
      setCoverBusy(false);
    }
  };

  const removeCover = async () => {
    if (!venue) return;
    setCoverBusy(true);
    setPhotoMenuOpen(false);
    try {
      await patchGeneralPrefsKey(venue.licenseKey, VENUE_COVER_PREF_KEY, () => null);
      setCoverUrl(null);
      toast.success(t("portal.vel_photo_removed"));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vel_photo_failed"));
    } finally {
      setCoverBusy(false);
    }
  };

  const save = async () => {
    if (!profile || !venue) return;
    setSaving(true);
    try {
      if (profileDirty) await saveDashboardBusinessProfile(profile);
      if (brandingDirty) {
        await Promise.all([
          savePinBrandingToCloud(venue.licenseKey, pinBranding),
          savePhoneAccessBrandingToCloud(venue.licenseKey, {
            ...phoneBranding,
            logoDataUrl: pinBranding.logoDataUrl,
          }),
        ]);
        setInitialPin(structuredClone(pinBranding));
        setInitialPhone(
          structuredClone({
            ...phoneBranding,
            logoDataUrl: pinBranding.logoDataUrl,
          }),
        );
      }
      if (profileDirty) setInitial(structuredClone(profile));
      await refresh();
      toast.success(t("portal.vs_saved"));
      navigate(backTo);
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setSaving(false);
    }
  };

  const nav: Array<{ id: EditSection; icon: LucideIcon; label: string }> = [
    { id: "general", icon: Building2, label: t("portal.vel_nav_general") },
    { id: "address", icon: MapPin, label: t("portal.vel_nav_address") },
    { id: "contact", icon: Phone, label: t("portal.vel_nav_contact") },
    { id: "locale", icon: Globe, label: t("portal.vel_nav_locale") },
    { id: "operations", icon: Settings2, label: t("portal.vel_nav_operations") },
    { id: "color", icon: Droplet, label: t("portal.vel_nav_color") },
    { id: "branding", icon: Palette, label: t("portal.vel_nav_branding") },
  ];

  if (!venue || (loading && !profile)) {
    return (
      <div className={cn(shell, "space-y-4")}>
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-[70vh] w-full rounded-3xl" />
      </div>
    );
  }

  const typeValue = BUSINESS_TYPES.some((item) => item.id === profile?.type) ? profile!.type : "restaurant";
  const currentType = BUSINESS_TYPES.find((item) => item.id === typeValue) ?? BUSINESS_TYPES[0];
  const cityValue = profile?.city?.trim() || "";
  const countryValue = profile?.country?.trim() || "";
  const cityKnown = CITIES.includes(cityValue);
  const countryKnown = COUNTRIES.some((c) => c.value === countryValue);
  const logoPreview = pinBranding.logoDataUrl;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#f3f5f9] text-slate-900">
      <div className="flex min-h-0 flex-1 flex-col px-4 py-3 sm:px-5 lg:px-6">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top_right,rgba(239,36,54,0.12),transparent_55%)]"
          />

          <header className="relative z-10 flex shrink-0 items-center justify-between gap-4 border-b border-slate-100/80 px-5 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#ef2436] ring-1 ring-rose-100">
                <PencilLine className="size-[18px]" strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <h1 className="text-[1.2rem] font-semibold tracking-[-0.03em] text-slate-900">
                  {t("portal.vd_edit")}
                </h1>
                <p className="mt-0.5 text-[13px] text-slate-500">{t("portal.vel_subtitle")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={goBack}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-700"
              aria-label={t("portal.vp_cancel")}
            >
              <X className="size-5" strokeWidth={1.8} />
            </button>
          </header>

          <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[22rem_minmax(0,1fr)]">
            <aside className="hidden min-h-0 flex-col overflow-hidden border-slate-100 bg-[#fafbfc] p-4 lg:flex lg:border-r">
              <div className="mb-4 flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200/70 bg-white p-2.5 shadow-sm shadow-slate-100/80">
                <div className="relative flex min-h-[11rem] flex-1 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-rose-100 via-rose-50 to-slate-100">
                  {coverUrl ? (
                    <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Building2 className="size-14 text-[#ef2436]/55" strokeWidth={1.4} />
                  )}
                  <div ref={photoMenuRef} className="absolute bottom-2 right-2">
                    <button
                      type="button"
                      disabled={coverBusy}
                      onClick={() => {
                        if (coverUrl) setPhotoMenuOpen((open) => !open);
                        else coverInputRef.current?.click();
                      }}
                      className="flex size-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm ring-1 ring-slate-200/80 transition hover:text-[#ef2436] disabled:opacity-60"
                      aria-label={t("portal.vel_change_photo")}
                    >
                      {coverBusy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Camera className="size-3.5" strokeWidth={1.8} />
                      )}
                    </button>
                    {photoMenuOpen ? (
                      <div className="absolute bottom-10 right-0 z-20 min-w-[10.5rem] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg shadow-slate-200/70">
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoMenuOpen(false);
                            coverInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Camera className="size-3.5 text-[#ef2436]" strokeWidth={1.8} />
                          {t("portal.vel_change_photo")}
                        </button>
                        {coverUrl ? (
                          <button
                            type="button"
                            onClick={() => void removeCover()}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <X className="size-3.5 text-slate-400" strokeWidth={1.8} />
                            {t("portal.vel_remove_photo")}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="shrink-0 px-2 pb-2 pt-3.5">
                  <p className="truncate text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                    {profile?.name || venue.name}
                  </p>
                  <span
                    className={cn(
                      "mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      licenseActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", licenseActive ? "bg-emerald-500" : "bg-slate-400")} />
                    {licenseActive ? t("portal.active") : t("portal.subscription_inactive")}
                  </span>
                  <p className="mt-2 truncate font-mono text-[11px] text-slate-400">
                    {t("portal.vd_id")}: {venue.licenseKey.slice(0, 12)}…
                  </p>
                </div>
              </div>

              <nav className="shrink-0 space-y-1">
                {nav.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[14px] font-semibold transition-colors",
                        active
                          ? "bg-rose-50 text-[#ef2436]"
                          : "text-slate-500 hover:bg-white hover:text-slate-900",
                      )}
                    >
                      <item.icon className="size-[18px] shrink-0" strokeWidth={1.8} />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </aside>

            <div
              ref={contentRef}
              className="modern-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-[#f7f8fb]/70 px-3 py-3 sm:px-4"
            >
              {!profile ? (
                <div className="flex h-40 items-center justify-center text-slate-400">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : (
                <>
                  {section === "general" ? (
                  <SectionCard
                    id="vel-general"
                    icon={Home}
                    title={t("portal.vel_nav_general")}
                    description={t("portal.vel_general_desc")}
                  >
                    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                      <Field label={t("portal.vs_location_name")} required>
                        <Input
                          value={profile.name}
                          onChange={(e) => update("name", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label={t("portal.vel_location_code")} required>
                        <Input
                          value={venue.licenseKey}
                          readOnly
                          className={cn(inputClass, readonlyClass, "font-mono text-[12.5px]")}
                        />
                      </Field>
                      <Field label={t("portal.dv_col_status")}>
                        <div
                          className={cn(inputClass, "flex items-center justify-between gap-2 border border-slate-200/90")}
                          aria-readonly="true"
                        >
                          <span className="inline-flex items-center gap-2 text-[13.5px] text-slate-900">
                            <span
                              className={cn("size-2 rounded-full", licenseActive ? "bg-emerald-500" : "bg-slate-400")}
                            />
                            {licenseActive ? t("portal.active") : t("portal.subscription_inactive")}
                          </span>
                          <ChevronDown className="size-4 text-slate-300" strokeWidth={1.8} />
                        </div>
                      </Field>
                      <Field label={t("portal.vel_business_type")}>
                        <Select value={typeValue} onValueChange={(v) => update("type", v)}>
                          <SelectTrigger className={selectTriggerClass}>
                            <SelectValue>
                              <span className="inline-flex items-center gap-2">
                                <currentType.icon className="size-4 text-slate-500" strokeWidth={1.8} />
                                {t(currentType.labelKey)}
                              </span>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {BUSINESS_TYPES.map((item) => (
                              <SelectItem key={item.id} value={item.id}>
                                <span className="inline-flex items-center gap-2">
                                  <item.icon className="size-4 text-slate-500" strokeWidth={1.8} />
                                  {t(item.labelKey)}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field label={t("portal.vel_legal_entity")}>
                        <Input
                          value={profile.legalName}
                          onChange={(e) => update("legalName", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label={t("portal.vel_tax_nui")}>
                        <Input
                          value={profile.taxNumber}
                          onChange={(e) => update("taxNumber", e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                  </SectionCard>
                  ) : null}

                  {section === "address" ? (
                    <SectionCard
                      id="vel-address"
                      icon={MapPin}
                      title={t("portal.vel_nav_address")}
                      description={t("portal.vel_address_desc")}
                    >
                      <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <Field label={t("portal.vel_street")} required>
                            <Input
                              value={profile.address}
                              onChange={(e) => update("address", e.target.value)}
                              className={inputClass}
                            />
                          </Field>
                        </div>
                        <Field label={t("portal.vs_city")} required>
                          <Select
                            value={cityKnown ? cityValue : cityValue ? "__custom__" : undefined}
                            onValueChange={(v) => {
                              if (v === "__custom__") return;
                              update("city", v);
                            }}
                          >
                            <SelectTrigger className={selectTriggerClass}>
                              <SelectValue placeholder={t("portal.vs_city")} />
                            </SelectTrigger>
                            <SelectContent>
                              {!cityKnown && cityValue ? (
                                <SelectItem value="__custom__">{cityValue}</SelectItem>
                              ) : null}
                              {CITIES.map((city) => (
                                <SelectItem key={city} value={city}>
                                  {city}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!cityKnown ? (
                            <Input
                              value={cityValue}
                              onChange={(e) => update("city", e.target.value)}
                              className={cn(inputClass, "mt-2")}
                              placeholder={t("portal.vs_city")}
                            />
                          ) : null}
                        </Field>
                        <Field label={t("portal.vs_country")} required>
                          <Select
                            value={countryKnown ? countryValue : countryValue ? "__custom__" : undefined}
                            onValueChange={(v) => {
                              if (v === "__custom__") return;
                              update("country", v);
                            }}
                          >
                            <SelectTrigger className={selectTriggerClass}>
                              <SelectValue placeholder={t("portal.vs_country")} />
                            </SelectTrigger>
                            <SelectContent>
                              {!countryKnown && countryValue ? (
                                <SelectItem value="__custom__">{countryValue}</SelectItem>
                              ) : null}
                              {COUNTRIES.map((c) => (
                                <SelectItem key={c.value} value={c.value}>
                                  <span className="inline-flex items-center gap-2">
                                    <span aria-hidden>{c.flag}</span>
                                    {c.value}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!countryKnown ? (
                            <Input
                              value={countryValue}
                              onChange={(e) => update("country", e.target.value)}
                              className={cn(inputClass, "mt-2")}
                              placeholder={t("portal.vs_country")}
                            />
                          ) : null}
                        </Field>
                      </div>
                    </SectionCard>
                  ) : null}

                  {section === "contact" ? (
                    <SectionCard
                      id="vel-contact"
                      icon={Phone}
                      title={t("portal.vel_nav_contact")}
                      description={t("portal.vel_contact_desc")}
                    >
                      <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">
                        <Field label={t("portal.vd_phone")}>
                          <Input
                            value={profile.phone}
                            onChange={(e) => update("phone", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label={t("portal.vd_email")}>
                          <Input
                            value={profile.email}
                            onChange={(e) => update("email", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <div className="sm:col-span-2">
                          <Field label={t("portal.vs_website")}>
                            <Input
                              value={profile.website}
                              onChange={(e) => update("website", e.target.value)}
                              placeholder="https://"
                              className={inputClass}
                            />
                          </Field>
                        </div>
                      </div>
                    </SectionCard>
                  ) : null}

                  {section === "locale" ? (
                    <SectionCard
                      id="vel-locale"
                      icon={Globe}
                      title={t("portal.vel_nav_locale")}
                      description={t("portal.vel_locale_desc")}
                    >
                      <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">
                        <Field label={t("portal.vel_default_language")}>
                          <Select
                            value={profile.language}
                            onValueChange={(v) => update("language", v as "en" | "sq")}
                          >
                            <SelectTrigger className={selectTriggerClass}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="en">
                                <span className="inline-flex items-center gap-2">🇬🇧 English</span>
                              </SelectItem>
                              <SelectItem value="sq">
                                <span className="inline-flex items-center gap-2">🇦🇱 Shqip</span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </Field>
                        <Field label={t("portal.vel_default_currency")}>
                          <Select value={profile.currency} onValueChange={(v) => update("currency", v)}>
                            <SelectTrigger className={selectTriggerClass}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="EUR">€ Euro (EUR)</SelectItem>
                              <SelectItem value="ALL">L Albanian Lek (ALL)</SelectItem>
                              <SelectItem value="USD">$ US Dollar (USD)</SelectItem>
                              <SelectItem value="GBP">£ British Pound (GBP)</SelectItem>
                              <SelectItem value="CHF">CHF Swiss Franc</SelectItem>
                            </SelectContent>
                          </Select>
                        </Field>
                        <div className="sm:col-span-2">
                          <Field label={t("portal.vd_timezone")}>
                            <Select value={profile.timezone} onValueChange={(v) => update("timezone", v)}>
                              <SelectTrigger className={selectTriggerClass}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {timezoneOptions.map((tz) => (
                                  <SelectItem key={tz.value} value={tz.value}>
                                    {tz.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                        </div>
                      </div>
                    </SectionCard>
                  ) : null}

                  {section === "operations" ? (
                    <SectionCard
                      id="vel-operations"
                      icon={Settings2}
                      title={t("portal.vel_nav_operations")}
                      description={t("portal.vel_operations_desc")}
                    >
                      <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">
                        <Field label={t("portal.vel_opening_hours")}>
                          <div
                            className={cn(
                              inputClass,
                              readonlyClass,
                              "flex items-center justify-between gap-2 border border-slate-200/90",
                            )}
                          >
                            <span className="inline-flex items-center gap-2 text-slate-600">
                              <Clock3 className="size-4 text-slate-400" strokeWidth={1.8} />
                              —
                            </span>
                            <PencilLine className="size-3.5 text-slate-300" strokeWidth={1.8} />
                          </div>
                        </Field>
                        <Field label={t("portal.vel_working_days")}>
                          <div
                            className={cn(
                              inputClass,
                              readonlyClass,
                              "flex items-center justify-between gap-2 border border-slate-200/90",
                            )}
                          >
                            <span className="inline-flex items-center gap-2 text-slate-600">
                              <CalendarDays className="size-4 text-slate-400" strokeWidth={1.8} />
                              —
                            </span>
                            <PencilLine className="size-3.5 text-slate-300" strokeWidth={1.8} />
                          </div>
                        </Field>
                        <Field label={t("portal.vel_table_prefix")}>
                          <div
                            className={cn(
                              inputClass,
                              readonlyClass,
                              "flex items-center gap-2 border border-slate-200/90",
                            )}
                          >
                            <Hash className="size-4 text-slate-400" strokeWidth={1.8} />
                            —
                          </div>
                        </Field>
                        <Field label={t("portal.vel_start_order")}>
                          <div
                            className={cn(
                              inputClass,
                              readonlyClass,
                              "flex items-center gap-2 border border-slate-200/90",
                            )}
                          >
                            <Hash className="size-4 text-slate-400" strokeWidth={1.8} />
                            —
                          </div>
                        </Field>
                      </div>
                      <p className="mt-2 text-[11px] leading-snug text-slate-400">
                        {t("portal.vel_operations_hint")}
                      </p>
                    </SectionCard>
                  ) : null}

                  {section === "color" ? (
                  <SectionCard
                    id="vel-color"
                    icon={Droplet}
                    title={t("portal.vel_nav_color")}
                    description={t("portal.vel_color_desc")}
                  >
                    <Field label={t("portal.vel_location_color")}>
                      <div className="flex max-w-sm items-center gap-2.5">
                        <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-[0.85rem] border border-slate-200 shadow-sm">
                          <span
                            className="absolute inset-0"
                            style={{ backgroundColor: phoneBranding.accentColor || "#DC2626" }}
                          />
                          <input
                            type="color"
                            value={phoneBranding.accentColor || "#DC2626"}
                            onChange={(e) =>
                              setPhoneBranding((prev) => ({ ...prev, accentColor: e.target.value.toUpperCase() }))
                            }
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </label>
                        <Input
                          value={phoneBranding.accentColor || "#DC2626"}
                          onChange={(e) =>
                            setPhoneBranding((prev) => ({
                              ...prev,
                              accentColor: e.target.value.toUpperCase(),
                            }))
                          }
                          className={cn(inputClass, "font-mono uppercase")}
                        />
                      </div>
                    </Field>
                  </SectionCard>
                  ) : null}

                  {section === "branding" ? (
                  <SectionCard
                    id="vel-branding"
                    icon={Palette}
                    title={t("portal.vel_nav_branding")}
                    description={t("portal.vel_branding_desc")}
                  >
                    <div>
                      <Field label={t("portal.vel_logo_optional")}>
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className={cn(
                            "flex w-full flex-col items-center justify-center rounded-[1rem] border border-dashed border-rose-200/90 bg-rose-50/30 text-center transition hover:border-[#ef2436]/40 hover:bg-rose-50/50",
                            logoPreview ? "h-80 max-w-[20rem] gap-3 p-5" : "h-28 gap-1.5 px-3",
                          )}
                        >
                          {logoPreview ? (
                            <img src={logoPreview} alt="" className="max-h-[16.5rem] w-full object-contain" />
                          ) : (
                            <Upload className="size-5 text-[#ef2436]" strokeWidth={1.7} />
                          )}
                          <span className="text-[12.5px] font-semibold text-slate-700">
                            {t("portal.vel_upload_logo")}
                          </span>
                          <span className="text-[11.5px] text-slate-400">{t("portal.vel_logo_hint")}</span>
                        </button>
                      </Field>
                    </div>
                  </SectionCard>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <footer className="relative z-10 flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-2.5 sm:px-6">
            {dirty ? (
              <span className="mr-auto inline-flex items-center gap-1.5 text-[12px] text-slate-500">
                <Clock3 className="size-3.5" />
                {t("portal.vs_unsaved")}
              </span>
            ) : null}
            <button
              type="button"
              onClick={goBack}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("portal.vp_cancel")}
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={!dirty || saving || !profile}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white shadow-sm shadow-rose-200/70 hover:bg-[#d31028] disabled:opacity-50"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={2.4} />}
              {t("portal.vu_save_changes")}
            </button>
          </footer>

          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            onChange={(e) => {
              onLogoFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <input
            ref={coverInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            onChange={(e) => {
              void onCoverFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </div>
  );
}
