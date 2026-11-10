import { and, asc, count, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../config/db.js';
import { redis, REDIS_KEYS, scanKeys } from '../../config/redis.js';
import { env, isS3Configured } from '../../config/env.js';
import {
  countries,
  currencies,
  promoBannerActions,
  promoBanners,
  promos,
  users,
} from '../../../drizzle/schema/index.js';
import { keyToPublicPath, keyToPublicUrl, uploadBuffer } from '../../utils/storage.js';
import * as geoService from '../geo/geo.service.js';

export const ACTION_TARGET_MODES = [
  'ride_coupon',
  'wallet_coupon',
  'navigation',
  'external_url',
  'none',
];

export const NAVIGATION_MODES = ['push', 'go'];

export const ALLOWED_BANNER_UPLOAD_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

export const MAX_BANNER_IMAGE_BYTES = 5 * 1024 * 1024;
const ACTIVE_BANNERS_CACHE_TTL_SECONDS = 300;

const CURRENCY_SYMBOL_FALLBACK = {
  INR: '₹',
  CAD: '$',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED',
  AUD: 'A$',
  SGD: 'S$',
  JPY: '¥',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Extracts a backend storage key (e.g. `promo-banners/<uuid>.png`) when an admin
 * passes a URL previously returned by `/api/v1/promos/banners/upload` or S3 public URL.
 */
export function extractImageKeyFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const devMarker = '/dev-storage/';
  const devIdx = trimmed.indexOf(devMarker);
  if (devIdx !== -1) {
    const rawKey = trimmed.slice(devIdx + devMarker.length).split('?')[0].split('#')[0];
    return rawKey.replace(/^\/+/, '') || null;
  }

  if (env.S3_PUBLIC_URL) {
    const base = env.S3_PUBLIC_URL.replace(/\/$/, '') + '/';
    if (trimmed.startsWith(base)) {
      const rawKey = trimmed.slice(base.length).split('?')[0].split('#')[0];
      return rawKey.replace(/^\/+/, '') || null;
    }
  }

  return null;
}

function validateHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const createPayloadSchema = z.object({
  name: z.string().trim().min(2, 'Banner name must be at least 2 characters').max(120, 'Banner name must be 120 characters or less'),
  description: z.string().trim().min(2, 'Description is required').max(200, 'Description must be 200 characters or less'),
  imageUrl: z.string().trim().min(1, 'Banner image URL is required').max(2048, 'Image URL is too long'),
  imageKey: z.string().trim().max(512).optional().nullable(),
  actionType: z.string().trim().min(1, 'Action is required').max(64, 'Action key must be 64 characters or less').default('none'),
  promoCode: z.string().trim().max(50, 'Promo code must be 50 characters or less').optional().nullable(),
  externalUrl: z.string().trim().max(2048, 'Destination URL is too long').optional().nullable(),
  isEnabled: z.boolean().optional(),
});

const updatePayloadSchema = z.object({
  name: z.string().trim().min(2, 'Banner name must be at least 2 characters').max(120, 'Banner name must be 120 characters or less').optional(),
  description: z.string().trim().min(2, 'Description is required').max(200, 'Description must be 200 characters or less').optional(),
  imageUrl: z.string().trim().min(1, 'Banner image URL is required').max(2048, 'Image URL is too long').optional(),
  imageKey: z.string().trim().max(512).optional().nullable(),
  actionType: z.string().trim().min(1, 'Action is required').max(64, 'Action key must be 64 characters or less').optional(),
  promoCode: z.string().trim().max(50, 'Promo code must be 50 characters or less').optional().nullable(),
  externalUrl: z.string().trim().max(2048, 'Destination URL is too long').optional().nullable(),
  isEnabled: z.boolean().optional(),
});

export function isCouponTargetMode(targetMode) {
  return targetMode === 'ride_coupon' || targetMode === 'wallet_coupon';
}

/**
 * Pure validation + normalization for banner create/update payloads against
 * the single read-only `promo_banner_actions` catalog defined by the customer app.
 * Clears mutually exclusive target columns whenever the resolved `targetMode` changes.
 */
export function validateAndNormalizeBannerInput(
  raw,
  { partial = false, existing = null, actions = [] } = {},
) {
  const schema = partial ? updatePayloadSchema : createPayloadSchema;
  const parsed = schema.safeParse(raw || {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues?.[0];
    throw { statusCode: 400, message: firstIssue?.message || 'Invalid banner payload' };
  }

  const input = parsed.data;
  const nextActionType = input.actionType ?? existing?.actionType ?? 'none';
  const actionByKey = new Map(actions.map((item) => [item.key, item]));

  const actionMeta = actionByKey.get(nextActionType);
  if (!actionMeta) {
    throw {
      statusCode: 400,
      message: `Unsupported actionType "${nextActionType}". Only app-defined actions in promo_banner_actions are allowed.`,
    };
  }
  if (!actionMeta.isActive && (!existing || existing.actionType !== nextActionType)) {
    throw {
      statusCode: 400,
      message: `Action "${actionMeta.label}" is currently disabled.`,
    };
  }

  const rawPromoCode = input.promoCode !== undefined
    ? input.promoCode
    : existing?.promoCode;
  const rawExternalUrl = input.externalUrl !== undefined
    ? input.externalUrl
    : existing?.externalUrl;

  let promoCode = null;
  let externalUrl = null;

  const targetMode = actionMeta.targetMode || 'none';
  if (isCouponTargetMode(targetMode)) {
    const cleaned = String(rawPromoCode || '').trim().toUpperCase();
    if (!cleaned) {
      throw {
        statusCode: 400,
        message: targetMode === 'wallet_coupon'
          ? 'A wallet top-up coupon code is required for this action'
          : 'A ride coupon code is required for this action',
      };
    }
    promoCode = cleaned;
  } else if (targetMode === 'external_url') {
    const cleanedUrl = String(rawExternalUrl || '').trim();
    if (!cleanedUrl || !validateHttpUrl(cleanedUrl)) {
      throw { statusCode: 400, message: 'externalUrl must be a valid http:// or https:// URL' };
    }
    externalUrl = cleanedUrl;
  }

  const normalized = {};
  if (!partial || input.name !== undefined) normalized.name = input.name;
  if (!partial || input.description !== undefined) normalized.description = input.description;

  if (!partial || input.imageUrl !== undefined || input.imageKey !== undefined) {
    const nextUrl = input.imageUrl !== undefined ? input.imageUrl : existing?.imageUrl;
    if (!nextUrl) {
      throw { statusCode: 400, message: 'Banner imageUrl is required' };
    }
    if (nextUrl.startsWith('data:')) {
      throw { statusCode: 400, message: 'Upload banner images via /api/v1/promos/banners/upload instead of raw data URLs' };
    }
    const inferredKey = extractImageKeyFromUrl(nextUrl);
    const nextKey = input.imageKey !== undefined
      ? (input.imageKey || inferredKey || null)
      : (inferredKey || (input.imageUrl !== undefined ? null : existing?.imageKey ?? null));
    normalized.imageUrl = nextUrl;
    normalized.imageKey = nextKey;
  }

  if (!partial || input.actionType !== undefined || input.promoCode !== undefined || input.externalUrl !== undefined) {
    normalized.actionType = nextActionType;
    normalized.promoCode = promoCode;
    normalized.externalUrl = externalUrl;
  }

  if (!partial) {
    normalized.isEnabled = input.isEnabled ?? true;
  } else if (input.isEnabled !== undefined) {
    normalized.isEnabled = Boolean(input.isEnabled);
  }

  return normalized;
}

/**
 * Ensures coupon-based banners reference a real promo row in the `promos` table
 * with the matching `appliesTo` scope (`ride` vs `wallet_topup`) and country scope.
 */
async function assertBannerPromoCodeValid(promoCode, targetMode, countryId) {
  if (!isCouponTargetMode(targetMode) || !promoCode) return;

  const [promo] = await db
    .select()
    .from(promos)
    .where(eq(promos.code, promoCode))
    .limit(1);

  if (!promo) {
    throw {
      statusCode: 400,
      message: `Promo code "${promoCode}" was not found in the database. Create it under Promos first.`,
    };
  }
  if (!promo.isActive) {
    throw {
      statusCode: 400,
      message: `Promo code "${promoCode}" is currently inactive. Activate it or choose another coupon.`,
    };
  }
  if (promo.countryId && countryId && promo.countryId !== countryId) {
    throw {
      statusCode: 400,
      message: `Promo code "${promoCode}" belongs to a different country.`,
    };
  }

  const expectedAppliesTo = targetMode === 'wallet_coupon' ? 'wallet_topup' : 'ride';
  const actualAppliesTo = promo.appliesTo || 'ride';
  if (actualAppliesTo !== expectedAppliesTo) {
    throw {
      statusCode: 400,
      message: expectedAppliesTo === 'wallet_topup'
        ? `Promo code "${promoCode}" is for rides. Select a wallet top-up coupon (appliesTo=wallet_topup).`
        : `Promo code "${promoCode}" is for wallet top-ups. Select a ride coupon (appliesTo=ride).`,
    };
  }
}

export function serializeActionConfig(row, bannerCount = 0) {
  return {
    id: row.id,
    key: row.key,
    label: row.label,
    description: row.description ?? '',
    category: row.category ?? 'navigation',
    targetMode: row.targetMode ?? 'none',
    appRoute: row.appRoute ?? null,
    navigationMode: row.navigationMode ?? null,
    iconKey: row.iconKey ?? 'compass',
    sortOrder: Number(row.sortOrder ?? 1),
    isActive: Boolean(row.isActive),
    readOnly: true,
    bannerCount: Number(bannerCount || 0),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || new Date().toISOString()),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || new Date().toISOString()),
  };
}

