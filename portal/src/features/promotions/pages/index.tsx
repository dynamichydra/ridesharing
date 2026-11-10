import { useNavigate } from "react-router-dom";
import { Compass, Megaphone, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CountryBannerCarousel } from "../components/country-banner-carousel";
import { CountryFlag } from "../components/country-flag";
import { useCountryPromotions } from "../hooks";

export default function PromotionsListPage() {
  const navigate = useNavigate();
  const { data: countries = [], isLoading } = useCountryPromotions();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Promotions
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage promotional carousels for different countries
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate("/promotions/config")}
            className="gap-1.5 font-medium cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5" />
            Navigation &amp; Actions
          </Button>
        </div>
      </div>

      {/* Country Carousel Cards */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5"
            >
              <Skeleton className="aspect-[2.15/1] w-full sm:w-64 rounded-xl" />
              <div className="flex-1 space-y-2 w-full">
                <Skeleton className="h-6 w-36" />
                <Skeleton className="h-4 w-48" />
              </div>
              <Skeleton className="h-9 w-24" />
            </div>
          ))}
        </div>
      ) : countries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <div className="rounded-full bg-primary/10 p-3 text-primary mb-3">
            <Megaphone className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            No countries configured
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Add active countries in Locations to configure localized promotional
            carousels.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 gap-1.5 cursor-pointer"
            onClick={() => navigate("/locations")}
          >
            <Plus className="h-4 w-4" />
            Manage Locations
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {countries.map((country) => {
            const enabledCount = country.banners.filter((b) => b.isEnabled).length;

            return (
              <div
                key={country.countryId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs transition-all hover:border-border/80 hover:shadow-md"
              >
                {/* Left: Actual Country Banner Carousel */}
                <CountryBannerCarousel
                  banners={country.banners}
                  countryName={country.countryName}
                  onOpenCountry={() => navigate(`/promotions/${country.countryId}`)}
                />

                {/* Middle: Country Flag & Metadata */}
                <div
                  onClick={() => navigate(`/promotions/${country.countryId}`)}
                  className="flex flex-1 items-start gap-3 min-w-0 cursor-pointer"
                >
                  <CountryFlag isoCode={country.isoCode} className="size-9 mt-0.5" />
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-lg font-bold tracking-tight text-foreground truncate">
                      {country.countryName}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {country.currencyCode} ({country.currencySymbol}) &bull;{" "}
                      {country.carouselCount} Carousel
                    </p>
                    <p className="text-xs text-muted-foreground/80">
                      {country.banners.length}{" "}
                      {country.banners.length === 1 ? "banner" : "banners"}{" "}
                      ({enabledCount} enabled)
                    </p>
                  </div>
                </div>

                {/* Right: Edit Action */}
                <div className="flex items-center justify-end shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/promotions/${country.countryId}`)}
                    className="gap-1.5 px-4 font-medium cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

