import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PromoBanner } from "../types";

interface CountryBannerCarouselProps {
  banners: PromoBanner[];
  countryName: string;
  onOpenCountry: () => void;
}

export function CountryBannerCarousel({
  banners,
  countryName,
  onOpenCountry,
}: CountryBannerCarouselProps) {
  const enabledBanners = banners.filter((b) => b.isEnabled);
  const slides = enabledBanners.length > 0 ? enabledBanners : banners;
  const hasOnlyDisabled = banners.length > 0 && enabledBanners.length === 0;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;

  useEffect(() => {
    if (slides.length > 0 && activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  useEffect(() => {
    if (isHovered || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isHovered, slides.length]);

  if (slides.length === 0) {
    return (
      <button
        type="button"
        onClick={onOpenCountry}
        className="flex aspect-[2.15/1] w-full sm:w-64 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:bg-muted/70 cursor-pointer"
      >
        <ImageIcon className="h-5 w-5 opacity-70" />
        <span className="text-xs font-medium">No banners yet</span>
      </button>
    );
  }

  return (
    <div
      className="group/carousel relative aspect-[2.15/1] w-full sm:w-64 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted shadow-xs"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Sliding Track */}
      <button
        type="button"
        onClick={onOpenCountry}
        aria-label={`Edit ${countryName} carousel banners`}
        className="block h-full w-full cursor-pointer text-left focus:outline-none"
      >
        <div
          className="flex h-full w-full transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((banner) => (
            <div key={banner.id} className="relative h-full w-full shrink-0">
              <img
                src={banner.imageUrl}
                alt={banner.name}
                className={cn(
                  "h-full w-full object-cover",
                  hasOnlyDisabled && "opacity-60 grayscale-[35%]",
                )}
              />
            </div>
          ))}
        </div>
      </button>

      {/* Subtle status overlay only when all banners are currently disabled */}
      {hasOnlyDisabled && (
        <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
          Paused
        </span>
      )}

      {/* Slide Counter Pill */}
      {slides.length > 1 && (
        <span className="pointer-events-none absolute top-2 right-2 rounded-full bg-slate-900/65 px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums backdrop-blur-xs">
          {safeIndex + 1}/{slides.length}
        </span>
      )}

      {/* Prev / Next Hover Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((safeIndex - 1 + slides.length) % slides.length);
            }}
            aria-label="Previous slide"
            className="absolute top-1/2 left-1.5 -translate-y-1/2 rounded-full bg-white/85 p-1 text-slate-900 opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-hover/carousel:opacity-100 hover:bg-white cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((safeIndex + 1) % slides.length);
            }}
            aria-label="Next slide"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-white/85 p-1 text-slate-900 opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-hover/carousel:opacity-100 hover:bg-white cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </>
      )}

      {/* Interactive Indicator Dots */}
      {slides.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-slate-900/35 px-2 py-1 backdrop-blur-xs"
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex(idx);
              }}
              aria-label={`View banner ${idx + 1}: ${slide.name}`}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                safeIndex === idx
                  ? "w-4 bg-[#0b9f53] ring-1 ring-white/70"
                  : "w-1.5 bg-white/75 hover:bg-white",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