export function serializeBanner(
  row,
  fallbackPosition = null,
  { actionByKey = null } = {},
) {
  const imageKey = row.imageKey || extractImageKeyFromUrl(row.imageUrl) || null;
  const imagePath = imageKey ? keyToPublicPath(imageKey) : null;
  const imageUrl = imageKey && isS3Configured
    ? keyToPublicUrl(imageKey)
    : (imageKey ? (keyToPublicUrl(imageKey) || row.imageUrl) : row.imageUrl);

  const actionMeta = actionByKey?.get?.(row.actionType) ?? null;

  return {
    id: row.id,
    countryId: row.countryId,
    name: row.name,
    description: row.description,
    imageKey,
    imagePath,
    imageUrl,
    actionType: row.actionType,
    actionLabel: actionMeta?.label ?? null,
    actionCategory: actionMeta?.category ?? null,
    actionTargetMode: actionMeta?.targetMode ?? null,
    navigationRoute: actionMeta?.appRoute ?? null,
    navigationMode: actionMeta?.navigationMode ?? null,
    actionIconKey: actionMeta?.iconKey ?? null,
    promoCode: row.promoCode ?? null,
    externalUrl: row.externalUrl ?? null,
    isEnabled: Boolean(row.isEnabled),
    position: Number(row.position ?? fallbackPosition ?? 1),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || new Date().toISOString()),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || new Date().toISOString()),
  };
}

