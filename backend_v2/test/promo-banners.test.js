import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as promoBannerService from '../src/modules/promo/promo-banner.service.js';
import { APP_BANNER_ACTIONS } from '../src/modules/promo/promo-banner.seed.js';

const {
  ACTION_TARGET_MODES,
  extractImageKeyFromUrl,
  isCouponTargetMode,
  serializeActionConfig,
  serializeBanner,
  uploadBannerImageFile,
  validateAndNormalizeBannerInput,
} = promoBannerService;

const SAMPLE_ACTIONS = [
  ...APP_BANNER_ACTIONS,
  {
    key: 'archived_action',
    label: 'Archived Action',
    description: 'Disabled legacy action',
    category: 'none',
    targetMode: 'none',
    appRoute: null,
    navigationMode: null,
    iconKey: 'eye',
    sortOrder: 99,
    isActive: false,
  },
];

test('single-table promo_banner_actions exposes read-only catalog and removes legacy CRUD mutations', () => {
  assert.deepEqual(ACTION_TARGET_MODES, [
    'ride_coupon',
    'wallet_coupon',
    'navigation',
    'external_url',
    'none',
  ]);
  assert.equal('createBannerAction' in promoBannerService, false);
  assert.equal('updateBannerAction' in promoBannerService, false);
  assert.equal('deleteBannerAction' in promoBannerService, false);
  assert.equal('createNavigationDestination' in promoBannerService, false);
  assert.equal('updateNavigationDestination' in promoBannerService, false);
  assert.equal('deleteNavigationDestination' in promoBannerService, false);

  const rideCouponAction = APP_BANNER_ACTIONS.find((a) => a.key === 'apply_ride_coupon');
  const walletCouponAction = APP_BANNER_ACTIONS.find((a) => a.key === 'apply_wallet_coupon');
  assert.equal(rideCouponAction?.targetMode, 'ride_coupon');
  assert.equal(rideCouponAction?.appRoute, '/select-location');
  assert.equal(walletCouponAction?.targetMode, 'wallet_coupon');
  assert.equal(walletCouponAction?.appRoute, '/add-funds');

  const serializedAction = serializeActionConfig(rideCouponAction, 2);
  assert.equal(serializedAction.readOnly, true);
  assert.equal(serializedAction.category, 'coupon');
  assert.equal(serializedAction.bannerCount, 2);
  assert.equal(isCouponTargetMode('ride_coupon'), true);
  assert.equal(isCouponTargetMode('wallet_coupon'), true);
  assert.equal(isCouponTargetMode('navigation'), false);
});

test('validateAndNormalizeBannerInput validates navigation, ride_coupon, wallet_coupon, and strips stale fields', () => {
  const navResult = validateAndNormalizeBannerInput(
    {
      name: '  Bike Commute  ',
      description: '  Quick city bike rides.  ',
      imageUrl: 'http://localhost:3000/api/v1/dev-storage/promo-banners/abc-123.png',
      actionType: 'navigate_bike_booking',
      promoCode: 'LEFTOVER',
      externalUrl: 'https://stale.example.com',
    },
    { actions: SAMPLE_ACTIONS },
  );

  assert.equal(navResult.name, 'Bike Commute');
  assert.equal(navResult.description, 'Quick city bike rides.');
  assert.equal(navResult.actionType, 'navigate_bike_booking');
  assert.equal(navResult.promoCode, null);
  assert.equal(navResult.externalUrl, null);
  assert.equal(navResult.imageKey, 'promo-banners/abc-123.png');
  assert.equal(navResult.isEnabled, true);

  const rideCouponResult = validateAndNormalizeBannerInput(
    {
      name: 'First Ride Offer',
      description: 'Apply coupon directly on ride search',
      imageUrl: 'https://cdn.example.com/ride.png',
      actionType: 'apply_ride_coupon',
      promoCode: '  first50 ',
      externalUrl: 'https://ignored.example.com',
    },
    { actions: SAMPLE_ACTIONS },
  );
  assert.equal(rideCouponResult.actionType, 'apply_ride_coupon');
  assert.equal(rideCouponResult.promoCode, 'FIRST50');
  assert.equal(rideCouponResult.externalUrl, null);

  const walletCouponResult = validateAndNormalizeBannerInput(
    {
      name: 'Wallet Bonus',
      description: 'Add money and earn cashback',
      imageUrl: 'https://cdn.example.com/wallet.png',
      actionType: 'apply_wallet_coupon',
      promoCode: ' topup20 ',
    },
    { actions: SAMPLE_ACTIONS },
  );
  assert.equal(walletCouponResult.actionType, 'apply_wallet_coupon');
  assert.equal(walletCouponResult.promoCode, 'TOPUP20');
  assert.equal(walletCouponResult.externalUrl, null);
});

test('validateAndNormalizeBannerInput allows partial toggle on existing disabled action without error', () => {
  const existing = {
    name: 'Legacy Banner',
    description: 'Uses disabled action',
    imageUrl: 'http://localhost:3000/api/v1/dev-storage/promo-banners/wallet.png',
    imageKey: 'promo-banners/wallet.png',
    actionType: 'archived_action',
    promoCode: null,
    externalUrl: null,
    isEnabled: true,
  };

  const result = validateAndNormalizeBannerInput(
    { isEnabled: false },
    { partial: true, existing, actions: SAMPLE_ACTIONS },
  );
  assert.deepEqual(result, { isEnabled: false });
});

