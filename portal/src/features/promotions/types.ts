export type BannerActionType = string;

export type ActionCategory = "coupon" | "navigation" | "external" | "none";

export type ActionTargetMode =
  | "ride_coupon"
  | "wallet_coupon"
  | "navigation"
  | "external_url"
  | "none";

export type NavigationMode = "push" | "go";

export interface PromoBannerActionItem {
  id: string;
  key: string;
  label: string;
  description: string;
  category: ActionCategory;
  targetMode: ActionTargetMode;
  appRoute: string | null;
  navigationMode: NavigationMode | null;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  readOnly: boolean;
  bannerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PromoBannerConfig {
  readOnly: boolean;
  actions: PromoBannerActionItem[];
}

export interface PromoBanner {
  id: string;
  countryId: string;
  name: string;
  description: string;
  imageKey?: string | null;
  imagePath?: string | null;
  imageUrl: string;
  actionType: BannerActionType;
  actionLabel?: string | null;
  actionCategory?: ActionCategory | null;
  actionTargetMode?: ActionTargetMode | null;
  navigationRoute?: string | null;
  navigationMode?: NavigationMode | null;
  actionIconKey?: string | null;
  promoCode?: string | null;
  externalUrl?: string | null;
  isEnabled: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface UploadBannerImageResult {
  imageKey: string;
  imagePath: string | null;
  imageUrl: string;
}

export interface CountryPromotion {
  countryId: string;
  countryName: string;
  isoCode: string;
  currencyCode: string;
  currencySymbol: string;
  carouselCount: number;
  banners: PromoBanner[];
  updatedAt: string;
}

export interface CreateBannerPayload {
  name: string;
  description: string;
  imageUrl: string;
  imageKey?: string | null;
  actionType: BannerActionType;
  promoCode?: string | null;
  externalUrl?: string | null;
  isEnabled?: boolean;
}

export type UpdateBannerPayload = Partial<CreateBannerPayload>;
