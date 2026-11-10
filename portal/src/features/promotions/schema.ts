import { z } from "zod";
import { resolveActionTargetMode } from "./constants";
import type { PromoBannerActionItem } from "./types";

export function buildBannerSchema(actions: PromoBannerActionItem[] = []) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Banner name must be at least 2 characters")
        .max(60, "Banner name must be 60 characters or less"),
      description: z
        .string()
        .trim()
        .min(2, "Description is required")
        .max(100, "Description must be 100 characters or less"),
      imageUrl: z
        .string()
        .trim()
        .min(1, "Please upload a banner image or choose a preset")
        .refine(
          (val) => !val.startsWith("data:"),
          "Wait for image upload to finish before saving",
        ),
      imageKey: z.string().optional().nullable(),
      actionType: z.string().trim().min(1, "Select a banner action"),
      promoCode: z.string().optional().nullable(),
      externalUrl: z.string().optional().nullable(),
      isEnabled: z.boolean().default(true),
    })
    .superRefine((data, ctx) => {
      const targetMode = resolveActionTargetMode(data.actionType, actions);

      if (targetMode === "ride_coupon" && !data.promoCode?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select an active ride coupon from the database",
          path: ["promoCode"],
        });
      }

      if (targetMode === "wallet_coupon" && !data.promoCode?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select an active wallet top-up coupon from the database",
          path: ["promoCode"],
        });
      }

      if (targetMode === "external_url") {
        const url = data.externalUrl?.trim() ?? "";
        if (!url) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a destination URL",
            path: ["externalUrl"],
          });
        } else {
          try {
            const parsed = new URL(url);
            if (!["http:", "https:"].includes(parsed.protocol)) {
              throw new Error("invalid protocol");
            }
          } catch {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Enter a valid http:// or https:// URL",
              path: ["externalUrl"],
            });
          }
        }
      }
    });
}

export const bannerSchema = buildBannerSchema([]);

export type BannerFormValues = z.infer<typeof bannerSchema>;

export const emptyBannerFormValues: BannerFormValues = {
  name: "",
  description: "",
  imageUrl: "",
  imageKey: null,
  actionType: "navigate_ride_booking",
  promoCode: "",
  externalUrl: "",
  isEnabled: true,
};
