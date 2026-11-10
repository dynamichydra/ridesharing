import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Plus,
  Smartphone,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BannerListItem } from "../components/banner-list-item";
import { CountryFlag } from "../components/country-flag";
import { RyvaPhonePreview } from "../components/mobile-phone-preview";
import {
  useCountryPromotion,
  useDeletePromoBanner,
  usePromoBannerConfig,
  useReorderPromoBanners,
  useTogglePromoBannerEnabled,
} from "../hooks";
import type { PromoBanner } from "../types";

export default function CountryPromotionDetailPage() {
  const { countryId } = useParams<{ countryId: string }>();
  const navigate = useNavigate();

  const { data: promotion, isLoading, isError } = useCountryPromotion(countryId);
  const { data: bannerConfig } = usePromoBannerConfig();
  const toggleBannerMutation = useTogglePromoBannerEnabled();
  const deleteBannerMutation = useDeletePromoBanner();
  const reorderMutation = useReorderPromoBanners();

  const [bannerToDelete, setBannerToDelete] = useState<PromoBanner | null>(null);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 p-2 sm:p-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !promotion) {
    return (
      <div className="mx-auto w-full max-w-4xl p-6 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          Could not find promotional carousel for this country.
        </p>
        <Button variant="outline" onClick={() => navigate("/promotions")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Promotions
        </Button>
      </div>
    );
  }

  const banners = promotion.banners;
  const enabledBanners = banners.filter((b) => b.isEnabled);

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= banners.length) return;
    const next = banners.slice();
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    reorderMutation.mutate({
      countryId: promotion.countryId,
      orderedIds: next.map((b) => b.id),
    });
  };

  const confirmDelete = () => {
    if (!bannerToDelete) return;
    deleteBannerMutation.mutate(
      { countryId: promotion.countryId, bannerId: bannerToDelete.id },
      { onSettled: () => setBannerToDelete(null) },
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-2 sm:p-4">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate("/promotions")}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title="Back to Promotions"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <CountryFlag isoCode={promotion.isoCode} className="size-9" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {promotion.countryName} Promotion
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Create and manage banners for {promotion.countryName} (
              {promotion.currencyCode} {promotion.currencySymbol})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              navigate(`/promotions/${promotion.countryId}/preview`)
            }
            className="gap-1.5 font-medium cursor-pointer"
          >
            <Smartphone className="h-4 w-4" />
            View Preview
          </Button>
        </div>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {banners.length}
            </div>
            <div className="text-xs text-muted-foreground">Total Banners</div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {promotion.carouselCount}
            </div>
            <div className="text-xs text-muted-foreground">
              Carousel ({enabledBanners.length} enabled)
            </div>
          </div>
        </div>
      </div>

      {/* Main Content: Carousel Banners + Mobile Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        {/* Left: Carousel Banners List */}
        <Card className="border-border shadow-xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle className="text-base font-bold">
                Carousel Banners
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Reorder slides, toggle visibility, or configure tap actions
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() =>
                navigate(`/promotions/${promotion.countryId}/banners/new`)
              }
              className="gap-1.5 bg-[#0b9f53] text-white hover:bg-[#098a47] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Banner
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {banners.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
                <div className="rounded-full bg-primary/10 p-3 text-primary mb-2.5">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  No banners added yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Add your first promotional banner for {promotion.countryName}{" "}
                  to preview it in the Ryva app.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    navigate(`/promotions/${promotion.countryId}/banners/new`)
                  }
                  className="mt-4 gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Banner
                </Button>
              </div>
            ) : (
              banners.map((banner, idx) => (
                <BannerListItem
                  key={banner.id}
                  banner={banner}
                  config={bannerConfig}
                  index={idx}
                  totalCount={banners.length}
                  onToggleEnabled={(target, nextEnabled) =>
                    toggleBannerMutation.mutate({
                      countryId: promotion.countryId,
                      bannerId: target.id,
                      isEnabled: nextEnabled,
                    })
                  }
                  onEdit={(target) =>
                    navigate(
                      `/promotions/${promotion.countryId}/banners/${target.id}/edit`,
                    )
                  }
                  onDelete={(target) => setBannerToDelete(target)}
                  onMoveUp={(i) => handleMove(i, i - 1)}
                  onMoveDown={(i) => handleMove(i, i + 1)}
                />
              ))
            )}
          </CardContent>
        </Card>

        {/* Right: Mobile Preview */}
        <Card className="border-border shadow-xs rounded-2xl lg:sticky lg:top-20">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold">
                Mobile Preview
              </CardTitle>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {enabledBanners.length} live
              </span>
            </div>
          </CardHeader>
          <CardContent className="pb-6">
            <RyvaPhonePreview
              banners={enabledBanners}
              config={bannerConfig}
              autoPlay={true}
              size="compact"
            />
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(bannerToDelete)}
        onOpenChange={(open) => {
          if (!open) setBannerToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Banner?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">
                &ldquo;{bannerToDelete?.name}&rdquo;
              </span>{" "}
              from {promotion.countryName}&apos;s promotional carousel? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete Banner
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