async function loadPromoBannerCatalog() {
  const actions = await db
    .select()
    .from(promoBannerActions)
    .orderBy(asc(promoBannerActions.sortOrder), asc(promoBannerActions.createdAt));

  return {
    actions,
    actionByKey: new Map(actions.map((item) => [item.key, item])),
  };
}

export async function invalidateActiveBannersCache(countryId) {
  if (!countryId || !redis || redis.status !== 'ready') return;
  await redis.del(REDIS_KEYS.promoBannersActive(countryId)).catch(() => {});
}

export async function invalidateAllActiveBannersCache() {
  if (!redis || redis.status !== 'ready') return;
  try {
    const keys = await scanKeys('promo:banners:active:*');
    if (keys.length > 0) {
      await redis.del(...keys).catch(() => {});
    }
  } catch {
    // Redis optional for cache invalidation
  }
}

async function resolveCountry(countryIdOrIso, { activeOnly = false } = {}) {
  const clean = String(countryIdOrIso || '').trim();
  if (!clean) throw { statusCode: 404, message: 'Country not found' };

  const conditions = [];
  if (isUuid(clean)) {
    conditions.push(eq(countries.id, clean));
  } else {
    conditions.push(eq(countries.isoCode, clean.toUpperCase()));
  }
  if (activeOnly) {
    conditions.push(eq(countries.isActive, true));
  }

  const [country] = await db.select().from(countries).where(and(...conditions)).limit(1);
  if (!country) throw { statusCode: 404, message: 'Country not found' };
  return country;
}

async function getCurrencySymbolMap() {
  const symbolByCode = new Map(Object.entries(CURRENCY_SYMBOL_FALLBACK));
  try {
    const rows = await db.select().from(currencies).where(eq(currencies.isActive, true));
    for (const c of rows) {
      if (c.code && c.symbol) {
        symbolByCode.set(c.code.toUpperCase(), c.symbol);
      }
    }
  } catch {
    // Fallback map remains intact
  }
  return symbolByCode;
}

