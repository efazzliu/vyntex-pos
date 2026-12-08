import { useEffect } from "react";
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { PHONE_APP_PATH } from "./lib/guest-menu-url.ts";
import { DefaultProviders } from "./components/providers/default.tsx";
import { Toaster } from "./components/ui/sonner.tsx";
import { RedirectIfAuthed } from "./components/redirect-if-authed.tsx";
import { RequireSupabaseAuth } from "./components/require-supabase-auth.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import LoginPage from "./pages/auth/login/page-modern.tsx";
import RegisterPage from "./pages/auth/register/page-modern.tsx";
import UpdatePasswordPage from "./pages/auth/update-password/page.tsx";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import PublicLayout from "./components/public-layout.tsx";
import VynTypes from "./pages/vyn-types/page.tsx";
import ProductDemo from "./pages/product-demo/page.tsx";
import Pricing from "./pages/pricing/page.tsx";
import Features from "./pages/features/page.tsx";
import Faq from "./pages/faq/page.tsx";
import About from "./pages/about/page.tsx";
import Contact from "./pages/contact/page.tsx";
import LegalTerms from "./pages/legal/terms/page.tsx";
import LegalPrivacy from "./pages/legal/privacy/page.tsx";
import DashboardLayout from "./pages/dashboard/_components/dashboard-layout.tsx";
import DashboardOverview from "./pages/dashboard/page-modern.tsx";
import DashboardVenueOverviewPage from "./pages/dashboard/overview/page.tsx";
import DashboardSettings from "./pages/dashboard/settings/page-modern.tsx";
import DashboardGetStartedPage from "./pages/dashboard/get-started/page.tsx";
import DashboardLicensesPage from "./pages/dashboard/licenses/page.tsx";
import DashboardDevicesPage from "./pages/dashboard/devices/page.tsx";
import DashboardDownloadsPage from "./pages/dashboard/downloads/page.tsx";
import DashboardBillingPage from "./pages/dashboard/billing/page.tsx";
import DashboardTeamAccessPage from "./pages/dashboard/team-access/page.tsx";
import DashboardBusinessSettingsPage from "./pages/dashboard/business-settings/page.tsx";
import DashboardSecurityPage from "./pages/dashboard/security/page.tsx";
import DashboardSupportPage from "./pages/dashboard/support/page.tsx";
import DashboardSystemStatusPage from "./pages/dashboard/system-status/page.tsx";
import AdminLayout from "./pages/admin/_components/admin-layout.tsx";
import AdminOverview from "./pages/admin/dashboard/page.tsx";
import AdminBusinesses from "./pages/admin/businesses/page.tsx";
import AdminClientDetails from "./pages/admin/businesses/client-details-page.tsx";
import AdminBranches from "./pages/admin/branches/page.tsx";
import AdminSubscriptions from "./pages/admin/subscriptions/page.tsx";
import AdminInvoices from "./pages/admin/invoices/page.tsx";
import AdminLicenses from "./pages/admin/legacy-licenses/page.tsx";
import AdminSiteUsers from "./pages/admin/site-users/page.tsx";
import AdminTeam from "./pages/admin/users-hub/page.tsx";
import AdminStaffRoles from "./pages/admin/staff-roles/page.tsx";
import AdminModules from "./pages/admin/modules/page.tsx";
import AdminBookings from "./pages/admin/bookings/page.tsx";
import AdminReports from "./pages/admin/reports/page.tsx";
import AdminSupport from "./pages/admin/support/page.tsx";
import AdminSystemMonitor from "./pages/admin/system-monitor/page.tsx";
import AdminMarketing from "./pages/admin/marketing/page.tsx";
import AdminContacts from "./pages/admin/support-center/page.tsx";
import AdminFinance from "./pages/admin/finance-legacy/page.tsx";
import AdminSettings from "./pages/admin/settings-hub/page.tsx";
import PosLauncher from "./pages/pos/page.tsx";
import CustomerDisplayScreen from "./pages/pos/_components/customer-display-screen.tsx";
import {
  attachUiTextSelectionGuard,
  setPosSoftwareClass,
} from "./lib/disable-ui-text-selection.ts";

/** Marketing SPA fallback: `/phone` is rewritten to phone.html on Vercel/Vite; this covers hosts that still serve index.html. */
function PhoneAppEntryRedirect() {
  useEffect(() => {
    const { search, hash } = window.location;
    window.location.replace(`${PHONE_APP_PATH}${search}${hash}`);
  }, []);
  return null;
}

function DesktopHomeRoute() {
  const isElectron =
    typeof window !== "undefined" &&
    Boolean((window as Window & { desktop?: { isElectron?: boolean } }).desktop?.isElectron);

  if (isElectron) {
    return <Navigate to="/pos" replace />;
  }

  return <Index />;
}

function isPosPath(pathname: string) {
  return pathname === "/pos" || pathname.startsWith("/pos/");
}

