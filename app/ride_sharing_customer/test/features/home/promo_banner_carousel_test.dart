import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ride_sharing_customer/features/home/data/models/promo_banner_model.dart';
import 'package:ride_sharing_customer/features/home/domain/entities/promo_banner_action_catalog.dart';
import 'package:ride_sharing_customer/features/home/domain/entities/promo_banner_entity.dart';
import 'package:ride_sharing_customer/features/home/presentation/widgets/promo_banner_carousel.dart';

void main() {
  group('PromoBannerActionCatalog', () {
    test('defines all 12 unique canonical app banner actions', () {
      expect(PromoBannerActionCatalog.all, hasLength(12));
      final keys = PromoBannerActionCatalog.all.map((a) => a.key).toSet();
      expect(keys, hasLength(12));
      expect(
        keys,
        containsAll([
          'apply_ride_coupon',
          'apply_wallet_coupon',
          'navigate_bike_booking',
          'navigate_ride_booking',
          'navigate_offers',
          'navigate_referral',
          'navigate_wallet',
          'navigate_add_funds',
          'navigate_saved_places',
          'navigate_subscription',
          'open_url',
          'none',
        ]),
      );
    });

    test('resolves coupon & navigation target modes and routes cleanly', () {
      expect(
        PromoBannerActionCatalog.resolveTargetMode(
          actionType: 'apply_ride_coupon',
        ),
        'ride_coupon',
      );
      expect(
        PromoBannerActionCatalog.resolveRoute(actionType: 'apply_ride_coupon'),
        '/select-location',
      );

      expect(
        PromoBannerActionCatalog.resolveTargetMode(
          actionType: 'apply_wallet_coupon',
        ),
        'wallet_coupon',
      );
      expect(
        PromoBannerActionCatalog.resolveRoute(
          actionType: 'apply_wallet_coupon',
        ),
        '/add-funds',
      );

      expect(
        PromoBannerActionCatalog.resolveTargetMode(
          actionType: 'navigate_bike_booking',
        ),
        'navigation',
      );
      expect(
        PromoBannerActionCatalog.resolveRoute(
          actionType: 'navigate_bike_booking',
        ),
        '/select-location?vehicle=bike',
      );
      expect(
        PromoBannerActionCatalog.resolveNavigationMode(
          actionType: 'navigate_wallet',
        ),
        'go',
      );
    });
  });

  group('PromoBannerModel URL & Entity logic', () {
    test('resolves relative imagePath against Android LAN apiBaseUrl', () {
      final url = PromoBannerModel.resolveBannerImageUrl(
        imageUrl: 'http://localhost:3000/api/v1/dev-storage/promo-banners/abc.png',
        imagePath: '/api/v1/dev-storage/promo-banners/abc.png',
        apiBaseUrl: 'http://10.138.85.125:3000',
      );
      expect(
        url,
        'http://10.138.85.125:3000/api/v1/dev-storage/promo-banners/abc.png',
      );
    });

    test('rewrites localhost imageUrl when imagePath is absent', () {
      final url = PromoBannerModel.resolveBannerImageUrl(
        imageUrl: 'http://localhost:3000/api/v1/dev-storage/promo-banners/ca.svg',
        imagePath: null,
        apiBaseUrl: 'http://10.0.2.2:3000',
      );
      expect(
        url,
        'http://10.0.2.2:3000/api/v1/dev-storage/promo-banners/ca.svg',
      );
    });

    test('preserves external CDN HTTPS URLs unchanged', () {
      final url = PromoBannerModel.resolveBannerImageUrl(
        imageUrl: 'https://cdn.example.com/banners/promo-1.webp',
        imagePath: null,
        apiBaseUrl: 'http://10.138.85.125:3000',
      );
      expect(url, 'https://cdn.example.com/banners/promo-1.webp');
    });

    test('fromJson parses single-table coupon banner metadata accurately', () {
      final model = PromoBannerModel.fromJson(
        const {
          'id': 'b1',
          'name': 'Bonus Cash',
          'description': 'Top up wallet',
          'imageUrl': 'https://cdn.example.com/topup.png',
          'actionType': 'apply_wallet_coupon',
          'actionCategory': 'coupon',
          'actionTargetMode': 'wallet_coupon',
          'navigationRoute': '/add-funds',
          'navigationMode': 'push',
          'actionIconKey': 'wallet',
          'promoCode': 'TOPUP20',
          'promoSummary': {
            'code': 'TOPUP20',
            'appliesTo': 'wallet_topup',
            'description': 'Extra 20% bonus',
          },
          'position': 2,
        },
        apiBaseUrl: 'http://localhost:3000',
      );

      expect(model.promoAppliesTo, 'wallet_topup');
      expect(model.promoDescription, 'Extra 20% bonus');
      expect(model.effectiveTargetMode, 'wallet_coupon');
      expect(model.effectiveRoute, '/add-funds');
      expect(model.effectiveNavigationMode, 'push');
      expect(model.actionIconKey, 'wallet');
      expect(model.position, 2);
      expect(model.isTappable, isTrue);
    });

    test('isTappable reflects single-table actionType & targetMode rules', () {
      const staticBanner = PromoBannerEntity(
        id: '1',
        name: 'Info',
        description: 'Static',
        imageUrl: '',
        actionType: 'none',
      );
      const navBanner = PromoBannerEntity(
        id: '2',
        name: 'Bike',
        description: 'Go',
        imageUrl: '',
        actionType: 'navigate_bike_booking',
      );
      const rideCouponBanner = PromoBannerEntity(
        id: '3',
        name: 'Ride Offer',
        description: 'Apply FIRST50',
        imageUrl: '',
        actionType: 'apply_ride_coupon',
        promoCode: 'FIRST50',
      );
      const missingCouponBanner = PromoBannerEntity(
        id: '4',
        name: 'Broken Coupon',
        description: 'No code',
        imageUrl: '',
        actionType: 'apply_ride_coupon',
      );
      const walletBanner = PromoBannerEntity(
        id: '5',
        name: 'Wallet Tab',
        description: 'Open wallet',
        imageUrl: '',
        actionType: 'navigate_wallet',
      );

      expect(staticBanner.isTappable, isFalse);
      expect(navBanner.effectiveTargetMode, 'navigation');
      expect(navBanner.effectiveRoute, '/select-location?vehicle=bike');
      expect(navBanner.isTappable, isTrue);

      expect(rideCouponBanner.effectiveTargetMode, 'ride_coupon');
      expect(rideCouponBanner.effectiveRoute, '/select-location');
      expect(rideCouponBanner.isTappable, isTrue);

      expect(missingCouponBanner.isTappable, isFalse);

      expect(walletBanner.effectiveTargetMode, 'navigation');
      expect(walletBanner.effectiveNavigationMode, 'go');
      expect(walletBanner.effectiveRoute, '/wallet');
      expect(walletBanner.isTappable, isTrue);
    });
  });

  group('PromoBannerCarousel Widget Tests', () {
    testWidgets('renders SizedBox.shrink when banners list is empty', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PromoBannerCarousel(
              banners: const [],
              onBannerTap: (_) {},
            ),
          ),
        ),
      );

      expect(find.byType(AspectRatio), findsNothing);
      expect(find.byType(PageView), findsNothing);
    });

    testWidgets('renders static card without PageView when banners length is 1', (tester) async {
      PromoBannerEntity? tapped;
      const singleBanner = PromoBannerEntity(
        id: 'b-single',
        name: 'Single Offer',
        description: 'Tap to redeem',
        imageUrl: '',
        actionType: 'navigate_offers',
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PromoBannerCarousel(
              banners: const [singleBanner],
              onBannerTap: (b) => tapped = b,
            ),
          ),
        ),
      );

      expect(find.byType(AspectRatio), findsOneWidget);
      expect(find.byType(PageView), findsNothing);
      expect(find.text('Single Offer'), findsOneWidget);

      await tester.tap(find.text('Single Offer'));
      await tester.pump();
      expect(tapped?.id, 'b-single');
    });

    testWidgets('does not invoke onBannerTap when actionType is none', (tester) async {
      bool wasTapped = false;
      const staticBanner = PromoBannerEntity(
        id: 'b-static',
        name: 'Announcement',
        description: 'Display only',
        imageUrl: '',
        actionType: 'none',
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PromoBannerCarousel(
              banners: const [staticBanner],
              onBannerTap: (_) => wasTapped = true,
            ),
          ),
        ),
      );

      await tester.tap(find.text('Announcement'));
      await tester.pump();
      expect(wasTapped, isFalse);
    });

    testWidgets('renders PageView and updates safely across 2 -> 0 transitions', (tester) async {
      final banners = [
        const PromoBannerEntity(
          id: 'b1',
          name: 'First',
          description: 'First desc',
          imageUrl: '',
          actionType: 'navigate_bike_booking',
          position: 1,
        ),
        const PromoBannerEntity(
          id: 'b2',
          name: 'Second',
          description: 'Second desc',
          imageUrl: '',
          actionType: 'apply_ride_coupon',
          promoCode: 'FIRST50',
          position: 2,
        ),
      ];

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PromoBannerCarousel(
              banners: banners,
              onBannerTap: (_) {},
              autoSlideInterval: const Duration(hours: 1),
            ),
          ),
        ),
      );

      expect(find.byType(PageView), findsOneWidget);
      expect(find.byType(AnimatedContainer), findsNWidgets(2));
      expect(find.text('First'), findsOneWidget);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PromoBannerCarousel(
              banners: const [],
              onBannerTap: (_) {},
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(PageView), findsNothing);
      expect(find.byType(AspectRatio), findsNothing);
    });
  });
}