function toCountryPromotion(country, bannerRows, symbolByCode, catalog) {
  const currencyCode = (country.currencyCode || 'USD').toUpperCase();
  const currencySymbol = symbolByCode.get(currencyCode) || '$';
  const banners = bannerRows
    .slice()
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((b, idx) => serializeBanner(b, idx + 1, catalog));

  let latestUpdated = country.updatedAt ? new Date(country.updatedAt).getTime() : 0;
  for (const b of banners) {
    const t = new Date(b.updatedAt).getTime();
    if (t > latestUpdated) latestUpdated = t;
  }

  return {
    countryId: country.id,
    countryName: country.name,
    isoCode: (country.isoCode || '').toUpperCase(),
    currencyCode,
    currencySymbol,
    carouselCount: 1,
    banners,
    updatedAt: latestUpdated ? new Date(latestUpdated).toISOString() : new Date().toISOString(),
  };
}

// ── Read-Only App-Defined Banner Actions & Navigation Catalog ─────────────────

export async function getBannerConfig() {
  const [catalog, actionCountsRows] = await Promise.all([
    loadPromoBannerCatalog(),
    db
      .select({ key: promoBanners.actionType, total: count() })
      .from(promoBanners)
      .groupBy(promoBanners.actionType),
  ]);

  const actionCountMap = new Map(
    actionCountsRows.map((row) => [row.key, Number(row.total || 0)]),
  );

  return {
    readOnly: true,
    actions: catalog.actions.map((row) =>
      serializeActionConfig(row, actionCountMap.get(row.key) ?? 0),
    ),
  };
}

// ── Banners CRUD & Image Upload ──────────────────────────────────────────────

export async function uploadBannerImageFile({ mimetype, buffer }) {
  const mime = String(mimetype || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_BANNER_UPLOAD_MIMES.has(mime)) {
    throw {
      statusCode: 400,
      message: 'Unsupported image type. Allowed types: PNG, JPG, WebP, or SVG.',
    };
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw { statusCode: 400, message: 'Uploaded image file is empty' };
  }
  if (buffer.length > MAX_BANNER_IMAGE_BYTES) {
    throw { statusCode: 400, message: 'Image size must be 5 MB or smaller' };
  }

  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  const result = await uploadBuffer('promo-banners', normalizedMime, buffer);
  return {
    imageKey: result.key,
    imagePath: result.path,
    imageUrl: result.url,
  };
}

export async function listCountryPromotions() {
  const [countryRows, allBannerRows, symbolByCode, catalog] = await Promise.all([
    db.select().from(countries).where(eq(countries.isActive, true)).orderBy(asc(countries.sortOrder), asc(countries.name)),
    db.select().from(promoBanners).orderBy(asc(promoBanners.position), asc(promoBanners.createdAt)),
    getCurrencySymbolMap(),
    loadPromoBannerCatalog(),
  ]);

  const byCountry = new Map();
  for (const b of allBannerRows) {
    const arr = byCountry.get(b.countryId) || [];
    arr.push(b);
    byCountry.set(b.countryId, arr);
  }

  return countryRows.map((country) =>
    toCountryPromotion(country, byCountry.get(country.id) || [], symbolByCode, catalog),
  );
}

export async function getCountryPromotion(countryIdOrIso) {
  const country = await resolveCountry(countryIdOrIso);
  const [bannerRows, symbolByCode, catalog] = await Promise.all([
    db.select()
      .from(promoBanners)
      .where(eq(promoBanners.countryId, country.id))
      .orderBy(asc(promoBanners.position), asc(promoBanners.createdAt)),
    getCurrencySymbolMap(),
    loadPromoBannerCatalog(),
  ]);

  return toCountryPromotion(country, bannerRows, symbolByCode, catalog);
}

export async function createBanner(countryIdOrIso, payload) {
  const [country, catalog] = await Promise.all([
    resolveCountry(countryIdOrIso),
    loadPromoBannerCatalog(),
  ]);
  const values = validateAndNormalizeBannerInput(payload, {
    partial: false,
    actions: catalog.actions,
  });

  const actionMeta = catalog.actionByKey.get(values.actionType);
  await assertBannerPromoCodeValid(values.promoCode, actionMeta?.targetMode, country.id);

  const created = await db.transaction(async (tx) => {
    const [{ maxPos }] = await tx
      .select({ maxPos: sql`COALESCE(MAX(${promoBanners.position}), 0)` })
      .from(promoBanners)
      .where(eq(promoBanners.countryId, country.id));

    const [inserted] = await tx
      .insert(promoBanners)
      .values({
        countryId: country.id,
        ...values,
        position: Number(maxPos || 0) + 1,
      })
      .returning();

    return inserted;
  });

  await invalidateActiveBannersCache(country.id);
  return serializeBanner(created, null, catalog);
}

