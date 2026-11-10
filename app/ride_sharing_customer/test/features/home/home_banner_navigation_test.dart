import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:ride_sharing_customer/core/models/route_model.dart';
import 'package:ride_sharing_customer/features/booking/domain/entities/vehicle.dart';
import 'package:ride_sharing_customer/features/booking/domain/repositories/booking_repository.dart';
import 'package:ride_sharing_customer/features/booking/presentation/bloc/booking_bloc.dart';
import 'package:ride_sharing_customer/features/home/domain/entities/promo_banner_entity.dart';
import 'package:ride_sharing_customer/features/home/domain/repositories/home_repository.dart';
import 'package:ride_sharing_customer/features/home/presentation/bloc/home_bloc.dart';
import 'package:ride_sharing_customer/features/home/presentation/pages/home_page.dart';
import 'package:ride_sharing_customer/features/profile/domain/repositories/profile_repository.dart';
import 'package:ride_sharing_customer/features/profile/presentation/bloc/profile_bloc.dart';
import 'package:ride_sharing_customer/features/ride_tracking/domain/repositories/ride_tracking_repository.dart';
import 'package:ride_sharing_customer/features/ride_tracking/presentation/bloc/ride_tracking_bloc.dart';
import 'package:ride_sharing_customer/injection_container.dart';

class _StubHomeRepository implements HomeRepository {
  List<PromoBannerEntity> banners;

  _StubHomeRepository(this.banners);

  @override
  Future<LatLng> getCurrentLocation() async => const LatLng(22.5726, 88.3639);

  @override
  Future<List<Map<String, dynamic>>> getRecentRides() async => const [
        {'id': 'r1', 'dropAddress': 'Airport, Kolkata'},
      ];

  @override
  Future<List<Map<String, dynamic>>> getSavedPlaces() async => const [];

  @override
  Future<List<PromoBannerEntity>> getHomeBanners({String? countryCode}) async =>
      banners;

  @override
  Future<List<Map<String, dynamic>>> searchPlaces(String query) async => const [];
}

class _StubBookingRepository implements BookingRepository {
  @override
  Future<List<Map<String, dynamic>>> getAvailablePromos({
    String? vehicleTypeId,
    String? cityId,
    String? countryId,
  }) async =>
      [];

  @override
  Future<Map<String, dynamic>> getMyReferralInfo() async => {};

  @override
  Future<Map<String, dynamic>> applyReferralCode(String referralCode) async => {};

  @override
  Future<Map<String, dynamic>> validatePromo(
    String promoCode,
    double fare, {
    String? vehicleTypeId,
    String? cityId,
    String? countryId,
  }) async =>
      {};

  @override
  double calculateFare(double distanceMiles, Vehicle vehicle) => 0;

  @override
  Future<Map<String, dynamic>?> detectZone(double lat, double lng) async => null;

  @override
  Future<List<Map<String, dynamic>>> estimateAllFares({
    required double pickupLat,
    required double pickupLng,
    required double dropLat,
    required double dropLng,
    String? promoCode,
  }) async =>
      [];

  @override
  Future<List<Vehicle>> getVehicles() async => [];

  @override
  Future<Map<String, dynamic>> requestRide({
    required String vehicleTypeId,
    required double pickupLat,
    required double pickupLng,
    required String pickupAddress,
    required double dropLat,
    required double dropLng,
    required String dropAddress,
    String paymentMethod = 'cash',
    String? promoCode,
    Map<String, dynamic>? passenger,
    String? notes,
  }) async =>
      {};
}

class _StubProfileRepository implements ProfileRepository {
  @override
  Future<Map<String, dynamic>> addSavedPlace(Map<String, dynamic> place) async => {};

  @override
  Future<void> deleteSavedPlace(String id) async {}

  @override
  Future<List<Map<String, dynamic>>> getRideHistory() async => const [];

  @override
  Future<Map<String, dynamic>> getUserProfile() async => const {};

  @override
  Future<void> updatePaymentMethods(List<Map<String, dynamic>> methods) async {}

  @override
  Future<Map<String, dynamic>> updateSavedPlace(String id, Map<String, dynamic> place) async => {};

  @override
  Future<void> updateSavedPlaces(List<Map<String, dynamic>> places) async {}

  @override
  Future<void> updateUserProfile(String name, String email, String phone) async {}

  @override
  Future<String> uploadProfilePhoto(File imageFile) async => '';
}

class _StubRideTrackingRepository implements RideTrackingRepository {
  @override
  Future<void> cancelRide(String rideId, [String reason = '']) async {}

  @override
  Future<void> connectToRide(String rideId) async {}

  @override
  void disconnectFromRide() {}

  @override
  Future<List<LatLng>> fetchRoutePoints(
    LatLng start,
    LatLng end, {
    AppTravelMode travelMode = AppTravelMode.drive,
  }) async =>
      const [];

  @override
  Future<Map<String, dynamic>> getDriverDetails() async => const {};

  @override
  Future<Map<String, dynamic>?> getRideReceipt(String rideId) async => null;

