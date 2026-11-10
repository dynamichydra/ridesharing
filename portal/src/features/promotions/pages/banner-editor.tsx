import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePromos } from "@/features/promos/hooks";
import type { Promo } from "@/features/promos/types";
import { BannerForm } from "../components/banner-form";
import { CountryFlag } from "../components/country-flag";
import { resolveActionTargetMode } from "../constants";
import {
  useCountryPromotion,
  useCreatePromoBanner,
  usePromoBannerConfig,
  useUpdatePromoBanner,
} from "../hooks";
import {
  buildBannerSchema,
  emptyBannerFormValues,
  type BannerFormValues,
} from "../schema";
import type { PromoBanner, PromoBannerActionItem } from "../types";

interface BannerEditorInnerFormProps {
  countryId: string;
  bannerId?: string;
  isEditing: boolean;
  initialValues: BannerFormValues;
  serverSyncKey: string;
  initialActionLabel?: string | null;
  actions: PromoBannerActionItem[];
  dbPromos: Promo[];
  isLoadingPromos: boolean;
  isPromosError: boolean;
  onRetryPromos: () => void;
  onCancel: () => void;
  onSaved: () => void;
}

function BannerEditorInnerForm({
  countryId,
  bannerId,
  isEditing,
  initialValues,
  serverSyncKey,
  initialActionLabel,
  actions,
  dbPromos,
  isLoadingPromos,
  isPromosError,
  onRetryPromos,
  onCancel,
  onSaved,
}: BannerEditorInnerFormProps) {
  const createMutation = useCreatePromoBanner();
  const updateMutation = useUpdatePromoBanner();
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const actionsRef = useRef<PromoBannerActionItem[]>(actions);
  actionsRef.current = actions;

  const form = useForm<BannerFormValues>({
    resolver: ((values: any, context: any, options: any) =>
      (zodResolver(buildBannerSchema(actionsRef.current) as any) as any)(
        values,
        context,
        options,
      )) as any,
    defaultValues: initialValues,
  });

  const {
    reset,
    formState: { isDirty },
  } = form;
  const lastSyncKeyRef = useRef(serverSyncKey);

  useEffect(() => {
    if (!isEditing) return;
    if (serverSyncKey === lastSyncKeyRef.current) return;
    lastSyncKeyRef.current = serverSyncKey;
    if (!isDirty) {
      reset(initialValues);
    }
  }, [isEditing, serverSyncKey, initialValues, isDirty, reset]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: BannerFormValues) => {
    const targetMode = resolveActionTargetMode(values.actionType, actions);
    const isCoupon =
      targetMode === "ride_coupon" || targetMode === "wallet_coupon";

    const payload = {
      name: values.name,
      description: values.description,
      imageUrl: values.imageUrl,
      imageKey: values.imageKey ?? null,
      actionType: values.actionType,
      promoCode: isCoupon
        ? values.promoCode?.trim().toUpperCase() || null
        : null,
      externalUrl:
        targetMode === "external_url"
          ? values.externalUrl?.trim() || null
          : null,
      isEnabled: values.isEnabled,
    };

    if (isEditing && bannerId) {
      await updateMutation.mutateAsync({
        countryId,
        bannerId,
        payload,
      });
    } else {
      await createMutation.mutateAsync({
        countryId,
        payload,
      });
    }

    onSaved();
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <Card className="border-border shadow-xs rounded-2xl">
        <CardContent className="p-5 sm:p-6">
          <BannerForm
            form={form}
            countryId={countryId}
            actions={actions}
            fallbackActionLabel={initialActionLabel}
            dbPromos={dbPromos}
            isLoadingPromos={isLoadingPromos}
            isPromosError={isPromosError}
            onRetryPromos={onRetryPromos}
            onUploadingChange={setIsUploadingImage}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onCancel}
          disabled={isPending}
          className="h-11 rounded-xl font-semibold cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={isPending || isUploadingImage}
          className="h-11 rounded-xl bg-[#0b9f53] text-white font-semibold hover:bg-[#098a47] cursor-pointer"
        >
          {isUploadingImage
            ? "Uploading Image..."
            : isPending
              ? "Saving..."
              : isEditing
                ? "Update Banner"
                : "Save Banner"}
        </Button>
      </div>
    </form>
  );
}

function buildInitialBannerValues(
  isEditing: boolean,
  existingBanner: PromoBanner | undefined,
  actions: PromoBannerActionItem[],
): BannerFormValues {
  if (isEditing && existingBanner) {
    return {
      name: existingBanner.name ?? "",
      description: existingBanner.description ?? "",
      imageUrl: existingBanner.imageUrl ?? "",
      imageKey: existingBanner.imageKey ?? null,
      actionType: existingBanner.actionType?.trim() || "none",
      promoCode: (existingBanner.promoCode ?? "").trim().toUpperCase(),
      externalUrl: existingBanner.externalUrl ?? "",
      isEnabled: existingBanner.isEnabled ?? true,
    };
  }

  const defaultAction =
    actions.find((a) => a.isActive && a.targetMode === "navigation")?.key ??
    actions.find((a) => a.isActive)?.key ??
    actions[0]?.key ??
    emptyBannerFormValues.actionType;

  return {
    ...emptyBannerFormValues,
    actionType: defaultAction,
  };
}

