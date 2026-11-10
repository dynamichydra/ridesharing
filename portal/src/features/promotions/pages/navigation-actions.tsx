import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Lock,
  MousePointerClick,
  TicketPercent,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ACTION_CATEGORY_LABELS,
  ACTION_TARGET_MODE_META,
  renderActionIcon,
} from "../constants";
import { usePromoBannerConfig } from "../hooks";
import type { ActionCategory } from "../types";

type CategoryFilter = "all" | ActionCategory;

export default function PromoNavigationActionsPage() {
  const navigate = useNavigate();
  const { data: config, isLoading } = usePromoBannerConfig();
  const [filter, setFilter] = useState<CategoryFilter>("all");

  const actions = useMemo(() => config?.actions ?? [], [config?.actions]);

  const couponActionsCount = actions.filter(
    (a) => a.category === "coupon",
  ).length;
  const routeActionsCount = actions.filter((a) => Boolean(a.appRoute)).length;

  const filteredActions = useMemo(() => {
    if (filter === "all") return actions;
    return actions.filter((a) => a.category === filter);
  }, [actions, filter]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate("/promotions")}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title="Back to Country Carousels"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Navigation &amp; Actions
              </h1>
              <Badge
                variant="secondary"
                className="gap-1 border border-border text-[11px] font-medium"
              >
                <Lock className="h-3 w-3" />
                Read-Only
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Single app-synced catalog controlling banner actions and customer
              app routes
            </p>
          </div>
        </div>
      </div>

      {/* App-managed notice banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 px-4 py-3.5 text-xs text-slate-700 dark:border-emerald-800/40 dark:bg-emerald-950/25 dark:text-slate-300">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <p className="leading-relaxed">
          These actions and destinations are defined by the Ryva customer app (
          <span className="font-mono font-semibold">ride_sharing_customer</span>
          ) and synced to the{" "}
          <span className="font-mono font-semibold">promo_banner_actions</span>{" "}
          table. Because routes and coupon handlers are compiled into the mobile
          client, this catalog is read-only and cannot be created, edited,
          reordered, or deleted from the portal.
        </p>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MousePointerClick className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {actions.length}
            </div>
            <div className="text-xs text-muted-foreground">
              Registered App Actions
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <TicketPercent className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {couponActionsCount}
            </div>
            <div className="text-xs text-muted-foreground">
              Coupon Auto-Apply Actions
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-foreground tabular-nums">
              {routeActionsCount}
            </div>
            <div className="text-xs text-muted-foreground">
              Mapped Customer Routes
            </div>
          </div>
        </div>
      </div>

      {/* Single Read-Only Table Card */}
      {isLoading ? (
        <Skeleton className="h-80 w-full rounded-2xl" />
      ) : (
        <Card className="border-border shadow-xs rounded-2xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
            <div>
              <CardTitle className="text-base font-bold">
                Banner Actions &amp; Routes Catalog
              </CardTitle>
              <CardDescription>
                Select any of these actions when creating or editing a country
                carousel banner.
              </CardDescription>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "coupon", label: "Coupons" },
                  { id: "navigation", label: "Navigation" },
                  { id: "external", label: "External" },
                  { id: "none", label: "Display" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    filter === tab.id
                      ? "border-[#0b9f53] bg-[#0b9f53]/10 text-[#0b9f53]"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {filteredActions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No actions match the selected filter.
              </div>
            ) : (
              filteredActions.map((action, idx) => (
                <div
                  key={action.id}
                  className={cn(
                    "flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5",
                    !action.isActive && "opacity-75 bg-muted/25",
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-5 text-center text-[11px] font-semibold text-muted-foreground tabular-nums shrink-0">
                      {idx + 1}
                    </span>

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40">
                      {renderActionIcon(
                        action.iconKey,
                        action.targetMode,
                        "h-4 w-4 text-foreground",
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {action.label}
                        </span>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px]"
                        >
                          {action.key}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {ACTION_CATEGORY_LABELS[action.category] ??
                            action.category}
                        </Badge>
                      </div>
                      {action.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {action.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                          {ACTION_TARGET_MODE_META[action.targetMode]
                            ?.shortLabel ?? action.targetMode}
                        </span>
                        {action.appRoute && (
                          <span className="rounded-md bg-muted/70 px-2 py-0.5 font-mono text-[11px] text-foreground">
                            {action.appRoute}
                          </span>
                        )}
                        {action.navigationMode && (
                          <span className="rounded-md border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                            {action.navigationMode === "go"
                              ? "Tab Switch"
                              : "Push"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0 pl-8 md:pl-0">
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums",
                        action.bannerCount > 0
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-border bg-muted/40 text-muted-foreground",
                      )}
                    >
                      {action.bannerCount}{" "}
                      {action.bannerCount === 1 ? "banner" : "banners"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
