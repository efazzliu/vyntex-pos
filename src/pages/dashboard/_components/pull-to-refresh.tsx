import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils.ts";
import { VYNTEX_APP_LOGO_SRC } from "@/lib/site-constants.ts";
import { useIsMobile } from "@/hooks/use-mobile.ts";

const PULL_THRESHOLD = 72;
const PULL_MAX = 112;

type PullToRefreshProps = {
  children: ReactNode;
  className?: string;
  /** Accessible label while the logo indicator is visible. */
  label: string;
  onRefresh?: () => void | Promise<void>;
};

/**
 * Mobile pull-to-refresh that shows an animated Vyntex logo instead of the
 * browser spinner. Disables native overscroll refresh on the scroll container.
 */
export function PullToRefresh({
  children,
  className,
  label,
  onRefresh,
}: PullToRefreshProps) {
  const isMobile = useIsMobile();
  const scrollerRef = useRef<HTMLElement | null>(null);
  const startYRef = useRef(0);
  const pullingRef = useRef(false);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const setPullDistance = (value: number) => {
    pullRef.current = value;
    setPull(value);
  };

  const setRefreshingState = (value: boolean) => {
    refreshingRef.current = value;
    setRefreshing(value);
  };

  useEffect(() => {
    if (!isMobile) return;
    const el = scrollerRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current) return;
      if (el.scrollTop > 0) {
        pullingRef.current = false;
        return;
      }
      startYRef.current = e.touches[0]?.clientY ?? 0;
      pullingRef.current = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullingRef.current || refreshingRef.current) return;
      if (el.scrollTop > 0) {
        pullingRef.current = false;
        setPullDistance(0);
        return;
      }
      const y = e.touches[0]?.clientY ?? 0;
      const delta = y - startYRef.current;
      if (delta <= 0) {
        setPullDistance(0);
        return;
      }
      // Resist further pull past the max for a native feel.
      const resisted = Math.min(PULL_MAX, delta * 0.55);
      setPullDistance(resisted);
      if (resisted > 8) {
        e.preventDefault();
      }
    };

    const finish = async () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;
      const shouldRefresh =
        pullRef.current >= PULL_THRESHOLD && !refreshingRef.current;
      if (!shouldRefresh) {
        setPullDistance(0);
        return;
      }
      setPullDistance(PULL_THRESHOLD);
      setRefreshingState(true);
      try {
        if (onRefresh) {
          await onRefresh();
        } else {
          window.location.reload();
        }
      } finally {
        // Hard reload never reaches here; soft refresh resets the indicator.
        setRefreshingState(false);
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      void finish();
    };
    const onTouchCancel = () => {
      pullingRef.current = false;
      if (!refreshingRef.current) setPullDistance(0);
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchCancel);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [isMobile, onRefresh]);

  const progress = Math.min(1, pull / PULL_THRESHOLD);
  const armed = !refreshing && progress >= 1;
  const showIndicator = isMobile && (pull > 2 || refreshing);
  const pullRotate = progress * 220;
  const pullScale = 0.62 + progress * 0.38;

  return (
    <main
      ref={(node) => {
        scrollerRef.current = node;
      }}
      className={cn("relative overscroll-y-none", className)}
    >
      <div
        aria-hidden={!showIndicator}
        aria-live="polite"
        aria-busy={refreshing || undefined}
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center md:hidden",
          showIndicator ? "opacity-100" : "opacity-0",
        )}
        style={{
          height: refreshing ? PULL_THRESHOLD : Math.max(pull, 0),
          transition: pullingRef.current
            ? undefined
            : "height 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out",
        }}
      >
        <div
          className="relative mt-2.5 flex size-14 items-center justify-center"
          style={{
            opacity: refreshing ? 1 : Math.max(0.2, progress),
            transition: pullingRef.current
              ? undefined
              : "opacity 180ms ease-out",
          }}
        >
          {/* Soft brand glow that grows with the pull */}
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-[#1d5ff0]/15 blur-md"
            style={{
              opacity: refreshing ? 0.55 : progress * 0.7,
              transform: `scale(${0.7 + progress * 0.55})`,
              transition: pullingRef.current
                ? undefined
                : "opacity 180ms ease-out, transform 220ms ease-out",
            }}
          />

          {/* Expanding ring while refreshing */}
          {refreshing ? (
            <>
              <span
                aria-hidden
                className="ptr-logo-ring absolute inset-0 rounded-full border-2 border-[#1d5ff0]/45"
              />
              <span
                aria-hidden
                className="ptr-logo-ring absolute inset-0 rounded-full border border-[#22c55e]/35"
                style={{ animationDelay: "0.35s" }}
              />
            </>
          ) : null}

          <div
            className={cn(
              "relative flex size-12 items-center justify-center",
              refreshing && "ptr-logo-spin",
            )}
            style={
              refreshing
                ? undefined
                : {
                    transform: `scale(${pullScale}) rotate(${pullRotate}deg)`,
                    transition: pullingRef.current
                      ? undefined
                      : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }
            }
          >
            <div
              className={cn(
                "flex size-full items-center justify-center",
                armed && "ptr-logo-armed",
              )}
            >
              <img
                src={VYNTEX_APP_LOGO_SRC}
                alt=""
                className="size-11 select-none drop-shadow-md"
                draggable={false}
              />
            </div>
          </div>
          <span className="sr-only">{label}</span>
        </div>
      </div>

      <div
        style={{
          transform:
            isMobile && (pull > 0 || refreshing)
              ? `translateY(${refreshing ? PULL_THRESHOLD : pull}px)`
              : undefined,
          transition: pullingRef.current
            ? undefined
            : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {children}
      </div>
    </main>
  );
}