export async function updateBanner(bannerId, payload, expectedCountryIdOrIso = null) {
  if (!isUuid(bannerId)) throw { statusCode: 404, message: 'Banner not found' };

  const [existingRows, catalog] = await Promise.all([
    db.select().from(promoBanners).where(eq(promoBanners.id, bannerId)).limit(1),
    loadPromoBannerCatalog(),
  ]);
  const [existing] = existingRows;
  if (!existing) throw { statusCode: 404, message: 'Banner not found' };

  if (expectedCountryIdOrIso) {
    const country = await resolveCountry(expectedCountryIdOrIso);
    if (existing.countryId !== country.id) {
      throw { statusCode: 404, message: 'Banner not found for this country' };
    }
  }

  const patch = validateAndNormalizeBannerInput(payload, {
    partial: true,
    existing,
    actions: catalog.actions,
  });

  if (patch.actionType !== undefined || patch.promoCode !== undefined) {
    const effectiveActionKey = patch.actionType ?? existing.actionType;
    const actionMeta = catalog.actionByKey.get(effectiveActionKey);
    const effectivePromoCode = patch.promoCode !== undefined ? patch.promoCode : existing.promoCode;
    await assertBannerPromoCodeValid(effectivePromoCode, actionMeta?.targetMode, existing.countryId);
  }

  patch.updatedAt = new Date();

  const [updated] = await db
    .update(promoBanners)
    .set(patch)
    .where(eq(promoBanners.id, bannerId))
    .returning();

  await invalidateActiveBannersCache(existing.countryId);
  return serializeBanner(updated, null, catalog);
}

export async function reorderBanners(countryIdOrIso, orderedIds) {
  const [country, catalog] = await Promise.all([
    resolveCountry(countryIdOrIso),
    loadPromoBannerCatalog(),
  ]);
  if (!Array.isArray(orderedIds)) {
    throw { statusCode: 400, message: 'orderedIds must be an array of banner IDs' };
  }

  const reorderedRows = await db.transaction(async (tx) => {
    const currentRows = await tx
      .select()
      .from(promoBanners)
      .where(eq(promoBanners.countryId, country.id))
      .orderBy(asc(promoBanners.position), asc(promoBanners.createdAt));

    const byId = new Map(currentRows.map((row) => [row.id, row]));
    const ordered = [];

    for (const rawId of orderedIds) {
      const id = String(rawId || '').trim();
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      ordered.push(remaining);
    }

    const now = new Date();
    const updatedRows = [];
    for (let idx = 0; idx < ordered.length; idx += 1) {
      const nextPosition = idx + 1;
      const row = ordered[idx];
      if (Number(row.position) !== nextPosition) {
        const [updated] = await tx
          .update(promoBanners)
          .set({ position: nextPosition, updatedAt: now })
          .where(eq(promoBanners.id, row.id))
          .returning();
        updatedRows.push(updated);
      } else {
        updatedRows.push(row);
      }
    }

    return updatedRows;
  });

  await invalidateActiveBannersCache(country.id);
  return reorderedRows.map((row, idx) => serializeBanner(row, idx + 1, catalog));
}

export async function deleteBanner(bannerId, expectedCountryIdOrIso = null) {
  if (!isUuid(bannerId)) throw { statusCode: 404, message: 'Banner not found' };

  let expectedCountryId = null;
  if (expectedCountryIdOrIso) {
    const country = await resolveCountry(expectedCountryIdOrIso);
    expectedCountryId = country.id;
  }

  const deleted = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(promoBanners).where(eq(promoBanners.id, bannerId)).limit(1);
    if (!existing) throw { statusCode: 404, message: 'Banner not found' };
    if (expectedCountryId && existing.countryId !== expectedCountryId) {
      throw { statusCode: 404, message: 'Banner not found for this country' };
    }

    const [removed] = await tx.delete(promoBanners).where(eq(promoBanners.id, bannerId)).returning();
    if (!removed) throw { statusCode: 404, message: 'Banner not found' };

    const remaining = await tx
      .select()
      .from(promoBanners)
      .where(eq(promoBanners.countryId, removed.countryId))
      .orderBy(asc(promoBanners.position), asc(promoBanners.createdAt));

    const now = new Date();
    for (let idx = 0; idx < remaining.length; idx += 1) {
      const nextPosition = idx + 1;
      if (Number(remaining[idx].position) !== nextPosition) {
        await tx
          .update(promoBanners)
          .set({ position: nextPosition, updatedAt: now })
          .where(eq(promoBanners.id, remaining[idx].id));
      }
    }

    return removed;
  });

  await invalidateActiveBannersCache(deleted.countryId);
  return { id: deleted.id, countryId: deleted.countryId };
}

