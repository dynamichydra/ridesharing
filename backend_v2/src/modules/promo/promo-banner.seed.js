import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { count, eq, inArray, notInArray } from 'drizzle-orm';
import {
  countries,
  promoBannerActions,
  promoBanners,
  promos,
} from '../../../drizzle/schema/index.js';
import { isS3Configured, localStorageEnabled } from '../../config/env.js';
import { uploadBuffer } from '../../utils/storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEED_ASSETS_DIR = path.resolve(__dirname, '../../../assets/seed-banners');

/**
 * Canonical banner action & navigation catalog owned by the Flutter customer app
 * (`app/ride_sharing_customer/lib/features/home/domain/entities/promo_banner_action_catalog.dart`).
 * Stored in a single read-only database table (`promo_banner_actions`) and synced automatically
 * on server boot and database seeding.
 */
export const APP_BANNER_ACTIONS = [
  {
    key: 'apply_ride_coupon',
    label: 'Apply Ride Coupon & Search Ride',
    description: 'Opens the Ride Search page with the selected ride coupon automatically applied',
    category: 'coupon',
    targetMode: 'ride_coupon',
    appRoute: '/select-location',
    navigationMode: 'push',
    iconKey: 'ticket',
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'apply_wallet_coupon',
    label: 'Apply Wallet Coupon & Add Money',
    description: 'Opens the Add Money page with the selected wallet top-up coupon pre-applied',
    category: 'coupon',
    targetMode: 'wallet_coupon',
    appRoute: '/add-funds',
    navigationMode: 'push',
    iconKey: 'wallet',
    sortOrder: 2,
    isActive: true,
  },
  {
    key: 'navigate_bike_booking',
    label: 'Bike Booking',
    description: 'Opens Ride Search pre-selected for bike rides',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/select-location?vehicle=bike',
    navigationMode: 'push',
    iconKey: 'bike',
    sortOrder: 3,
    isActive: true,
  },
  {
    key: 'navigate_ride_booking',
    label: 'Ride Booking',
    description: 'Opens Ride Search destination and vehicle booking flow',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/select-location',
    navigationMode: 'push',
    iconKey: 'car',
    sortOrder: 4,
    isActive: true,
  },
  {
    key: 'navigate_offers',
    label: 'Offers & Coupons',
    description: 'Opens available promos and coupons from the database',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/promo-codes',
    navigationMode: 'push',
    iconKey: 'tag',
    sortOrder: 5,
    isActive: true,
  },
  {
    key: 'navigate_referral',
    label: 'Refer & Earn',
    description: 'Opens the referral code and Invite Friends section',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/promo-codes?section=referral',
    navigationMode: 'push',
    iconKey: 'gift',
    sortOrder: 6,
    isActive: true,
  },
  {
    key: 'navigate_wallet',
    label: 'Ryva Wallet',
    description: 'Switches to the Ryva Wallet tab',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/wallet',
    navigationMode: 'go',
    iconKey: 'wallet',
    sortOrder: 7,
    isActive: true,
  },
  {
    key: 'navigate_add_funds',
    label: 'Add Money to Wallet',
    description: 'Opens the Add Money screen inside Wallet',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/add-funds',
    navigationMode: 'push',
    iconKey: 'wallet',
    sortOrder: 8,
    isActive: true,
  },
  {
    key: 'navigate_saved_places',
    label: 'Saved Places',
    description: 'Opens saved Home, Work, and favorite places',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/saved-places',
    navigationMode: 'push',
    iconKey: 'bookmark',
    sortOrder: 9,
    isActive: true,
  },
  {
    key: 'navigate_subscription',
    label: 'Ryva Pass & Plans',
    description: 'Opens rider subscription plans screen',
    category: 'navigation',
    targetMode: 'navigation',
    appRoute: '/subscription',
    navigationMode: 'push',
    iconKey: 'credit-card',
    sortOrder: 10,
    isActive: true,
  },
  {
    key: 'open_url',
    label: 'Open External URL',
    description: 'Opens an external campaign or web landing page',
    category: 'external',
    targetMode: 'external_url',
    appRoute: null,
    navigationMode: null,
    iconKey: 'link',
    sortOrder: 11,
    isActive: true,
  },
  {
    key: 'none',
    label: 'No Action (Display Only)',
    description: 'Displays the banner in the carousel without tap navigation',
    category: 'none',
    targetMode: 'none',
    appRoute: null,
    navigationMode: null,
    iconKey: 'eye',
    sortOrder: 12,
    isActive: true,
  },
];

const CANONICAL_ACTION_KEYS = APP_BANNER_ACTIONS.map((item) => item.key);

/**
 * Idempotently synchronizes the customer-app-defined banner actions into the
 * single read-only `promo_banner_actions` database table.
 */