/** POS / Electron: block click-drag text selection on the whole shell. */
function AppPosSoftwareClass() {
  const { pathname } = useLocation();
  const isElectron =
    typeof window !== "undefined" &&
    Boolean((window as Window & { desktop?: { isElectron?: boolean } }).desktop?.isElectron);
  const enabled = isElectron || isPosPath(pathname);

  useEffect(() => {
    setPosSoftwareClass(enabled);
    if (!enabled) return;
    return attachUiTextSelectionGuard();
  }, [enabled]);

  useEffect(() => {
    return () => setPosSoftwareClass(false);
  }, []);

  return null;
}

/** Customer display must stay silent; all other POS / dashboard routes show toasts. */
function AppToaster() {
  const { pathname } = useLocation();
  if (pathname.includes("customer-display")) return null;
  return <Toaster richColors position="top-right" />;
}

export default function App() {
  const isElectron =
    typeof window !== "undefined" &&
    Boolean((window as Window & { desktop?: { isElectron?: boolean } }).desktop?.isElectron);
  const Router = isElectron ? HashRouter : BrowserRouter;
  const routerBasename =
    typeof import.meta.env.BASE_URL === "string" ? import.meta.env.BASE_URL : "/";

  return (
    <DefaultProviders>
      <Router basename={isElectron ? undefined : routerBasename}>
        <AppPosSoftwareClass />
        <AppToaster />
        <Routes>
          {isElectron ? (
            <>
              <Route path="/" element={<Navigate to="/pos" replace />} />
              <Route path="/pos/customer-display" element={<CustomerDisplayScreen />} />
              <Route path="/pos" element={<PosLauncher />} />
              <Route path="*" element={<Navigate to="/pos" replace />} />
            </>
          ) : (
            <>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/update-password" element={<UpdatePasswordPage />} />
          <Route element={<RedirectIfAuthed />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<DesktopHomeRoute />} />
            <Route path="/vyn-types" element={<VynTypes />} />
            <Route path="/product-demo" element={<ProductDemo />} />
            <Route path="/features" element={<Features />} />
            <Route path="/faq" element={<Faq />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/legal/terms" element={<LegalTerms />} />
            <Route path="/legal/privacy" element={<LegalPrivacy />} />
          </Route>
          <Route element={<RequireSupabaseAuth />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Navigate to="restaurant-pos" replace />} />
              <Route path="restaurant-pos" element={<DashboardOverview />} />
              <Route path="overview" element={<DashboardVenueOverviewPage />} />
              <Route path="get-started" element={<DashboardGetStartedPage />} />
              <Route path="settings" element={<DashboardSettings />} />
              <Route path="licenses" element={<DashboardLicensesPage />} />
              <Route path="devices" element={<DashboardDevicesPage />} />
              <Route path="downloads" element={<DashboardDownloadsPage />} />
              <Route path="billing" element={<DashboardBillingPage />} />
              <Route path="team-access" element={<DashboardTeamAccessPage />} />
              <Route path="business-settings" element={<DashboardBusinessSettingsPage />} />
              <Route path="business-settings/:restaurantId" element={<DashboardBusinessSettingsPage />} />
              <Route path="business-settings/:restaurantId/:section" element={<DashboardBusinessSettingsPage />} />
              <Route path="security" element={<DashboardSecurityPage />} />
              <Route path="support" element={<DashboardSupportPage />} />
              <Route path="system-status" element={<DashboardSystemStatusPage />} />
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="businesses" element={<AdminBusinesses />} />
              <Route path="businesses/:ownerEmail" element={<AdminClientDetails />} />
              <Route path="branches" element={<AdminBranches />} />
              <Route path="subscriptions" element={<AdminSubscriptions />} />
              <Route path="invoices" element={<AdminInvoices />} />
              <Route path="finance" element={<AdminFinance />} />
              <Route path="licenses" element={<AdminLicenses />} />
              <Route path="licenses/:ownerEmail" element={<AdminClientDetails />} />
              <Route path="licenses/:ownerEmail/*" element={<Navigate to="/admin/licenses" replace />} />
              <Route path="users" element={<AdminSiteUsers />} />
              <Route path="team" element={<AdminTeam />} />
              <Route path="staff-roles" element={<AdminStaffRoles />} />
              <Route path="modules" element={<AdminModules />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="support" element={<AdminSupport />} />
              <Route path="system-monitor" element={<AdminSystemMonitor />} />
              <Route path="marketing" element={<AdminMarketing />} />
              <Route path="contacts" element={<AdminContacts />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>
          <Route path="/pos/customer-display" element={<CustomerDisplayScreen />} />
          <Route path="/pos" element={<PosLauncher />} />
          <Route path="/phone" element={<PhoneAppEntryRedirect />} />
          <Route path="/phone/" element={<PhoneAppEntryRedirect />} />
          <Route path="*" element={<NotFound />} />
            </>
          )}
        </Routes>
      </Router>
    </DefaultProviders>
  );
}
