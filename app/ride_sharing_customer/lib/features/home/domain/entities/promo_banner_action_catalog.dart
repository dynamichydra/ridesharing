import 'package:equatable/equatable.dart';

class PromoBannerActionSpec extends Equatable {
  final String key;
  final String label;
  final String description;
  final String category; // 'coupon' | 'navigation' | 'external' | 'none'
  final String
  targetMode; // 'ride_coupon' | 'wallet_coupon' | 'navigation' | 'external_url' | 'none'
  final String? appRoute;
  final String? navigationMode; // 'push' | 'go' | null
  final String iconKey;
  final int sortOrder;

  const PromoBannerActionSpec({
    required this.key,
    required this.label,
    required this.description,
    required this.category,
    required this.targetMode,
    this.appRoute,
    this.navigationMode,
    required this.iconKey,
    required this.sortOrder,
  });

  @override
  List<Object?> get props => [
    key,
    label,
    description,
    category,
    targetMode,
    appRoute,
    navigationMode,
    iconKey,
    sortOrder,
  ];
}

/// Canonical banner action & navigation catalog owned by the customer app.
/// Mirrors the single read-only `promo_banner_actions` database table so tap
/// resolution works both online and from offline banner cache.
class PromoBannerActionCatalog {
  const PromoBannerActionCatalog._();

  static const List<PromoBannerActionSpec> all = [
    PromoBannerActionSpec(
      key: 'apply_ride_coupon',
      label: 'Apply Ride Coupon & Search Ride',
      description:
          'Opens the Ride Search page with the selected ride coupon automatically applied',
      category: 'coupon',
      targetMode: 'ride_coupon',
      appRoute: '/select-location',
      navigationMode: 'push',
      iconKey: 'ticket',
      sortOrder: 1,
    ),
    PromoBannerActionSpec(
      key: 'apply_wallet_coupon',
      label: 'Apply Wallet Coupon & Add Money',
      description:
          'Opens the Add Money page with the selected wallet top-up coupon pre-applied',
      category: 'coupon',
      targetMode: 'wallet_coupon',
      appRoute: '/add-funds',
      navigationMode: 'push',
      iconKey: 'wallet',
      sortOrder: 2,
    ),
    PromoBannerActionSpec(
      key: 'navigate_bike_booking',
      label: 'Bike Booking',
      description: 'Opens Ride Search pre-selected for bike rides',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/select-location?vehicle=bike',
      navigationMode: 'push',
      iconKey: 'bike',
      sortOrder: 3,
    ),
    PromoBannerActionSpec(
      key: 'navigate_ride_booking',
      label: 'Ride Booking',
      description: 'Opens Ride Search destination and vehicle booking flow',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/select-location',
      navigationMode: 'push',
      iconKey: 'car',
      sortOrder: 4,
    ),
    PromoBannerActionSpec(
      key: 'navigate_offers',
      label: 'Offers & Coupons',
      description: 'Opens available promos and coupons from the database',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/promo-codes',
      navigationMode: 'push',
      iconKey: 'tag',
      sortOrder: 5,
    ),
    PromoBannerActionSpec(
      key: 'navigate_referral',
      label: 'Refer & Earn',
      description: 'Opens the referral code and Invite Friends section',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/promo-codes?section=referral',
      navigationMode: 'push',
      iconKey: 'gift',
      sortOrder: 6,
    ),
    PromoBannerActionSpec(
      key: 'navigate_wallet',
      label: 'Ryva Wallet',
      description: 'Switches to the Ryva Wallet tab',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/wallet',
      navigationMode: 'go',
      iconKey: 'wallet',
      sortOrder: 7,
    ),
    PromoBannerActionSpec(
      key: 'navigate_add_funds',
      label: 'Add Money to Wallet',
      description: 'Opens the Add Money screen inside Wallet',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/add-funds',
      navigationMode: 'push',
      iconKey: 'wallet',
      sortOrder: 8,
    ),
    PromoBannerActionSpec(
      key: 'navigate_saved_places',
      label: 'Saved Places',
      description: 'Opens saved Home, Work, and favorite places',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/saved-places',
      navigationMode: 'push',
      iconKey: 'bookmark',
      sortOrder: 9,
    ),
    PromoBannerActionSpec(
      key: 'navigate_subscription',
      label: 'Ryva Pass & Plans',
      description: 'Opens rider subscription plans screen',
      category: 'navigation',
      targetMode: 'navigation',
      appRoute: '/subscription',
      navigationMode: 'push',
      iconKey: 'credit-card',
      sortOrder: 10,
    ),
    PromoBannerActionSpec(
      key: 'open_url',
      label: 'Open External URL',
      description: 'Opens an external campaign or web landing page',
      category: 'external',
      targetMode: 'external_url',
      appRoute: null,
      navigationMode: null,
      iconKey: 'link',
      sortOrder: 11,
    ),
    PromoBannerActionSpec(
      key: 'none',
      label: 'No Action (Display Only)',
      description: 'Displays the banner in the carousel without tap navigation',
      category: 'none',
      targetMode: 'none',
      appRoute: null,
      navigationMode: null,
      iconKey: 'eye',
      sortOrder: 12,
    ),
  ];

  static final Map<String, PromoBannerActionSpec> byKey = {
    for (final item in all) item.key: item,
  };

  static PromoBannerActionSpec? findByKey(String? actionKey) {
    final clean = actionKey?.trim();
    if (clean == null || clean.isEmpty) return null;
    return byKey[clean];
  }

  static String resolveTargetMode({
    required String actionType,
    String? actionTargetMode,
    String? promoAppliesTo,
  }) {
    final explicit = actionTargetMode?.trim().toLowerCase();
    switch (explicit) {
      case 'ride_coupon':
      case 'wallet_coupon':
      case 'navigation':
      case 'external_url':
      case 'none':
        return explicit!;
      case 'promo_code':
        return promoAppliesTo == 'wallet_topup'
            ? 'wallet_coupon'
            : 'ride_coupon';
    }

    final spec = findByKey(actionType);
    if (spec != null) {
      return spec.targetMode;
    }

    // Legacy offline-cache fallback
    switch (actionType) {
      case 'apply_promo_code':
        return promoAppliesTo == 'wallet_topup'
            ? 'wallet_coupon'
            : 'ride_coupon';
      case 'navigate_to_screen':
        return 'navigation';
      case 'open_url':
        return 'external_url';
      case 'none':
      default:
        return 'none';
    }
  }

  static String? resolveRoute({
    required String actionType,
    String? navigationRoute,
  }) {
    final explicit = navigationRoute?.trim();
    if (explicit != null && explicit.startsWith('/')) {
      return explicit;
    }
    return findByKey(actionType)?.appRoute;
  }

  static String resolveNavigationMode({
    required String actionType,
    String? navigationMode,
  }) {
    final explicit = navigationMode?.trim().toLowerCase();
    if (explicit == 'go' || explicit == 'push') {
      return explicit!;
    }
    return findByKey(actionType)?.navigationMode ?? 'push';
  }
}