async function resolveTargetCountryForRider(userId, { countryId, countryCode } = {}) {
  if (userId && isUuid(userId)) {
    const [user] = await db.select({ countryId: users.countryId }).from(users).where(eq(users.id, userId)).limit(1);
    if (user?.countryId) {
      const [userCountry] = await db
        .select()
        .from(countries)
        .where(and(eq(countries.id, user.countryId), eq(countries.isActive, true)))
        .limit(1);
      if (userCountry) return userCountry;
    }
  }

  if (countryId && isUuid(countryId)) {
    const [c] = await db
      .select()
      .from(countries)
      .where(and(eq(countries.id, countryId), eq(countries.isActive, true)))
      .limit(1);
    if (c) return c;
  }

  if (countryCode && typeof countryCode === 'string') {
    const [c] = await db
      .select()
      .from(countries)
      .where(and(eq(countries.isoCode, countryCode.trim().toUpperCase()), eq(countries.isActive, true)))
      .limit(1);
    if (c) return c;
  }

  return geoService.getDefaultCountry();
}

export async function listActiveBannersForRider(userId, { countryId = null, countryCode = null } = {}) {
  const country = await resolveTargetCountryForRider(userId, { countryId, countryCode });
  const cacheKey = REDIS_KEYS.promoBannersActive(country.id);

  if (redis && redis.status === 'ready') {
    try {
      const cachedRaw = await redis.get(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Array.isArray(cached.banners)) {
          return cached;
        }
      }
    } catch {
      // Cache read failure falls through to Postgres
    }
  }

  const [bannerRows, symbolByCode, catalog] = await Promise.all([
    db.select()
      .from(promoBanners)
      .where(and(eq(promoBanners.countryId, country.id), eq(promoBanners.isEnabled, true)))
      .orderBy(asc(promoBanners.position), asc(promoBanners.createdAt)),
    getCurrencySymbolMap(),
    loadPromoBannerCatalog(),
  ]);

  const promoCodes = Array.from(
    new Set(
      bannerRows
        .filter((b) => {
          const mode = catalog.actionByKey.get(b.actionType)?.targetMode;
          return isCouponTargetMode(mode) && b.promoCode;
        })
        .map((b) => String(b.promoCode).trim().toUpperCase())
        .filter(Boolean),
    ),
  );

  const promoByCode = new Map();
  if (promoCodes.length > 0) {
    const now = new Date();
    const matchingPromos = await db
      .select()
      .from(promos)
      .where(
        and(
          inArray(promos.code, promoCodes),
          eq(promos.isActive, true),
          or(isNull(promos.countryId), eq(promos.countryId, country.id)),
          or(isNull(promos.validFrom), lte(promos.validFrom, now)),
          or(isNull(promos.validUntil), gte(promos.validUntil, now)),
        ),
      );
    for (const p of matchingPromos) {
      promoByCode.set(p.code.toUpperCase(), {
        id: p.id,
        code: p.code,
        description: p.description,
        appliesTo: p.appliesTo || 'ride',
        discountType: p.discountType,
        discountValue: p.discountValue,
        maxDiscountMinor: p.maxDiscountMinor ?? null,
        minFareMinor: p.minFareMinor ?? 0,
      });
    }
  }

  const currencyCode = (country.currencyCode || 'USD').toUpperCase();
  const payload = {
    country: {
      id: country.id,
      name: country.name,
      isoCode: (country.isoCode || '').toUpperCase(),
      currencyCode,
      currencySymbol: symbolByCode.get(currencyCode) || '$',
    },
    banners: bannerRows.map((row, idx) => {
      const serialized = serializeBanner(row, idx + 1, catalog);
      const promoSummary = serialized.promoCode
        ? promoByCode.get(serialized.promoCode.toUpperCase()) || null
        : null;
      return {
        ...serialized,
        promoSummary,
        promoAppliesTo: promoSummary?.appliesTo ?? null,
      };
    }),
  };

  if (redis && redis.status === 'ready') {
    await redis
      .setex(cacheKey, ACTIVE_BANNERS_CACHE_TTL_SECONDS, JSON.stringify(payload))
      .catch(() => {});
  }

  return payload;
}
