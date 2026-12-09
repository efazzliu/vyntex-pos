import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SiteLanguageToggle } from "@/components/site-language-toggle.tsx";
import { cn } from "@/lib/utils.ts";
import { ArrowRight, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { supabase } from "@/lib/supabase.ts";
import { SiteAppearanceMenu } from "@/components/site-appearance-menu.tsx";
import { useMarketingLogoSrc } from "@/lib/marketing-theme.ts";

const navItems = [
  { key: "home", href: "/" },
  { key: "features", href: "/features" },
  { key: "faq", href: "/faq" },
  { key: "vynTypes", href: "/vyn-types" },
  { key: "pricing", href: "/pricing" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
] as const;

function iconButtonClass(transparent: boolean) {
  return cn(
    "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors",
    transparent
      ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
      : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
  );
}

function ThemeToggle({ transparent }: { transparent: boolean }) {
  return <SiteAppearanceMenu triggerClassName={iconButtonClass(transparent)} />;
}

function LanguageToggle() {
  return (
    <SiteLanguageToggle
      variant="label"
      triggerClassName="border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 dark:border-white/15 dark:bg-white/5 dark:text-foreground dark:hover:bg-white/10"
    />
  );
}

const navPill =
  "inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors";

export default function Navbar() {
  const logoSrc = useMarketingLogoSrc();
  const { t } = useTranslation("site");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setIsAuthed(Boolean(session?.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setIsAuthed(Boolean(session?.user));
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleNavClick = (href: string) => {
    navigate(href);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMobileOpen(false);
  };

  const isTransparent = false;
  const profilePath = "/dashboard/restaurant-pos";

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-all duration-300",
        isTransparent
          ? "border-b border-white/15 bg-[#030814]/90 shadow-lg shadow-black/10 backdrop-blur-xl"
          : "border-b border-border bg-background/90 shadow-sm backdrop-blur-xl",
      )}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
      <div className="w-full px-6 sm:px-10 lg:px-16 xl:px-24">
        <div className="flex h-[72px] items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={logoSrc} alt="Vyntex POS" className="h-9 w-9 object-contain" />
            <span className="text-xl font-bold bg-gradient-to-r from-brand to-brand-accent bg-clip-text text-transparent">
              Vyntex POS
            </span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {navItems.map((link) => (
              <button
                key={link.href}
                onClick={() => handleNavClick(link.href)}
                className={cn(
                  "cursor-pointer rounded-lg px-4 py-2.5 text-base font-semibold transition-colors",
                  isTransparent
                    ? "text-white hover:bg-white/15"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent",
                  location.pathname === link.href &&
                    !isTransparent &&
                    "text-foreground bg-accent",
                )}
              >
                {t(`nav.${link.key}`)}
              </button>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle transparent={isTransparent} />
            <LanguageToggle />
            {isAuthed ? (
              <button type="button" onClick={() => navigate(profilePath)} className={cn(navPill, "bg-[#e11d48] text-white hover:bg-[#be123c]")}>
                Profile
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className={cn(
                    navPill,
                    "border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50 dark:border-white/15 dark:bg-white/5 dark:text-foreground dark:hover:bg-white/10",
                  )}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/register")}
                  className={cn(navPill, "gap-1 bg-[#e11d48] text-white hover:bg-[#be123c]")}
                >
                  Get Started
                  <ArrowRight className="size-4" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <ThemeToggle transparent={isTransparent} />
            <LanguageToggle />
            <button
              className={cn(
                "p-2 rounded-md cursor-pointer",
                isTransparent ? "text-white hover:bg-white/10" : "hover:bg-accent",
              )}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-background/95 backdrop-blur-xl border-b border-border overflow-hidden"
          >
            <div className="px-4 py-4 space-y-1">
              {navItems.map((link) => (
                <button
                  key={link.href}
                  onClick={() => handleNavClick(link.href)}
                  className={cn(
                    "block w-full text-left px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer transition-colors",
                    location.pathname === link.href
                      ? "text-foreground bg-accent"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent",
                  )}
                >
                  {t(`nav.${link.key}`)}
                </button>
              ))}
              <div className="mt-2 space-y-2 border-t border-border pt-3">
                {isAuthed ? (
                  <button
                    type="button"
                    onClick={() => {
                      navigate(profilePath);
                      setMobileOpen(false);
                    }}
                    className={cn(navPill, "w-full bg-[#e11d48] text-white hover:bg-[#be123c]")}
                  >
                    Profile
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigate("/login");
                        setMobileOpen(false);
                      }}
                      className={cn(navPill, "w-full border border-neutral-200 bg-white text-neutral-900")}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate("/register");
                        setMobileOpen(false);
                      }}
                      className={cn(navPill, "w-full gap-1 bg-[#e11d48] text-white hover:bg-[#be123c]")}
                    >
                      Get Started
                      <ArrowRight className="size-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </motion.div>
    </header>
  );
}
