import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { getBannerTargetChip } from "../constants";
import type { PromoBanner, PromoBannerConfig } from "../types";

interface BannerListItemProps {
  banner: PromoBanner;
  config?: PromoBannerConfig;
  index: number;
  totalCount: number;
  onToggleEnabled: (banner: PromoBanner, nextEnabled: boolean) => void;
  onEdit: (banner: PromoBanner) => void;
  onDelete: (banner: PromoBanner) => void;
  onMoveUp?: (index: number) => void;
  onMoveDown?: (index: number) => void;
}

export function BannerListItem({
  banner,
  config,
  index,
  totalCount,
  onToggleEnabled,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: BannerListItemProps) {
  const targetChip = getBannerTargetChip(banner, config);

  return (
    <div
      className={cn(
        "group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 transition-all hover:border-border/80 hover:shadow-xs",
        !banner.isEnabled && "opacity-75 bg-muted/30",
      )}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Reorder Controls */}
        {(onMoveUp || onMoveDown) && totalCount > 1 && (
          <div className="flex flex-col items-center gap-0.5 text-muted-foreground">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMoveUp?.(index)}
              title="Move up"
              className="rounded p-0.5 hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <span className="text-[10px] font-semibold tabular-nums">
              {index + 1}
            </span>
            <button
              type="button"
              disabled={index === totalCount - 1}
              onClick={() => onMoveDown?.(index)}
              title="Move down"
              className="rounded p-0.5 hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Thumbnail */}
        <div className="relative aspect-[2.15/1] w-28 sm:w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
          <img
            src={banner.imageUrl}
            alt={banner.name}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Title, description & target action chip */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <h4 className="truncate text-sm font-semibold text-foreground">
              {banner.name}
            </h4>
            {!banner.isEnabled && (
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Hidden
              </span>
            )}
          </div>
          <p className="line-clamp-1 text-xs text-muted-foreground">
            {banner.description}
          </p>
          <div className="pt-0.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
              {targetChip}
            </span>
          </div>
        </div>
      </div>

      {/* Right actions: Toggle + Edit + Delete */}
      <div className="flex items-center justify-end gap-2 sm:pl-2">
        <Switch
          checked={banner.isEnabled}
          onCheckedChange={(checked) => onToggleEnabled(banner, checked)}
          aria-label={`Toggle ${banner.name}`}
          className={cn(banner.isEnabled && "bg-[#0b9f53]")}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
          onClick={() => onEdit(banner)}
          title="Edit Banner"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:border-destructive/40 hover:text-destructive cursor-pointer"
          onClick={() => onDelete(banner)}
          title="Delete Banner"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

