import { useEffect, useState } from "react";
import {
  Bookmark,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Home,
  Menu,
  Search,
  Sparkles,
  Wifi,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { getBannerActionInfoText } from "../constants";
import type { PromoBanner, PromoBannerConfig } from "../types";

interface RyvaPhonePreviewProps {
  banners: PromoBanner[];
  config?: PromoBannerConfig;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  autoPlay?: boolean;
  showDisabledOverlay?: boolean;
  size?: "compact" | "large";
  className?: string;
}

export function RyvaPhonePreview({
  banners,
  config,
  activeIndex: controlledIndex,
  onActiveIndexChange,
  autoPlay = true,
  showDisabledOverlay = false,
  size = "compact",
  className,
}: RyvaPhonePreviewProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const isControlled = controlledIndex !== undefined;
  const rawIndex = isControlled ? controlledIndex : internalIndex;
  const safeIndex = banners.length > 0 ? rawIndex % banners.length : 0;

  const setIndex = (next: number) => {
    if (banners.length === 0) return;
    const normalized = ((next % banners.length) + banners.length) % banners.length;
    if (!isControlled) {
      setInternalIndex(normalized);
    }
    onActiveIndexChange?.(normalized);
  };

  useEffect(() => {
    if (!isControlled && banners.length > 0 && internalIndex >= banners.length) {
      setInternalIndex(0);
    }
  }, [banners.length, internalIndex, isControlled]);

  useEffect(() => {
    if (!autoPlay || isHovered || banners.length <= 1) return;
    const timer = window.setInterval(() => {
      const next = (safeIndex + 1) % banners.length;
      if (!isControlled) {
        setInternalIndex(next);
      }
      onActiveIndexChange?.(next);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [autoPlay, isHovered, banners.length, safeIndex, isControlled, onActiveIndexChange]);

  const handleBannerTap = (banner: PromoBanner) => {
    toast(
      getBannerActionInfoText(
        {
          actionType: banner.actionType,
          actionLabel: banner.actionLabel,
          actionTargetMode: banner.actionTargetMode,
          navigationRoute: banner.navigationRoute,
          promoCode: banner.promoCode,
          externalUrl: banner.externalUrl,
        },
        config,
      ),
      { icon: "📱" },
    );
  };

  const isLarge = size === "large";

  return (
    <div
      className={cn(
        "mx-auto select-none",
        isLarge ? "w-[290px] sm:w-[310px]" : "w-[252px] sm:w-[268px]",
        className,
      )}
    >
      {/* Phone Outer Frame */}
      <div className="relative overflow-hidden rounded-[2.35rem] border-[7px] border-slate-900 bg-white text-slate-900 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
        {/* Top Notch / Dynamic Island */}
        <div className="flex items-center justify-between px-5 pt-2.5 pb-1 text-[11px] font-semibold text-slate-800">
          <span>9:41</span>
          <div className="h-3.5 w-16 rounded-full bg-slate-900" />
          <div className="flex items-center gap-1 text-slate-700">
            <Wifi className="h-3 w-3" />
            <div className="flex h-2.5 w-4 items-center rounded-[3px] border border-slate-700 p-[1px]">
              <div className="h-full w-3/4 rounded-[1px] bg-slate-800" />
            </div>
          </div>
        </div>

        {/* App Body */}
        <div className={cn("flex flex-col bg-white", isLarge ? "px-4 pt-2 pb-2" : "px-3.5 pt-1.5 pb-1.5")}>
          {/* Ryva App Header */}
          <div className="flex items-center justify-between py-1.5">
            <span className="text-xl font-extrabold tracking-tight text-[#0b9f53]">
              Ryva
            </span>
            <span className="rounded-lg p-1 text-slate-700">
              <Menu className="h-5 w-5" />
            </span>
          </div>

          {/* Where to? */}
          <h3 className={cn("font-extrabold tracking-tight text-slate-900", isLarge ? "mt-2 text-2xl" : "mt-1.5 text-xl")}>
            Where to?
          </h3>

          {/* Destination Search Bar */}
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">Enter your destination</span>
          </div>

          {/* PROMOTIONS section */}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Promotions
              </span>
              {banners.length > 0 && (
                <span className="text-[10px] font-medium text-slate-400">
                  {safeIndex + 1}/{banners.length}
                </span>
              )}
            </div>

            {banners.length === 0 ? (
              <div className="flex aspect-[2.15/1] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
                <Sparkles className="mb-1.5 h-5 w-5 text-slate-400" />
                <p className="text-xs font-medium text-slate-600">
                  No active banners
                </p>
                <p className="text-[10px] text-slate-400">
                  Enable a banner to preview it here
                </p>
              </div>
            ) : (
              <div
                className="group relative"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
              >
                {/* Sliding Viewport */}
                <div className="overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-900/5">
                  <div
                    className="flex transition-transform duration-500 ease-out"
                    style={{
                      transform: `translateX(-${safeIndex * 100}%)`,
                    }}
                  >
                    {banners.map((banner) => (
                      <button
                        key={banner.id}
                        type="button"
                        onClick={() => handleBannerTap(banner)}
                        className="relative aspect-[2.15/1] w-full shrink-0 cursor-pointer overflow-hidden bg-slate-100 text-left focus:outline-none"
                        title={`Tap to test: ${banner.name}`}
                      >
                        <img
                          src={banner.imageUrl}
                          alt={banner.name}
                          className={cn(
                            "h-full w-full object-cover",
                            showDisabledOverlay && !banner.isEnabled && "opacity-55 grayscale-[35%]",
                          )}
                        />
                        {showDisabledOverlay && !banner.isEnabled && (
                          <span className="absolute top-2 right-2 rounded-full bg-slate-900/80 px-2 py-0.5 text-[9px] font-semibold text-white">
                            Disabled
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Prev/Next Quick Controls */}
                {banners.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIndex(safeIndex - 1)}
                      aria-label="Previous banner"
                      className="absolute top-1/2 left-1.5 -translate-y-1/2 rounded-full bg-white/85 p-1 text-slate-800 opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-hover:opacity-100 hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIndex(safeIndex + 1)}
                      aria-label="Next banner"
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-white/85 p-1 text-slate-800 opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-hover:opacity-100 hover:bg-white cursor-pointer"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                {/* Indicator Dots */}
                {banners.length > 0 && (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5">
                    {banners.map((banner, idx) => (
                      <button
                        key={banner.id}
                        type="button"
                        onClick={() => setIndex(idx)}
                        aria-label={`View slide ${idx + 1}: ${banner.name}`}
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                          safeIndex === idx
                            ? "w-4 bg-[#0b9f53]"
                            : "w-1.5 bg-slate-300 hover:bg-slate-400",
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Subtle spacer mimicking home scroll content */}
          <div className={cn("mt-3 space-y-2", isLarge ? "min-h-[36px]" : "min-h-[24px]")}>
            <div className="h-2.5 w-24 rounded-full bg-slate-100" />
            <div className="h-7 w-full rounded-xl bg-slate-50 border border-slate-100" />
          </div>

          {/* Bottom Tab Bar matching mockup (Home, Work, Saved) */}
          <div className="mt-3 grid grid-cols-3 border-t border-slate-100 pt-2 pb-1 text-center">
            <div className="flex flex-col items-center gap-0.5 text-[#0b9f53]">
              <Home className="h-4 w-4 fill-current/15" />
              <span className="text-[10px] font-semibold">Home</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 text-slate-400">
              <Briefcase className="h-4 w-4" />
              <span className="text-[10px] font-medium">Work</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 text-slate-400">
              <Bookmark className="h-4 w-4" />
              <span className="text-[10px] font-medium">Saved</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