export default function BannerEditorPage() {
  const { countryId, bannerId } = useParams<{
    countryId: string;
    bannerId?: string;
  }>();
  const navigate = useNavigate();
  const isEditing = Boolean(bannerId);

  const {
    data: promotion,
    isLoading: isLoadingPromotion,
    isFetching: isFetchingPromotion,
    isError: isPromotionError,
    refetch: refetchPromotion,
  } = useCountryPromotion(countryId);

  const {
    data: bannerConfig,
    isLoading: isLoadingConfig,
    isFetching: isFetchingConfig,
    isError: isConfigError,
    refetch: refetchConfig,
  } = usePromoBannerConfig();

  const {
    data: promosData,
    isLoading: isLoadingPromos,
    isError: isPromosError,
    refetch: refetchPromos,
  } = usePromos({
    page: 1,
    limit: 100,
    isActive: true,
  });

  const actions = useMemo(
    () => bannerConfig?.actions ?? [],
    [bannerConfig?.actions],
  );

  const existingBanner = isEditing
    ? promotion?.banners.find((b) => b.id === bannerId)
    : undefined;

  const dbPromos = useMemo(() => promosData?.MESSAGE ?? [], [promosData]);

  // Wait until both the country banner (when editing) AND the action catalog have loaded
  // so useForm initializes with exact defaultValues and Radix Selects never mount on empty defaults.
  const isWaitingForInitialData =
    isLoadingPromotion ||
    isLoadingConfig ||
    (!bannerConfig && !isConfigError) ||
    (Boolean(bannerConfig) && actions.length === 0 && isFetchingConfig) ||
    (isConfigError && isFetchingConfig) ||
    (isEditing && !promotion && !isPromotionError) ||
    (isEditing && !existingBanner && isFetchingPromotion);

  const initialValues = useMemo(
    () => buildInitialBannerValues(isEditing, existingBanner, actions),
    [isEditing, existingBanner, actions],
  );

  if (isWaitingForInitialData) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-[480px] w-full rounded-2xl" />
      </div>
    );
  }

  if (
    isPromotionError ||
    isConfigError ||
    !bannerConfig ||
    actions.length === 0
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl p-6 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Failed to load banner actions or promotion details
          </p>
          <p className="text-xs text-muted-foreground">
            Check that the backend API is running and retry fetching the
            action &amp; navigation catalog.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`/promotions/${countryId ?? ""}`)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            type="button"
            onClick={() => {
              refetchPromotion();
              refetchConfig();
            }}
            className="gap-1.5 bg-[#0b9f53] text-white hover:bg-[#098a47]"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (isEditing && promotion && !existingBanner) {
    return (
      <div className="mx-auto w-full max-w-4xl p-6 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          The banner you&apos;re trying to edit no longer exists.
        </p>
        <Button
          variant="outline"
          onClick={() => navigate(`/promotions/${countryId}`)}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {promotion.countryName} Promotion
        </Button>
      </div>
    );
  }

  const serverSyncKey =
    isEditing && existingBanner
      ? `${existingBanner.id}:${existingBanner.updatedAt}:${existingBanner.actionType}:${existingBanner.promoCode ?? ""}:${existingBanner.externalUrl ?? ""}`
      : "create";
  const formKey = isEditing
    ? `edit-${existingBanner?.id ?? bannerId}`
    : "create";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-2 sm:p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/promotions/${countryId}`)}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {isEditing ? "Edit Banner" : "Add Banner"}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Configure banner details and app action
            </p>
          </div>
        </div>

        {promotion && (
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground">
            <CountryFlag isoCode={promotion.isoCode} className="size-5" />
            <span>{promotion.countryName}</span>
          </div>
        )}
      </div>

      <BannerEditorInnerForm
        key={formKey}
        countryId={countryId!}
        bannerId={bannerId}
        isEditing={isEditing}
        initialValues={initialValues}
        serverSyncKey={serverSyncKey}
        initialActionLabel={existingBanner?.actionLabel}
        actions={actions}
        dbPromos={dbPromos}
        isLoadingPromos={isLoadingPromos}
        isPromosError={isPromosError}
        onRetryPromos={() => {
          refetchPromos();
        }}
        onCancel={() => navigate(`/promotions/${countryId}`)}
        onSaved={() => navigate(`/promotions/${countryId}`)}
      />
    </div>
  );
}