test('validateAndNormalizeBannerInput rejects unknown/disabled actions, missing coupon codes, bad URLs, and data URIs', () => {
  assert.throws(
    () =>
      validateAndNormalizeBannerInput(
        {
          name: 'Unknown Action',
          description: 'Not in single app catalog',
          imageUrl: 'https://cdn.example.com/a.png',
          actionType: 'unknown_action',
        },
        { actions: SAMPLE_ACTIONS },
      ),
    (err) => err.statusCode === 400 && /Unsupported actionType/i.test(err.message),
  );

  assert.throws(
    () =>
      validateAndNormalizeBannerInput(
        {
          name: 'Disabled Action',
          description: 'Should not allow newly picking archived action',
          imageUrl: 'https://cdn.example.com/a.png',
          actionType: 'archived_action',
        },
        { actions: SAMPLE_ACTIONS },
      ),
    (err) => err.statusCode === 400 && /disabled/i.test(err.message),
  );

  assert.throws(
    () =>
      validateAndNormalizeBannerInput(
        {
          name: 'Missing Wallet Code',
          description: 'Wallet coupon empty test',
          imageUrl: 'https://cdn.example.com/a.png',
          actionType: 'apply_wallet_coupon',
          promoCode: '   ',
        },
        { actions: SAMPLE_ACTIONS },
      ),
    (err) => err.statusCode === 400 && /wallet top-up coupon/i.test(err.message),
  );

  assert.throws(
    () =>
      validateAndNormalizeBannerInput(
        {
          name: 'Bad URL',
          description: 'Invalid scheme test',
          imageUrl: 'https://cdn.example.com/a.png',
          actionType: 'open_url',
          externalUrl: 'ftp://invalid.example.com',
        },
        { actions: SAMPLE_ACTIONS },
      ),
    (err) => err.statusCode === 400 && /http/i.test(err.message),
  );

  assert.throws(
    () =>
      validateAndNormalizeBannerInput(
        {
          name: 'Inline Data URI',
          description: 'Should reject inline data URIs',
          imageUrl: 'data:image/png;base64,AAAA',
          actionType: 'none',
        },
        { actions: SAMPLE_ACTIONS },
      ),
    (err) => err.statusCode === 400 && /upload/i.test(err.message),
  );
});

test('extractImageKeyFromUrl and serializeBanner expose single-table action route/icon metadata', () => {
  assert.equal(
    extractImageKeyFromUrl('http://localhost:3000/api/v1/dev-storage/promo-banners/slide-1.png?v=1'),
    'promo-banners/slide-1.png',
  );
  assert.equal(extractImageKeyFromUrl('https://cdn.example.com/banners/slide-1.png'), null);

  const actionByKey = new Map(SAMPLE_ACTIONS.map((a) => [a.key, a]));

  const rideCouponSerialized = serializeBanner(
    {
      id: 'b-1',
      countryId: 'c-in',
      name: 'India Promo',
      description: 'Save now',
      imageKey: 'promo-banners/slide-1.png',
      imageUrl: 'http://localhost:3000/api/v1/dev-storage/promo-banners/slide-1.png',
      actionType: 'apply_ride_coupon',
      promoCode: 'FIRST50',
      externalUrl: null,
      isEnabled: true,
      position: 1,
      createdAt: new Date('2026-11-10T00:00:00.000Z'),
      updatedAt: new Date('2026-11-10T00:00:00.000Z'),
    },
    null,
    { actionByKey },
  );

  assert.equal(rideCouponSerialized.imageKey, 'promo-banners/slide-1.png');
  assert.equal(rideCouponSerialized.imagePath, '/api/v1/dev-storage/promo-banners/slide-1.png');
  assert.equal(rideCouponSerialized.actionLabel, 'Apply Ride Coupon & Search Ride');
  assert.equal(rideCouponSerialized.actionCategory, 'coupon');
  assert.equal(rideCouponSerialized.actionTargetMode, 'ride_coupon');
  assert.equal(rideCouponSerialized.navigationRoute, '/select-location');
  assert.equal(rideCouponSerialized.navigationMode, 'push');
  assert.equal(rideCouponSerialized.actionIconKey, 'ticket');
  assert.equal('navigationDestination' in rideCouponSerialized, false);

  const externalSerialized = serializeBanner({
    id: 'b-2',
    countryId: 'c-ca',
    name: 'External CDN Promo',
    description: 'Canadian offer',
    imageKey: null,
    imageUrl: 'https://cdn.example.com/ca-banner.webp',
    actionType: 'none',
    promoCode: null,
    externalUrl: null,
    isEnabled: false,
    position: 2,
    createdAt: new Date('2026-11-10T00:00:00.000Z'),
    updatedAt: new Date('2026-11-10T00:00:00.000Z'),
  });

  assert.equal(externalSerialized.imageKey, null);
  assert.equal(externalSerialized.imagePath, null);
  assert.equal(externalSerialized.imageUrl, 'https://cdn.example.com/ca-banner.webp');
  assert.equal(externalSerialized.isEnabled, false);
});

test('uploadBannerImageFile rejects unsupported MIME types, empty buffers, and oversized files', async () => {
  await assert.rejects(
    () => uploadBannerImageFile({ mimetype: 'application/pdf', buffer: Buffer.from('123') }),
    (err) => err.statusCode === 400 && /Unsupported image type/i.test(err.message),
  );

  await assert.rejects(
    () => uploadBannerImageFile({ mimetype: 'image/png', buffer: Buffer.alloc(0) }),
    (err) => err.statusCode === 400 && /empty/i.test(err.message),
  );

  await assert.rejects(
    () => uploadBannerImageFile({ mimetype: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) }),
    (err) => err.statusCode === 400 && /5 MB/i.test(err.message),
  );
});