export async function syncAppBannerActions(dbClient, log = null) {
  const now = new Date();
  for (const action of APP_BANNER_ACTIONS) {
    await dbClient
      .insert(promoBannerActions)
      .values({
        key: action.key,
        label: action.label,
        description: action.description,
        category: action.category,
        targetMode: action.targetMode,
        appRoute: action.appRoute,
        navigationMode: action.navigationMode,
        iconKey: action.iconKey,
        sortOrder: action.sortOrder,
        isActive: action.isActive,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: promoBannerActions.key,
        set: {
          label: action.label,
          description: action.description,
          category: action.category,
          targetMode: action.targetMode,
          appRoute: action.appRoute,
          navigationMode: action.navigationMode,
          iconKey: action.iconKey,
          sortOrder: action.sortOrder,
          isActive: action.isActive,
          updatedAt: now,
        },
      });
  }

  // Safely prune unreferenced legacy keys if any exist from older schemas
  const referencedRows = await dbClient
    .selectDistinct({ actionType: promoBanners.actionType })
    .from(promoBanners);
  const protectedKeys = new Set([
    ...CANONICAL_ACTION_KEYS,
    ...referencedRows.map((row) => row.actionType).filter(Boolean),
  ]);

  const legacyRows = await dbClient
    .select({ id: promoBannerActions.id, key: promoBannerActions.key })
    .from(promoBannerActions)
    .where(notInArray(promoBannerActions.key, Array.from(protectedKeys)));

  if (legacyRows.length > 0) {
    await dbClient
      .delete(promoBannerActions)
      .where(inArray(promoBannerActions.id, legacyRows.map((r) => r.id)));
  }

  log?.ok?.(`${APP_BANNER_ACTIONS.length} app-defined banner actions synced`);
  return { syncedActions: APP_BANNER_ACTIONS.length };
}

export async function ensureStarterPromoConfig(dbClient, log = null) {
  return syncAppBannerActions(dbClient, log);
}

/**
 * Seeds starter promotional banners for active countries (`IN` and `CA`) when
 * `promo_banners` is completely empty. Safe to re-run against live databases.
 */
export async function ensureStarterPromoBanners(dbClient, log = null) {
  await ensureStarterPromoConfig(dbClient, log);

  const [{ total }] = await dbClient.select({ total: count() }).from(promoBanners);
  if (Number(total || 0) > 0) {
    log?.skip?.(`promo_banners already has ${total} row(s) — skipping starter banner seed`);
    return { seeded: 0, skipped: true };
  }

  if (!isS3Configured && !localStorageEnabled) {
    log?.skip?.('promo_banners seed skipped (neither S3 nor local storage is enabled)');
    return { seeded: 0, skipped: true };
  }

  const [india] = await dbClient.select().from(countries).where(eq(countries.isoCode, 'IN')).limit(1);
  const [canada] = await dbClient.select().from(countries).where(eq(countries.isoCode, 'CA')).limit(1);

  if (india?.id) {
    await dbClient.insert(promos).values({
      code: 'FIRST50',
      description: '50% off your first ride up to ₹150',
      discountType: 'percentage',
      discountValue: 50,
      maxDiscountMinor: 15000,
      minFareMinor: 5000,
      perUserLimit: 1,
      isFirstRideOnly: true,
      countryId: india.id,
      appliesTo: 'ride',
      isActive: true,
    }).onConflictDoNothing();
  }

  const definitions = [];
  if (india?.id) {
    definitions.push(
      {
        countryId: india.id,
        file: 'india-first-ride.png',
        mime: 'image/png',
        name: '50% OFF for New Users',
        description: 'Get 50% off on your first ride up to ₹150.',
        actionType: 'apply_ride_coupon',
        promoCode: 'FIRST50',
        externalUrl: null,
        position: 1,
      },
      {
        countryId: india.id,
        file: 'india-ride-more.png',
        mime: 'image/png',
        name: 'Ride More, Save More',
        description: 'Enjoy ₹100 OFF on your next 3 rides.',
        actionType: 'navigate_offers',
        promoCode: null,
        externalUrl: null,
        position: 2,
      },
      {
        countryId: india.id,
        file: 'india-refer-earn.png',
        mime: 'image/png',
        name: 'Refer and Earn',
        description: 'Invite friends and earn rewards when they ride.',
        actionType: 'navigate_referral',
        promoCode: null,
        externalUrl: null,
        position: 3,
      },
    );
  }

  if (canada?.id) {
    definitions.push(
      {
        countryId: canada.id,
        file: 'canada-journey.svg',
        mime: 'image/svg+xml',
        name: 'Your Journey, Our Priority',
        description: 'Enjoy seamless city rides across Canada.',
        actionType: 'navigate_ride_booking',
        promoCode: null,
        externalUrl: null,
        position: 1,
      },
      {
        countryId: canada.id,
        file: 'canada-ride-smart.svg',
        mime: 'image/svg+xml',
        name: 'Ride Smart, Go Further',
        description: 'Save more on daily commutes with Ryva offers.',
        actionType: 'navigate_offers',
        promoCode: null,
        externalUrl: null,
        position: 2,
      },
    );
  }

  if (definitions.length === 0) {
    log?.skip?.('No active IN/CA countries found for starter banners');
    return { seeded: 0, skipped: true };
  }

  const rows = [];
  for (const def of definitions) {
    const buffer = await fs.readFile(path.join(SEED_ASSETS_DIR, def.file));
    const uploaded = await uploadBuffer('promo-banners', def.mime, buffer);
    rows.push({
      countryId: def.countryId,
      name: def.name,
      description: def.description,
      imageKey: uploaded.key,
      imageUrl: uploaded.url,
      actionType: def.actionType,
      promoCode: def.promoCode,
      externalUrl: def.externalUrl,
      isEnabled: true,
      position: def.position,
    });
  }

  await dbClient.insert(promoBanners).values(rows);
  log?.ok?.(`${rows.length} starter promotional banners seeded (India & Canada)`);
  return { seeded: rows.length, skipped: false };
}
