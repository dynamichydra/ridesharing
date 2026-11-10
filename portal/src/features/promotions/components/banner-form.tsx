import { useRef, useState } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Link } from "react-router-dom";
import {
  Eye,
  ImagePlus,
  Info,
  Loader2,
  TicketPercent,
  Trash2,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Promo } from "@/features/promos/types";
import { cn } from "@/lib/utils";
import { promotionsApi } from "../api";
import {
  BANNER_PRESETS,
  getBannerActionInfoText,
  renderActionIcon,
  resolveActionTargetMode,
} from "../constants";
import type { BannerFormValues } from "../schema";
import type { PromoBannerActionItem } from "../types";

interface BannerFormProps {
  form: UseFormReturn<BannerFormValues>;
  countryId?: string;
  actions?: PromoBannerActionItem[];
  fallbackActionLabel?: string | null;
  dbPromos?: Promo[];
  isLoadingPromos?: boolean;
  isPromosError?: boolean;
  onRetryPromos?: () => void;
  onUploadingChange?: (isUploading: boolean) => void;
}

async function prepareBannerFileForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (PNG, JPG, WebP, or SVG)");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image size must be 5 MB or smaller");
  }

  // Keep SVG or compact files untouched; downscale huge camera/design bitmaps before upload.
  if (file.type === "image/svg+xml" || file.size < 450 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1000;
      if (img.width <= maxWidth) {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
        return;
      }
      const scale = maxWidth / img.width;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "") || "banner";
          resolve(new File([blob], `${baseName}.webp`, { type: "image/webp" }));
        },
        "image/webp",
        0.88,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

async function presetToUploadFile(
  presetId: string,
  presetUrl: string,
): Promise<File> {
  const response = await fetch(presetUrl);
  const svgBlob = await response.blob();
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const pngBlob = await new Promise<Blob | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 860;
        canvas.height = 400;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((out) => resolve(out), "image/png");
      };
      img.onerror = () => resolve(null);
      img.src = objectUrl;
    });

    if (pngBlob) {
      return new File([pngBlob], `${presetId}.png`, { type: "image/png" });
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return new File([svgBlob], `${presetId}.svg`, {
    type: svgBlob.type || "image/svg+xml",
  });
}

