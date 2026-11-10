import DM_CORE_CONFIG from "@/constant";
import apiClient from "@/lib/api";
import type {
  CountryPromotion,
  CreateBannerPayload,
  PromoBanner,
  PromoBannerConfig,
  UpdateBannerPayload,
  UploadBannerImageResult,
} from "./types";

interface ApiEnvelope<T> {
  SUCCESS: boolean;
  MESSAGE: T;
}

function unwrapEnvelope<T>(
  res: { data?: ApiEnvelope<T> },
  fallbackError: string,
): T {
  const body = res?.data;
  if (!body || body.SUCCESS === false || body.MESSAGE === undefined) {
    const msg =
      typeof body?.MESSAGE === "string" ? body.MESSAGE : fallbackError;
    throw new Error(msg);
  }
  return body.MESSAGE;
}

function getApiOrigin(): string {
  try {
    return new URL(DM_CORE_CONFIG.BACKEND_URL).origin;
  } catch {
    return DM_CORE_CONFIG.BACKEND_URL.replace(/\/$/, "");
  }
}

function resolveMediaUrl(
  imageUrl: string,
  imagePath?: string | null,
): string {
  if (imagePath && imagePath.startsWith("/")) {
    return `${getApiOrigin()}${imagePath}`;
  }
  return imageUrl;
}

function normalizeBanner(banner: PromoBanner): PromoBanner {
  return {
    ...banner,
    imageUrl: resolveMediaUrl(banner.imageUrl, banner.imagePath),
  };
}

function normalizeCountryPromotion(
  country: CountryPromotion,
): CountryPromotion {
  return {
    ...country,
    banners: (country.banners ?? []).map(normalizeBanner),
  };
}

export const promotionsApi = {
  uploadBannerImage: async (file: File): Promise<UploadBannerImageResult> => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiClient.post<ApiEnvelope<UploadBannerImageResult>>(
      "/promos/banners/upload",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 30000,
      },
    );

    const data = unwrapEnvelope(res, "Failed to upload banner image");
    return {
      ...data,
      imageUrl: resolveMediaUrl(data.imageUrl, data.imagePath),
    };
  },

  listCountryPromotions: async (): Promise<CountryPromotion[]> => {
    const res = await apiClient.get<ApiEnvelope<CountryPromotion[]>>(
      "/promos/banners",
    );
    const rows = unwrapEnvelope(res, "Failed to load country promotions");
    return (Array.isArray(rows) ? rows : []).map(normalizeCountryPromotion);
  },

  getCountryPromotion: async (countryId: string): Promise<CountryPromotion> => {
    const res = await apiClient.get<ApiEnvelope<CountryPromotion>>(
      `/promos/banners/countries/${encodeURIComponent(countryId)}`,
    );
    const country = unwrapEnvelope(res, "Failed to load country promotion");
    return normalizeCountryPromotion(country);
  },

  createBanner: async (
    countryId: string,
    payload: CreateBannerPayload,
  ): Promise<PromoBanner> => {
    const res = await apiClient.post<ApiEnvelope<PromoBanner>>(
      `/promos/banners/countries/${encodeURIComponent(countryId)}`,
      payload,
    );
    return normalizeBanner(unwrapEnvelope(res, "Failed to create banner"));
  },

  updateBanner: async (
    _countryId: string,
    bannerId: string,
    payload: UpdateBannerPayload,
  ): Promise<PromoBanner> => {
    const res = await apiClient.patch<ApiEnvelope<PromoBanner>>(
      `/promos/banners/${encodeURIComponent(bannerId)}`,
      payload,
    );
    return normalizeBanner(unwrapEnvelope(res, "Failed to update banner"));
  },

  deleteBanner: async (
    _countryId: string,
    bannerId: string,
  ): Promise<{ id: string }> => {
    const res = await apiClient.delete<ApiEnvelope<{ id: string }>>(
      `/promos/banners/${encodeURIComponent(bannerId)}`,
    );
    return unwrapEnvelope(res, "Failed to delete banner");
  },

  reorderBanners: async (
    countryId: string,
    orderedIds: string[],
  ): Promise<PromoBanner[]> => {
    const res = await apiClient.patch<ApiEnvelope<PromoBanner[]>>(
      `/promos/banners/countries/${encodeURIComponent(countryId)}/reorder`,
      { orderedIds },
    );
    const rows = unwrapEnvelope(res, "Failed to reorder banners");
    return (Array.isArray(rows) ? rows : []).map(normalizeBanner);
  },

  // Read-only catalog synced from customer app into `promo_banner_actions`
  getBannerConfig: async (): Promise<PromoBannerConfig> => {
    const res = await apiClient.get<ApiEnvelope<PromoBannerConfig>>(
      "/promos/banners/config",
    );
    const data = unwrapEnvelope(res, "Failed to load banner action catalog");
    if (!Array.isArray(data?.actions)) {
      throw new Error("Invalid banner action catalog payload");
    }
    return data;
  },
};
