import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { CountryFlag } from "../components/country-flag";
import { RyvaPhonePreview } from "../components/mobile-phone-preview";
import {
  getActionTypeLabel,
  getBannerTargetChip,
  resolveActionTargetMode,
} from "../constants";
import {
  useCountryPromotion,
  usePromoBannerConfig,
  useTogglePromoBannerEnabled,
} from "../hooks";

export default function CountryPromotionPreviewPage() {
  const { countryId } = useParams<{ countryId: string }>();
  const navigate = useNavigate();

  const { data: promotion, isLoading, isError } = useCountryPromotion(countryId);
  const { data: bannerConfig } = usePromoBannerConfig();
  const toggleBannerMutation = useTogglePromoBannerEnabled();
  const [activeIndex, setActiveIndex] = useState(0);

  const banners = promotion?.banners ?? [];

  useEffect(() => {
    if (banners.length > 0 && activeIndex >= banners.length) {
      setActiveIndex(0);
    }
  }, [banners.length, activeIndex]);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-[520px] w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !promotion) {
    return (
      <div className="mx-auto w-full max-w-4xl p-6 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          Could not load preview for this country.
        </p>
        <Button variant="outline" onClick={() => navigate("/promotions")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Promotions
        </Button>
      </div>
    );
  }

  const safeIndex = banners.length > 0 ? activeIndex % banners.length : 0;
  const currentBanner = banners[safeIndex];

  const currentTargetMode = currentBanner
    ? resolveActionTargetMode(
        currentBanner.actionType,
        bannerConfig?.actions,
        currentBanner.actionTargetMode,
      )
    : "none";

  const detailSecondaryLabel =
    currentTargetMode === "ride_coupon"
      ? "Ride Coupon"
      : currentTargetMode === "wallet_coupon"
        ? "Wallet Coupon"
        : currentTargetMode === "external_url"
          ? "Destination URL"
          : currentTargetMode === "navigation"
            ? "App Route"
            : "Behavior";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
      {/* Header matching Screen 4 */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/promotions/${promotion.countryId}`)}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Preview &ndash; {promotion.countryName}
              </h1>
              <CountryFlag isoCode={promotion.isoCode} className="size-6" />
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              See how your carousel will appear in the app
            </p>
          </div>
        </div>
      </div>

      {/* Main Preview Split Card */}
      <Card className="border-border shadow-xs rounded-2xl">
        <CardContent className="p-5 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            {/* Left: Interactive Phone Mockup */}
            <div className="flex flex-col items-center gap-4">
              <RyvaPhonePreview
                banners={banners}
                config={bannerConfig}
                activeIndex={safeIndex}
                onActiveIndexChange={setActiveIndex}
                autoPlay={false}
                showDisabledOverlay={true}
                size="large"
              />

              {banners.length > 1 && (
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveIndex(
                        (safeIndex - 1 + banners.length) % banners.length,
                      )
                    }
                    className="h-8 gap-1 px-2.5 text-xs cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    Slide {safeIndex + 1} of {banners.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveIndex((safeIndex + 1) % banners.length)
                    }
                    className="h-8 gap-1 px-2.5 text-xs cursor-pointer"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>

            {/* Right: Carousel Details Emerald Panel matching Screen 4 */}
            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-6 dark:border-emerald-800/40 dark:bg-emerald-950/25">
              <h2 className="text-lg font-bold text-foreground mb-6">
                Carousel Details
              </h2>

              {!currentBanner ? (
                <div className="space-y-4 py-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    No banners configured for {promotion.countryName} yet.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      navigate(`/promotions/${promotion.countryId}/banners/new`)
                    }
                    className="gap-1.5 bg-[#0b9f53] text-white hover:bg-[#098a47] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add First Banner
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        Banner Name
                      </div>
                      <div className="text-sm font-semibold text-foreground mt-0.5">
                        {currentBanner.name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        Description
                      </div>
                      <div className="text-sm text-foreground mt-0.5">
                        {currentBanner.description}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Maximize2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        Action
                      </div>
                      <div className="text-sm font-medium text-foreground mt-0.5">
                        {getActionTypeLabel(
                          currentBanner.actionType,
                          bannerConfig?.actions,
                          currentBanner.actionLabel,
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Compass className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        {detailSecondaryLabel}
                      </div>
                      <div className="text-sm font-medium text-foreground mt-0.5">
                        {currentTargetMode === "navigation" &&
                        currentBanner.navigationRoute ? (
                          <span className="font-mono text-xs">
                            {currentBanner.navigationRoute}
                          </span>
                        ) : (
                          getBannerTargetChip(currentBanner, bannerConfig)
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <ArrowUpDown className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        Position
                      </div>
                      <div className="text-sm font-semibold text-foreground mt-0.5 tabular-nums">
                        {safeIndex + 1} / {banners.length}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-emerald-200/70 pt-4 dark:border-emerald-800/40">
                    <span className="text-sm font-semibold text-foreground">
                      Enabled
                    </span>
                    <Switch
                      checked={currentBanner.isEnabled}
                      onCheckedChange={(checked) =>
                        toggleBannerMutation.mutate({
                          countryId: promotion.countryId,
                          bannerId: currentBanner.id,
                          isEnabled: checked,
                        })
                      }
                      aria-label="Toggle banner enabled state"
                      className={cn(currentBanner.isEnabled && "bg-[#0b9f53]")}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

