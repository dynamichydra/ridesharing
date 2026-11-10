import 'package:bloc_test/bloc_test.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:ride_sharing_customer/features/home/domain/entities/promo_banner_entity.dart';
import 'package:ride_sharing_customer/features/home/domain/repositories/home_repository.dart';
import 'package:ride_sharing_customer/features/home/presentation/bloc/home_bloc.dart';

class _MockHomeRepository implements HomeRepository {
  bool shouldThrowOnBanners = false;
  List<PromoBannerEntity> banners = const [
    PromoBannerEntity(
      id: 'banner-1',
      countryId: 'country-in',
      name: 'First Ride 50% OFF',
      description: 'Use FIRST50 on your first ride',
      imageUrl: 'https://cdn.example.com/in-1.png',
      actionType: 'apply_ride_coupon',
      actionTargetMode: 'ride_coupon',
      navigationRoute: '/select-location',
      navigationMode: 'push',
      promoCode: 'FIRST50',
      promoAppliesTo: 'ride',
      position: 1,
    ),
  ];

  @override
  Future<LatLng> getCurrentLocation() async => const LatLng(22.5726, 88.3639);

  @override
  Future<List<Map<String, dynamic>>> getSavedPlaces() async => [
        {'id': 'place-1', 'name': 'Home', 'address': 'Salt Lake'},
      ];

  @override
  Future<List<Map<String, dynamic>>> getRecentRides() async => [
        {'id': 'ride-1', 'dropAddress': 'Park Street, Kolkata'},
      ];

  @override
  Future<List<Map<String, dynamic>>> searchPlaces(String query) async => [];

  @override
  Future<List<PromoBannerEntity>> getHomeBanners({String? countryCode}) async {
    if (shouldThrowOnBanners) {
      throw Exception('Network error');
    }
    return banners;
  }
}

void main() {
  late _MockHomeRepository repository;

  setUp(() {
    repository = _MockHomeRepository();
  });

  group('HomeBloc Promotions Tests', () {
    blocTest<HomeBloc, HomeState>(
      'loads promo banners alongside location, saved places, and recent rides',
      build: () => HomeBloc(repository),
      act: (bloc) => bloc.add(LoadHomeData()),
      expect: () => [
        HomeLoading(),
        isA<HomeLoaded>()
            .having((s) => s.promoBanners.length, 'promoBanners.length', 1)
            .having((s) => s.promoBanners.first.promoCode, 'promoCode', 'FIRST50')
            .having(
              (s) => s.promoBanners.first.effectiveTargetMode,
              'effectiveTargetMode',
              'ride_coupon',
            )
            .having((s) => s.savedPlaces.length, 'savedPlaces.length', 1)
            .having((s) => s.recentRides.length, 'recentRides.length', 1),
      ],
    );

    blocTest<HomeBloc, HomeState>(
      'isolates banner fetch failures so HomeLoaded still emits cleanly',
      build: () {
        repository.shouldThrowOnBanners = true;
        return HomeBloc(repository);
      },
      act: (bloc) => bloc.add(LoadHomeData()),
      expect: () => [
        HomeLoading(),
        isA<HomeLoaded>()
            .having((s) => s.promoBanners, 'promoBanners', isEmpty)
            .having((s) => s.savedPlaces.length, 'savedPlaces.length', 1),
      ],
    );

    blocTest<HomeBloc, HomeState>(
      'RefreshHomeBanners updates promoBanners while preserving existing HomeLoaded fields',
      build: () {
        repository.banners = const [
          PromoBannerEntity(
            id: 'banner-2',
            name: 'Ride Smart',
            description: 'Book bike rides in seconds',
            imageUrl: 'https://cdn.example.com/in-2.png',
            actionType: 'navigate_bike_booking',
            actionTargetMode: 'navigation',
            navigationRoute: '/select-location?vehicle=bike',
            navigationMode: 'push',
            position: 1,
          ),
        ];
        return HomeBloc(repository);
      },
      seed: () => const HomeLoaded(
        currentPosition: LatLng(22.5726, 88.3639),
        savedPlaces: [
          {'id': 'place-1', 'name': 'Home'},
        ],
        recentRides: [
          {'id': 'ride-1', 'dropAddress': 'Airport'},
        ],
        promoBanners: [],
      ),
      act: (bloc) => bloc.add(const RefreshHomeBanners(countryCode: 'IN')),
      expect: () => [
        isA<HomeLoaded>()
            .having((s) => s.promoBanners.length, 'promoBanners.length', 1)
            .having(
              (s) => s.promoBanners.first.actionType,
              'actionType',
              'navigate_bike_booking',
            )
            .having(
              (s) => s.promoBanners.first.effectiveRoute,
              'effectiveRoute',
              '/select-location?vehicle=bike',
            )
            .having((s) => s.savedPlaces.length, 'savedPlaces.length', 1)
            .having((s) => s.recentRides.length, 'recentRides.length', 1),
      ],
    );
  });
}