  @override
  List<LatLng> getRoutePoints(LatLng start, LatLng end) => const [];

  @override
  Stream<Map<String, dynamic>> get onDriverArriving => const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onDriverAssigned => const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onDriverLocation => const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onRideCancelled => const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onRideCompleted => const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onRideStarted => const Stream.empty();

  @override
  Stream<String> get onSocketError => const Stream.empty();

  @override
  Future<bool> tipDriver(String rideId, double tipAmount) async => true;

  @override
  Future<bool> triggerSosAlert(String rideId, {double? lat, double? lng, String? reason}) async =>
      true;
}

void main() {
  tearDown(() async {
    await sl.reset();
  });

  Widget buildHarness({
    required HomeBloc homeBloc,
    required BookingBloc bookingBloc,
    required void Function(String route, Object? extra) onNavigate,
  }) {
    final router = GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(
          path: '/home',
          builder: (_, __) => const HomePage(),
        ),
        GoRoute(
          path: '/select-location',
          builder: (_, state) {
            onNavigate('/select-location', state.extra);
            return Scaffold(
              body: Text('RIDE_SEARCH:${bookingBloc.pendingPromoCode ?? ''}'),
            );
          },
        ),
        GoRoute(
          path: '/add-funds',
          builder: (_, state) {
            onNavigate('/add-funds', state.extra);
            final extra = state.extra as Map<String, dynamic>?;
            return Scaffold(
              body: Text('ADD_MONEY:${extra?['promoCode'] ?? ''}'),
            );
          },
        ),
      ],
    );

    return MultiBlocProvider(
      providers: [
        BlocProvider<HomeBloc>(create: (_) => homeBloc),
        BlocProvider<BookingBloc>(create: (_) => bookingBloc),
        BlocProvider<ProfileBloc>(
          create: (_) => ProfileBloc(_StubProfileRepository()),
        ),
        BlocProvider<RideTrackingBloc>(
          create: (_) => RideTrackingBloc(_StubRideTrackingRepository()),
        ),
      ],
      child: MaterialApp.router(
        routerConfig: router,
      ),
    );
  }

  group('HomePage banner tap actions', () {
    testWidgets(
      'apply_ride_coupon banner queues pending ride coupon and navigates to /select-location',
      (tester) async {
        await sl.reset();
        final homeRepo = _StubHomeRepository(const [
          PromoBannerEntity(
            id: 'banner-ride',
            name: '50% Off First Ride',
            description: 'Tap to ride with FIRST50',
            imageUrl: '',
            actionType: 'apply_ride_coupon',
            actionTargetMode: 'ride_coupon',
            navigationRoute: '/select-location',
            navigationMode: 'push',
            promoCode: 'FIRST50',
            promoAppliesTo: 'ride',
            position: 1,
          ),
        ]);
        final homeBloc = HomeBloc(homeRepo);
        final bookingBloc = BookingBloc(_StubBookingRepository());
        String? visitedRoute;

        await tester.pumpWidget(
          buildHarness(
            homeBloc: homeBloc,
            bookingBloc: bookingBloc,
            onNavigate: (route, _) => visitedRoute = route,
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.text('50% Off First Ride'), findsOneWidget);
        await tester.ensureVisible(find.text('50% Off First Ride'));
        await tester.tap(find.text('50% Off First Ride'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));
        await tester.pump(const Duration(seconds: 4));

        expect(visitedRoute, '/select-location');
        expect(bookingBloc.pendingPromoCode, 'FIRST50');
        expect(find.text('RIDE_SEARCH:FIRST50'), findsOneWidget);
      },
    );

    testWidgets(
      'apply_wallet_coupon banner navigates to /add-funds with promoCode extra pre-filled',
      (tester) async {
        await sl.reset();
        final homeRepo = _StubHomeRepository(const [
          PromoBannerEntity(
            id: 'banner-wallet',
            name: 'Get Extra Wallet Cash',
            description: 'Add money using WALLET100',
            imageUrl: '',
            actionType: 'apply_wallet_coupon',
            actionTargetMode: 'wallet_coupon',
            navigationRoute: '/add-funds',
            navigationMode: 'push',
            promoCode: 'WALLET100',
            promoAppliesTo: 'wallet_topup',
            position: 1,
          ),
        ]);
        final homeBloc = HomeBloc(homeRepo);
        final bookingBloc = BookingBloc(_StubBookingRepository());
        String? visitedRoute;
        Object? visitedExtra;

        await tester.pumpWidget(
          buildHarness(
            homeBloc: homeBloc,
            bookingBloc: bookingBloc,
            onNavigate: (route, extra) {
              visitedRoute = route;
              visitedExtra = extra;
            },
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.text('Get Extra Wallet Cash'), findsOneWidget);
        await tester.ensureVisible(find.text('Get Extra Wallet Cash'));
        await tester.tap(find.text('Get Extra Wallet Cash'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(visitedRoute, '/add-funds');
        expect(visitedExtra, {'promoCode': 'WALLET100'});
        expect(find.text('ADD_MONEY:WALLET100'), findsOneWidget);
      },
    );
  });
}