export function BannerForm({
  form,
  countryId,
  actions = [],
  fallbackActionLabel = null,
  dbPromos = [],
  isLoadingPromos = false,
  isPromosError = false,
  onRetryPromos,
  onUploadingChange,
}: BannerFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const {
    register,
    control,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const imageUrl = watch("imageUrl");
  const description = watch("description") || "";
  const actionType = watch("actionType");
  const promoCode = watch("promoCode");
  const externalUrl = watch("externalUrl");

  const activeActionMeta = actions.find((item) => item.key === actionType);
  const baseSelectableActions = actions.filter(
    (item) => item.isActive || item.key === actionType,
  );
  const selectableActions =
    actionType && !baseSelectableActions.some((item) => item.key === actionType)
      ? [
          {
            id: `fallback-${actionType}`,
            key: actionType,
            label: fallbackActionLabel || actionType.replace(/_/g, " "),
            description: "",
            category: "navigation" as const,
            targetMode: resolveActionTargetMode(actionType, actions),
            appRoute: null,
            navigationMode: null,
            iconKey: "compass",
            sortOrder: 0,
            isActive: true,
            readOnly: true,
            bannerCount: 0,
            createdAt: "",
            updatedAt: "",
          },
          ...baseSelectableActions,
        ]
      : baseSelectableActions;

  const activeTargetMode = resolveActionTargetMode(
    actionType,
    actions,
    activeActionMeta?.targetMode,
  );

  const isCouponMode =
    activeTargetMode === "ride_coupon" || activeTargetMode === "wallet_coupon";
  const expectedAppliesTo =
    activeTargetMode === "wallet_coupon" ? "wallet_topup" : "ride";

  const matchingDbPromos = isCouponMode
    ? dbPromos.filter(
        (p) =>
          p.isActive &&
          (p.appliesTo ?? "ride") === expectedAppliesTo &&
          (!p.countryId || !countryId || p.countryId === countryId),
      )
    : [];

  const normalizedPromoCode = (promoCode || "").trim().toUpperCase();
  const matchedPromoObj = normalizedPromoCode
    ? matchingDbPromos.find(
        (p) => p.code.toUpperCase() === normalizedPromoCode,
      )
    : undefined;

  const config = { readOnly: true, actions };

  const setUploadingState = (next: boolean) => {
    setIsUploading(next);
    onUploadingChange?.(next);
  };

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setUploadingState(true);
    setActivePresetId(null);
    try {
      const prepared = await prepareBannerFileForUpload(file);
      const uploaded = await promotionsApi.uploadBannerImage(prepared);
      setValue("imageUrl", uploaded.imageUrl, {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue("imageKey", uploaded.imageKey, {
        shouldDirty: true,
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload banner image");
    } finally {
      setUploadingState(false);
    }
  };

  const handlePresetSelected = async (presetId: string, presetUrl: string) => {
    setUploadingState(true);
    setActivePresetId(presetId);
    try {
      const file = await presetToUploadFile(presetId, presetUrl);
      const uploaded = await promotionsApi.uploadBannerImage(file);
      setValue("imageUrl", uploaded.imageUrl, {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue("imageKey", uploaded.imageKey, {
        shouldDirty: true,
      });
    } catch (err: any) {
      setActivePresetId(null);
      toast.error(err?.message || "Failed to upload preset banner");
    } finally {
      setUploadingState(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
      {/* Left Column: Banner Content */}
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Banner Content</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Recommended aspect ratio 2.15:1 (e.g. 860 &times; 400 px)
          </p>
        </div>

        {/* Image Upload & Preview Area */}
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              handleFileSelected(file);
              e.target.value = "";
            }}
          />

          {imageUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "relative aspect-[2.15/1] w-full overflow-hidden rounded-xl border border-border bg-muted shadow-xs",
                isDragging && "ring-2 ring-primary",
              )}
            >
              <img
                src={imageUrl}
                alt="Banner preview"
                className="h-full w-full object-cover"
              />
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-900/55 text-xs font-medium text-white backdrop-blur-xs">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading banner...</span>
                </div>
              )}
              <div className="absolute right-3 bottom-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-slate-900 disabled:opacity-60 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Replace Image
                </button>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => {
                    setActivePresetId(null);
                    setValue("imageUrl", "", {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                    setValue("imageKey", null, { shouldDirty: true });
                  }}
                  title="Remove image"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900/80 text-white backdrop-blur-xs transition-colors hover:bg-destructive disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex aspect-[2.15/1] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 p-6 text-center transition-colors hover:border-primary/50 hover:bg-muted/50 disabled:opacity-70 cursor-pointer",
                isDragging && "border-primary bg-primary/5",
                errors.imageUrl && "border-destructive",
              )}
            >
              <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                {isUploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {isUploading
                    ? "Uploading banner image..."
                    : "Click to upload or drag & drop"}
                </p>
                <p className="text-xs text-muted-foreground">
                  PNG, JPG, WebP or SVG up to 5 MB
                </p>
              </div>
            </button>
          )}

          {errors.imageUrl && (
            <p className="text-xs text-destructive">{errors.imageUrl.message}</p>
          )}

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Quick presets
              </span>
              <button
                type="button"
                onClick={() => setShowUrlInput((prev) => !prev)}
                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
              >
                {showUrlInput ? "Hide image URL" : "Paste image URL instead"}
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {BANNER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isUploading}
                  onClick={() => handlePresetSelected(preset.id, preset.url)}
                  title={`Use "${preset.label}" template`}
                  className={cn(
                    "aspect-[2.15/1] overflow-hidden rounded-md border transition-all disabled:opacity-60 cursor-pointer",
                    activePresetId === preset.id || imageUrl === preset.url
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border opacity-80 hover:opacity-100",
                  )}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>

            {showUrlInput && (
              <Input
                placeholder="https://cdn.example.com/banners/promo.png"
                value={(imageUrl || "").startsWith("data:") ? "" : imageUrl || ""}
                onChange={(e) => {
                  setActivePresetId(null);
                  setValue("imageKey", null, { shouldDirty: true });
                  setValue("imageUrl", e.target.value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  });
                }}
              />
            )}
          </div>
        </div>

        {/* Banner Name */}
        <div className="space-y-1.5">
          <Label htmlFor="banner-name">
            Banner Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="banner-name"
            placeholder="e.g. Ride Smart"
            {...register("name")}
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        {/* Description with 100-char counter */}
        <div className="space-y-1.5">
          <Label htmlFor="banner-description">
            Description <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="banner-description"
            rows={3}
            maxLength={100}
            placeholder="Book your ride and save more."
            {...register("description")}
          />
          <div className="flex items-center justify-between text-xs">
            {errors.description ? (
              <p className="text-destructive">{errors.description.message}</p>
            ) : (
              <span />
            )}
            <span className="text-muted-foreground tabular-nums">
              {description.length}/100
            </span>
          </div>
        </div>

        {/* Enabled toggle */}
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
          <div>
            <p className="text-sm font-medium text-foreground">
              Enable Banner
            </p>
            <p className="text-xs text-muted-foreground">
              Show this banner immediately in the live mobile carousel
            </p>
          </div>
          <Controller
            control={control}
            name="isEnabled"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                className={cn(field.value && "bg-[#0b9f53]")}
              />
            )}
          />
        </div>
      </div>

      {/* Right Column: Single-Catalog Action & Route Configuration */}
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Banner Action Configuration
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Choose an app-defined action or screen navigation
            </p>
          </div>
          <Link
            to="/promotions/config"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Eye className="h-3 w-3 text-muted-foreground" />
            View Catalog
          </Link>
        </div>

        {/* Unified Action & Navigation Select */}
        <div className="space-y-1.5">
          <Label>Action &amp; Navigation</Label>
          <Controller
            control={control}
            name="actionType"
            render={({ field }) => {
              const selectedAction = selectableActions.find(
                (opt) => opt.key === field.value,
              );
              return (
                <Select
                  value={field.value}
                  onValueChange={(val: string) => {
                    if (!val || val === field.value) return;

                    const prevMode = resolveActionTargetMode(
                      field.value,
                      actions,
                    );
                    const nextMode = resolveActionTargetMode(val, actions);
                    field.onChange(val);

                    if (prevMode !== nextMode) {
                      setValue("promoCode", "", { shouldValidate: false });
                    }
                    if (nextMode !== "external_url") {
                      setValue("externalUrl", "", { shouldValidate: false });
                    }
                  }}
                >
                  <SelectTrigger className="w-full h-10 bg-background">
                    <SelectValue placeholder="Select banner action">
                      {selectedAction ? (
                        <span className="flex min-w-0 items-center gap-2">
                          {renderActionIcon(
                            selectedAction.iconKey,
                            selectedAction.targetMode,
                          )}
                          <span className="truncate">
                            {selectedAction.label}
                            {!selectedAction.isActive ? " (Disabled)" : ""}
                          </span>
                        </span>
                      ) : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {selectableActions.length === 0 ? (
                      <SelectItem value={field.value || "none"}>
                        {fallbackActionLabel || field.value || "No action"}
                      </SelectItem>
                    ) : (
                      selectableActions.map((opt) => (
                        <SelectItem key={opt.key} value={opt.key}>
                          <span className="flex items-center gap-2">
                            {renderActionIcon(opt.iconKey, opt.targetMode)}
                            <span>
                              {opt.label}
                              {!opt.isActive ? " (Disabled)" : ""}
                            </span>
                          </span>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              );
            }}
          />
          {activeActionMeta?.appRoute && (
            <p className="text-[11px] text-muted-foreground font-mono">
              App Route: {activeActionMeta.appRoute} (
              {activeActionMeta.navigationMode ?? "push"})
            </p>
          )}
          {errors.actionType && (
            <p className="text-xs text-destructive">
              {errors.actionType.message}
            </p>
          )}
        </div>

        {/* DB Coupon Picker when actionType is apply_ride_coupon or apply_wallet_coupon */}
        {isCouponMode && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="banner-promo-select">
                {activeTargetMode === "wallet_coupon"
                  ? "Wallet Top-Up Coupon (from DB)"
                  : "Ride Coupon (from DB)"}
              </Label>
              <Link
                to="/promos"
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Manage Coupons
              </Link>
            </div>

            {isLoadingPromos && matchingDbPromos.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  Loading coupons from database
                  {normalizedPromoCode ? ` (saved: ${normalizedPromoCode})` : ""}
                  ...
                </span>
              </div>
            ) : matchingDbPromos.length > 0 || normalizedPromoCode ? (
              <>
                <Controller
                  control={control}
                  name="promoCode"
                  render={({ field }) => {
                    const currentCode = (field.value || "").trim().toUpperCase();
                    const selectedPromo =
                      matchedPromoObj ??
                      matchingDbPromos.find(
                        (p) => p.code.toUpperCase() === currentCode,
                      );
                    const hasSavedFallback =
                      Boolean(currentCode) &&
                      !matchingDbPromos.some(
                        (p) => p.code.toUpperCase() === currentCode,
                      );

                    return (
                      <Select
                        value={currentCode}
                        onValueChange={(val: string) => {
                          if (!val) return;
                          field.onChange(val.toUpperCase());
                        }}
                      >
                        <SelectTrigger
                          id="banner-promo-select"
                          className="w-full h-10 bg-background font-mono"
                        >
                          <SelectValue
                            placeholder={
                              activeTargetMode === "wallet_coupon"
                                ? "Select an active wallet top-up coupon"
                                : "Select an active ride coupon"
                            }
                          >
                            {currentCode ? (
                              <span className="flex items-center gap-2">
                                <TicketPercent className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="font-mono font-semibold">
                                  {selectedPromo?.code ?? currentCode}
                                </span>
                                {selectedPromo?.description && (
                                  <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                    — {selectedPromo.description}
                                  </span>
                                )}
                              </span>
                            ) : undefined}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {hasSavedFallback && (
                            <SelectItem value={currentCode}>
                              <span className="flex items-center gap-2">
                                <TicketPercent className="h-3.5 w-3.5 text-amber-600" />
                                <span className="font-mono font-semibold">
                                  {currentCode}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  (Saved on banner)
                                </span>
                              </span>
                            </SelectItem>
                          )}
                          {matchingDbPromos.map((promo) => (
                            <SelectItem
                              key={promo.id}
                              value={promo.code.toUpperCase()}
                            >
                              <span className="flex items-center gap-2">
                                <TicketPercent className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="font-mono font-semibold">
                                  {promo.code}
                                </span>
                                {promo.description && (
                                  <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                    — {promo.description}
                                  </span>
                                )}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  }}
                />

                {isPromosError && matchingDbPromos.length === 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <span>Could not load available coupons from database.</span>
                    {onRetryPromos && (
                      <button
                        type="button"
                        onClick={onRetryPromos}
                        className="font-semibold underline hover:no-underline shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}

                {matchingDbPromos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {matchingDbPromos.slice(0, 8).map((promo) => (
                      <button
                        key={promo.id}
                        type="button"
                        onClick={() =>
                          setValue("promoCode", promo.code.toUpperCase(), {
                            shouldValidate: true,
                            shouldDirty: true,
                          })
                        }
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold transition-colors cursor-pointer",
                          normalizedPromoCode === promo.code.toUpperCase()
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {promo.code}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : isPromosError ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-xs text-destructive space-y-1.5">
                <p className="font-medium">
                  Could not load active coupons from the database.
                </p>
                {onRetryPromos && (
                  <button
                    type="button"
                    onClick={onRetryPromos}
                    className="font-semibold underline hover:no-underline cursor-pointer"
                  >
                    Retry loading coupons
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-amber-300/80 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-1.5">
                <p className="font-medium">
                  No active{" "}
                  {expectedAppliesTo === "wallet_topup"
                    ? "wallet top-up"
                    : "ride"}{" "}
                  coupons found in the database for this country.
                </p>
                <p className="text-amber-800/80 dark:text-amber-300/80">
                  Create an active{" "}
                  <span className="font-mono">{expectedAppliesTo}</span> promo
                  in{" "}
                  <Link
                    to="/promos"
                    className="font-semibold underline hover:no-underline"
                  >
                    Promos &amp; Coupons
                  </Link>{" "}
                  before saving this banner.
                </p>
              </div>
            )}

            {errors.promoCode && (
              <p className="text-xs text-destructive">
                {errors.promoCode.message}
              </p>
            )}
          </div>
        )}

        {activeTargetMode === "external_url" && (
          <div className="space-y-1.5">
            <Label htmlFor="banner-external-url">Destination URL</Label>
            <Input
              id="banner-external-url"
              type="url"
              placeholder="https://ryva.app/offers/festival"
              {...register("externalUrl")}
            />
            {errors.externalUrl && (
              <p className="text-xs text-destructive">
                {errors.externalUrl.message}
              </p>
            )}
          </div>
        )}

        {/* Info Callout */}
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-3 text-xs text-slate-700 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <p className="leading-relaxed">
            {getBannerActionInfoText(
              {
                actionType,
                actionLabel: activeActionMeta?.label ?? null,
                actionTargetMode: activeTargetMode,
                navigationRoute: activeActionMeta?.appRoute ?? null,
                promoCode,
                externalUrl,
              },
              config,
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
