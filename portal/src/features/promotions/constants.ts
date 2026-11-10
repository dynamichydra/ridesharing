import {
  Bell,
  Bike,
  Bookmark,
  Car,
  Compass,
  CreditCard,
  Eye,
  Gift,
  HelpCircle,
  History,
  Link as LinkIcon,
  MousePointerClick,
  Settings,
  Shield,
  Tag,
  TicketPercent,
  User,
  Wallet,
} from "lucide-react";
import { createElement, type ReactNode } from "react";
import bannerIndiaCover from "./assets/banner-india-cover.svg";
import bannerFirstRide from "./assets/banner-first-ride.svg";
import bannerReferEarn from "./assets/banner-refer-earn.svg";
import bannerSpecialCoupons from "./assets/banner-special-coupons.svg";
import bannerCanadaJourney from "./assets/banner-canada-journey.svg";
import bannerRideSmart from "./assets/banner-ride-smart.svg";
import type {
  ActionCategory,
  ActionTargetMode,
  BannerActionType,
  PromoBanner,
  PromoBannerActionItem,
  PromoBannerConfig,
} from "./types";

export const ACTION_TARGET_MODE_META: Record<
  ActionTargetMode,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  ride_coupon: {
    label: "Apply ride coupon",
    shortLabel: "Ride Coupon",
    description:
      "Opens Ride Search with the chosen ride coupon automatically applied",
  },
  wallet_coupon: {
    label: "Apply wallet coupon",
    shortLabel: "Wallet Coupon",
    description:
      "Opens Add Money to Wallet with the chosen top-up coupon pre-applied",
  },
  navigation: {
    label: "Navigate to app screen",
    shortLabel: "App Screen",
    description: "Opens a compiled screen inside the customer mobile app",
  },
  external_url: {
    label: "Open external URL",
    shortLabel: "External URL",
    description: "Opens an external http(s) link or campaign page",
  },
  none: {
    label: "Display only (No action)",
    shortLabel: "Display Only",
    description: "Displays the banner slide without tap navigation",
  },
};

export const ACTION_CATEGORY_LABELS: Record<ActionCategory, string> = {
  coupon: "Coupon Auto-Apply",
  navigation: "In-App Screen",
  external: "External Link",
  none: "Display Only",
};

export function renderActionIcon(
  iconKey?: string | null,
  targetMode?: ActionTargetMode | null,
  className = "h-4 w-4 text-muted-foreground",
): ReactNode {
  switch (iconKey) {
    case "ticket":
      return createElement(TicketPercent, { className });
    case "bike":
      return createElement(Bike, { className });
    case "car":
      return createElement(Car, { className });
    case "gift":
      return createElement(Gift, { className });
    case "tag":
      return createElement(Tag, { className });
    case "wallet":
      return createElement(Wallet, { className });
    case "bookmark":
      return createElement(Bookmark, { className });
    case "credit-card":
      return createElement(CreditCard, { className });
    case "link":
      return createElement(LinkIcon, { className });
    case "eye":
      return createElement(Eye, { className });
    case "bell":
      return createElement(Bell, { className });
    case "history":
      return createElement(History, { className });
    case "shield":
      return createElement(Shield, { className });
    case "help":
      return createElement(HelpCircle, { className });
    case "user":
      return createElement(User, { className });
    case "settings":
      return createElement(Settings, { className });
    case "compass":
      return createElement(Compass, { className });
    default:
      switch (targetMode) {
        case "ride_coupon":
          return createElement(TicketPercent, { className });
        case "wallet_coupon":
          return createElement(Wallet, { className });
        case "external_url":
          return createElement(LinkIcon, { className });
        case "navigation":
          return createElement(Compass, { className });
        case "none":
        default:
          return createElement(MousePointerClick, { className });
      }
  }
}

export const BANNER_PRESETS = [
  {
    id: "ride-smart",
    label: "Ride Smart",
    url: bannerRideSmart,
  },
  {
    id: "first-ride",
    label: "First Ride 50% OFF",
    url: bannerFirstRide,
  },
  {
    id: "refer-earn",
    label: "Refer & Earn",
    url: bannerReferEarn,
  },
  {
    id: "special-coupons",
    label: "Special Coupons",
    url: bannerSpecialCoupons,
  },
  {
    id: "canada-journey",
    label: "City Priority",
    url: bannerCanadaJourney,
  },
  {
    id: "india-cover",
    label: "Ride More Save More",
    url: bannerIndiaCover,
  },
] as const;

