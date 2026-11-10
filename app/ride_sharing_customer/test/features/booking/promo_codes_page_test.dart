import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ride_sharing_customer/features/booking/domain/entities/vehicle.dart';
import 'package:ride_sharing_customer/features/booking/domain/repositories/booking_repository.dart';
import 'package:ride_sharing_customer/features/booking/presentation/bloc/booking_bloc.dart';
import 'package:ride_sharing_customer/features/booking/presentation/pages/promo_codes_page.dart';
import 'package:ride_sharing_customer/injection_container.dart';

class _FakePromoBookingRepository implements BookingRepository {
  List<Map<String, dynamic>> availablePromos;

  _FakePromoBookingRepository(this.availablePromos);

  @override
  Future<List<Map<String, dynamic>>> getAvailablePromos({
    String? vehicleTypeId,
    String? cityId,
    String? countryId,
  }) async {
    return availablePromos;
  }

  @override
  Future<Map<String, dynamic>> getMyReferralInfo() async => {
        'referralCode': 'REF-DB999',
        'totalReferrals': 0,
        'totalEarnedMinor': 0,
      };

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

void main() {
  tearDown(() async {
    await sl.reset();
  });

  group('PromoCodesPage DB-only coupons', () {
    testWidgets(
      'does not render any static fallback coupons when database returns empty list',
      (tester) async {
        await sl.reset();
        final repo = _FakePromoBookingRepository([]);
        sl.registerSingleton<BookingRepository>(repo);

        await tester.pumpWidget(
          BlocProvider(
            create: (_) => BookingBloc(repo),
            child: const MaterialApp(
              home: PromoCodesPage(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('No active offers right now'), findsOneWidget);
        expect(find.text('WELCOME50'), findsNothing);
        expect(find.text('FLAT100'), findsNothing);
        expect(find.text('WEEKEND25'), findsNothing);
        expect(find.text('FESTIVE50'), findsNothing);
      },
    );

    testWidgets(
      'renders coupons returned dynamically from the database',
      (tester) async {
        await sl.reset();
        final repo = _FakePromoBookingRepository([
          {
            'id': 'promo-db-1',
            'code': 'DBSAVE40',
            'description': '40% off live from Postgres',
            'discountType': 'percentage',
            'discountValue': 40,
            'minFareMinor': 10000,
            'maxDiscountMinor': 12000,
            'isFirstRideOnly': false,
            'canApply': true,
            'alreadyApplied': false,
            'statusLabel': 'Available',
          },
        ]);
        sl.registerSingleton<BookingRepository>(repo);

        await tester.pumpWidget(
          BlocProvider(
            create: (_) => BookingBloc(repo),
            child: const MaterialApp(
              home: PromoCodesPage(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('No active offers right now'), findsNothing);
        expect(find.text('DBSAVE40'), findsOneWidget);
        expect(find.text('40% off live from Postgres'), findsOneWidget);
        expect(find.text('Active offer'), findsOneWidget);
        expect(find.text('WELCOME50'), findsNothing);
      },
    );
  });
}

