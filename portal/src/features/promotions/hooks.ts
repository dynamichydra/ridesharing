import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { promotionsApi } from "./api";
import type { CreateBannerPayload, UpdateBannerPayload } from "./types";

const PROMOTIONS_KEY = "promotions";

export function useCountryPromotions() {
  return useQuery({
    queryKey: [PROMOTIONS_KEY, "countries"],
    queryFn: () => promotionsApi.listCountryPromotions(),
  });
}

export function useCountryPromotion(countryId: string | undefined) {
  return useQuery({
    queryKey: [PROMOTIONS_KEY, "country", countryId],
    queryFn: () => promotionsApi.getCountryPromotion(countryId!),
    enabled: Boolean(countryId),
  });
}

export function usePromoBannerConfig() {
  return useQuery({
    queryKey: [PROMOTIONS_KEY, "config"],
    queryFn: () => promotionsApi.getBannerConfig(),
  });
}

export function useCreatePromoBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      countryId,
      payload,
    }: {
      countryId: string;
      payload: CreateBannerPayload;
    }) => promotionsApi.createBanner(countryId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [PROMOTIONS_KEY],
        refetchType: "active",
      });
      toast.success("Banner added to carousel");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to save banner");
    },
  });
}

export function useUpdatePromoBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      countryId,
      bannerId,
      payload,
    }: {
      countryId: string;
      bannerId: string;
      payload: UpdateBannerPayload;
    }) => promotionsApi.updateBanner(countryId, bannerId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [PROMOTIONS_KEY],
        refetchType: "active",
      });
      toast.success("Banner updated successfully");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update banner");
    },
  });
}

export function useTogglePromoBannerEnabled() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      countryId,
      bannerId,
      isEnabled,
    }: {
      countryId: string;
      bannerId: string;
      isEnabled: boolean;
    }) => promotionsApi.updateBanner(countryId, bannerId, { isEnabled }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: [PROMOTIONS_KEY],
        refetchType: "active",
      });
      toast.success(
        updated.isEnabled
          ? `"${updated.name}" enabled`
          : `"${updated.name}" disabled`,
      );
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update banner visibility");
    },
  });
}

export function useDeletePromoBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      countryId,
      bannerId,
    }: {
      countryId: string;
      bannerId: string;
    }) => promotionsApi.deleteBanner(countryId, bannerId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [PROMOTIONS_KEY],
        refetchType: "active",
      });
      toast.success("Banner removed from carousel");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete banner");
    },
  });
}

export function useReorderPromoBanners() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      countryId,
      orderedIds,
    }: {
      countryId: string;
      orderedIds: string[];
    }) => promotionsApi.reorderBanners(countryId, orderedIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [PROMOTIONS_KEY],
        refetchType: "active",
      });
      toast.success("Banner order updated");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to reorder banners");
    },
  });
}