export const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  INR: "₹",
  CAD: "$",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED",
  AUD: "A$",
  SGD: "S$",
  JPY: "¥",
};

export function resolveActionTargetMode(
  actionType: BannerActionType,
  actions?: PromoBannerActionItem[],
  explicitMode?: ActionTargetMode | null,
): ActionTargetMode {
  if (explicitMode) return explicitMode;
  const match = actions?.find((item) => item.key === actionType);
  if (match) return match.targetMode;

  switch (actionType) {
    case "apply_ride_coupon":
      return "ride_coupon";
    case "apply_wallet_coupon":
      return "wallet_coupon";
    case "open_url":
      return "external_url";
    case "none":
      return "none";
    default:
      if (actionType.startsWith("navigate_")) return "navigation";
      return "none";
  }
}

export function getActionTypeLabel(
  actionType: BannerActionType,
  actions?: PromoBannerActionItem[],
  fallbackLabel?: string | null,
): string {
  if (fallbackLabel) return fallbackLabel;
  return (
    actions?.find((item) => item.key === actionType)?.label ??
    actionType.replace(/_/g, " ")
  );
}

export function getBannerTargetChip(
  banner: Pick<
    PromoBanner,
    | "actionType"
    | "actionLabel"
    | "actionTargetMode"
    | "navigationRoute"
    | "promoCode"
    | "externalUrl"
  >,
  config?: PromoBannerConfig,
): string {
  const mode = resolveActionTargetMode(
    banner.actionType,
    config?.actions,
    banner.actionTargetMode,
  );
  switch (mode) {
    case "ride_coupon":
      return banner.promoCode ? `Ride: ${banner.promoCode}` : "Ride Coupon";
    case "wallet_coupon":
      return banner.promoCode
        ? `Wallet: ${banner.promoCode}`
        : "Wallet Coupon";
    case "navigation":
      return getActionTypeLabel(
        banner.actionType,
        config?.actions,
        banner.actionLabel,
      );
    case "external_url": {
      if (!banner.externalUrl) return "External Link";
      try {
        return new URL(banner.externalUrl).hostname.replace(/^www\./, "");
      } catch {
        return "External Link";
      }
    }
    case "none":
    default:
      return "Display only";
  }
}

export function getBannerActionInfoText(
  values: {
    actionType: BannerActionType;
    actionLabel?: string | null;
    actionTargetMode?: ActionTargetMode | null;
    navigationRoute?: string | null;
    promoCode?: string | null;
    externalUrl?: string | null;
  },
  config?: PromoBannerConfig,
): string {
  const actionMeta = config?.actions?.find(
    (item) => item.key === values.actionType,
  );
  const mode = resolveActionTargetMode(
    values.actionType,
    config?.actions,
    values.actionTargetMode,
  );
  const cleanedCode = values.promoCode?.trim().toUpperCase();

  switch (mode) {
    case "ride_coupon":
      return cleanedCode
        ? `Tapping this banner opens the Ride Search page with coupon ${cleanedCode} automatically applied.`
        : "Select an active ride coupon from the database to apply on Ride Search when tapped.";
    case "wallet_coupon":
      return cleanedCode
        ? `Tapping this banner opens the Add Money page with wallet coupon ${cleanedCode} pre-applied.`
        : "Select an active wallet top-up coupon from the database to apply on Add Money when tapped.";
    case "navigation": {
      const label = getActionTypeLabel(
        values.actionType,
        config?.actions,
        values.actionLabel ?? actionMeta?.label,
      );
      const route = values.navigationRoute ?? actionMeta?.appRoute;
      return route
        ? `Tapping this banner opens ${label} (${route}) inside the customer app.`
        : `Tapping this banner opens the ${label} screen in the customer app.`;
    }
    case "external_url":
      return values.externalUrl?.trim()
        ? `Tapping this banner opens ${values.externalUrl.trim()} in the external browser.`
        : "Enter a destination URL to open when the banner is tapped.";
    case "none":
    default:
      return "This banner will display in the carousel without any tap navigation.";
  }
}

export const DEFAULT_SEED_DATA = {
  indiaCover: bannerIndiaCover,
  firstRide: bannerFirstRide,
  referEarn: bannerReferEarn,
  specialCoupons: bannerSpecialCoupons,
  canadaCover: bannerCanadaJourney,
  rideSmart: bannerRideSmart,
};
