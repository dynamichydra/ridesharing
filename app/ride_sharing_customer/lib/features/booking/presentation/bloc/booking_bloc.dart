 import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../../../injection_container.dart';
import '../../../../core/services/storage_service.dart';
import '../../../../core/session/rider_session_service.dart';
import '../../../../core/utils/location_helper.dart';
import '../../../../core/constants/constants.dart';
import '../../domain/entities/vehicle.dart';
import '../../domain/entities/passenger_info.dart';
import '../../data/datasources/booking_datasource.dart' show BookingException;
import '../../domain/repositories/booking_repository.dart';

// ==========================================
// Booking Events
// ==========================================
abstract class BookingEvent extends Equatable {
  const BookingEvent();

  @override
  List<Object?> get props => [];
}

class SetRideLocations extends BookingEvent {
  final LatLng pickup;
  final String pickupName;
  final String pickupAddress;
  final LatLng destination;
  final String destinationName;
  final String destinationAddress;
  final String? preferredVehicleType;

  const SetRideLocations({
    required this.pickup,
    required this.pickupName,
    required this.pickupAddress,
    required this.destination,
    required this.destinationName,
    required this.destinationAddress,
    this.preferredVehicleType,
  });

  @override
  List<Object?> get props => [
        pickup,
        pickupName,
        pickupAddress,
        destination,
        destinationName,
        destinationAddress,
        preferredVehicleType,
      ];
}

class SelectVehicle extends BookingEvent {
  final Vehicle vehicle;

  const SelectVehicle(this.vehicle);

  @override
  List<Object?> get props => [vehicle];
}

class ConfirmRideBooking extends BookingEvent {
  final String paymentMethod;
  final PassengerInfo? passenger;
  final String? notes;

  const ConfirmRideBooking({
    this.paymentMethod = 'cash',
    this.passenger,
    this.notes,
  });

  @override
  List<Object?> get props => [paymentMethod, passenger, notes];
}

class ApplyPromoCode extends BookingEvent {
  final String promoCode;
  const ApplyPromoCode(this.promoCode);

  @override
  List<Object?> get props => [promoCode];
}

class RemovePromoCode extends BookingEvent {}

class SetPendingPromoCode extends BookingEvent {
  final String promoCode;
  const SetPendingPromoCode(this.promoCode);

  @override
  List<Object?> get props => [promoCode];
}

class ClearPendingPromoCode extends BookingEvent {}

class ClearBooking extends BookingEvent {}

// ==========================================
// Booking States
// ==========================================
abstract class BookingState extends Equatable {
  const BookingState();

  @override
  List<Object?> get props => [];
}

class BookingInitial extends BookingState {}

class BookingLoading extends BookingState {}

class BookingVehicleOptionsLoaded extends BookingState {
  final LatLng pickup;
  final String pickupName;
  final String pickupAddress;
  final LatLng destination;
  final String destinationName;
  final String destinationAddress;
  final double distanceMiles;
  final double distanceKm;
  final int durationMin;
  final String currencyCode;
  final String currencySymbol;
  final String countryId;
  final List<Vehicle> vehicles;
  final Map<String, double> calculatedFares;
  final Map<String, double>? originalFares;
  final Vehicle selectedVehicle;
  final String? appliedPromoCode;
  final double? discountAmount;
  final String? promoDescription;

  const BookingVehicleOptionsLoaded({
    required this.pickup,
    required this.pickupName,
    required this.pickupAddress,
    required this.destination,
    required this.destinationName,
    required this.destinationAddress,
    required this.distanceMiles,
    this.distanceKm = 0.0,
    this.durationMin = 0,
    this.currencyCode = 'INR',
    this.currencySymbol = '₹',
    this.countryId = '',
    required this.vehicles,
    required this.calculatedFares,
    required this.selectedVehicle,
    this.originalFares,
    this.appliedPromoCode,
    this.discountAmount,
    this.promoDescription,
  });

  BookingVehicleOptionsLoaded copyWith({
    Vehicle? selectedVehicle,
    Map<String, double>? calculatedFares,
    Map<String, double>? originalFares,
    String? appliedPromoCode,
    double? discountAmount,
    String? promoDescription,
    bool clearPromo = false,
    double? distanceKm,
    int? durationMin,
    String? currencyCode,
    String? currencySymbol,
    String? countryId,
  }) {
    return BookingVehicleOptionsLoaded(
      pickup: pickup,
      pickupName: pickupName,
      pickupAddress: pickupAddress,
      destination: destination,
      destinationName: destinationName,
      destinationAddress: destinationAddress,
      distanceMiles: distanceMiles,
      distanceKm: distanceKm ?? this.distanceKm,
      durationMin: durationMin ?? this.durationMin,
      currencyCode: currencyCode ?? this.currencyCode,
      currencySymbol: currencySymbol ?? this.currencySymbol,
      countryId: countryId ?? this.countryId,
      vehicles: vehicles,
      calculatedFares: calculatedFares ?? this.calculatedFares,
      originalFares: originalFares ?? this.originalFares,
      selectedVehicle: selectedVehicle ?? this.selectedVehicle,
      appliedPromoCode: clearPromo ? null : (appliedPromoCode ?? this.appliedPromoCode),
      discountAmount: clearPromo ? null : (discountAmount ?? this.discountAmount),
      promoDescription: clearPromo ? null : (promoDescription ?? this.promoDescription),
    );
  }

  @override
  List<Object?> get props => [
        pickup,
        pickupName,
        pickupAddress,
        destination,
        destinationName,
        destinationAddress,
        distanceMiles,
        distanceKm,
        durationMin,
        currencyCode,
        currencySymbol,
        countryId,
        vehicles,
        calculatedFares,
        originalFares,
        selectedVehicle,
        appliedPromoCode,
        discountAmount,
        promoDescription,
      ];
}

class BookingConfirmed extends BookingState {
  final String rideId;
  final LatLng pickup;
  final String pickupName;
  final LatLng destination;
  final String destinationName;
  final Vehicle selectedVehicle;
  final double fare;
  final String paymentMethod;
  final PassengerInfo? passenger;
  final String? trackingUrl;
  final String? notes;

  const BookingConfirmed({
    required this.rideId,
    required this.pickup,
    required this.pickupName,
    required this.destination,
    required this.destinationName,
    required this.selectedVehicle,
    required this.fare,
    this.paymentMethod = 'cash',
    this.passenger,
    this.trackingUrl,
    this.notes,
  });

  @override
  List<Object?> get props => [
        rideId,
        pickup,
        pickupName,
        destination,
        destinationName,
        selectedVehicle,
        fare,
        paymentMethod,
        passenger,
        trackingUrl,
        notes,
      ];
}


class BookingError extends BookingState {
  final String message;
  final String? code;

  const BookingError(this.message, {this.code});

  /// Pickup or drop-off is outside the rider's account country.
  bool get isOutsideAccountCountry =>
      code == 'PICKUP_OUTSIDE_ACCOUNT_COUNTRY' || code == 'DROP_OUTSIDE_ACCOUNT_COUNTRY';

  factory BookingError.from(Object e) => BookingError(
        e.toString().replaceAll('Exception: ', ''),
        code: e is BookingException ? e.code : null,
      );

  @override
  List<Object?> get props => [message, code];
}

// ==========================================
// Booking BLoC
// ==========================================
class BookingBloc extends Bloc<BookingEvent, BookingState> {
  static const String _pendingPromoCacheKey = 'pending_promo_code';

  final BookingRepository _bookingRepository;
  String? _pendingPromoCode;

  BookingBloc(this._bookingRepository) : super(BookingInitial()) {
    on<SetRideLocations>(_onSetRideLocations);
    on<SelectVehicle>(_onSelectVehicle);
    on<ConfirmRideBooking>(_onConfirmRideBooking);
    on<ApplyPromoCode>(_onApplyPromoCode);
    on<RemovePromoCode>(_onRemovePromoCode);
    on<SetPendingPromoCode>(_onSetPendingPromoCode);
    on<ClearPendingPromoCode>(_onClearPendingPromoCode);
    on<ClearBooking>(_onClearBooking);
  }

  StorageService? get _storage =>
      sl.isRegistered<StorageService>() ? sl<StorageService>() : null;

  String? get pendingPromoCode {
    if (_pendingPromoCode != null && _pendingPromoCode!.isNotEmpty) {
      return _pendingPromoCode;
    }
    try {
      final cached = _storage?.getCachedData(_pendingPromoCacheKey)?.toString();
      if (cached != null && cached.trim().isNotEmpty) {
        return cached.trim().toUpperCase();
      }
    } catch (_) {}
    return null;
  }

  Future<void> _onSetPendingPromoCode(
    SetPendingPromoCode event,
    Emitter<BookingState> emit,
  ) async {
    final normalized = event.promoCode.trim().toUpperCase();
    _pendingPromoCode = normalized.isNotEmpty ? normalized : null;
    try {
      await _storage?.cacheData(_pendingPromoCacheKey, _pendingPromoCode);
    } catch (_) {}
  }

  Future<void> _onClearPendingPromoCode(
    ClearPendingPromoCode event,
    Emitter<BookingState> emit,
  ) async {
    _pendingPromoCode = null;
    try {
      await _storage?.cacheData(_pendingPromoCacheKey, null);
    } catch (_) {}
  }

  Future<void> _onApplyPromoCode(ApplyPromoCode event, Emitter<BookingState> emit) async {
    final currentState = state;
    if (currentState is BookingVehicleOptionsLoaded) {
      try {
        final originalFares = currentState.originalFares ?? Map<String, double>.from(currentState.calculatedFares);
        final selectedFare = originalFares[currentState.selectedVehicle.id] ?? currentState.selectedVehicle.baseFare;

        final result = await _bookingRepository.validatePromo(
          event.promoCode,
          selectedFare,
          vehicleTypeId: currentState.selectedVehicle.id,
        );

        final double finalFare = (result['finalFareMinor'] as int) / 100.0;
        final double discountAmount = (result['discountAmountMinor'] as int) / 100.0;
        final String? description = result['description'] as String?;

        final newFares = Map<String, double>.from(originalFares);
        newFares[currentState.selectedVehicle.id] = finalFare;

        emit(currentState.copyWith(
          calculatedFares: newFares,
          originalFares: originalFares,
          appliedPromoCode: result['code']?.toString() ?? event.promoCode.trim().toUpperCase(),
          discountAmount: discountAmount,
          promoDescription: description,
        ));
      } catch (e) {
        emit(BookingError(e.toString().replaceAll('Exception: ', '')));
        // Revert state back so error isn't permanent, allowing retry
        emit(currentState);
      }
    }
  }

  void _onRemovePromoCode(RemovePromoCode event, Emitter<BookingState> emit) {
    final currentState = state;
    if (currentState is BookingVehicleOptionsLoaded) {
      final restoredFares = currentState.originalFares != null
          ? Map<String, double>.from(currentState.originalFares!)
          : Map<String, double>.from(currentState.calculatedFares);

      emit(currentState.copyWith(
        calculatedFares: restoredFares,
        clearPromo: true,
      ));
    }
  }

  Future<void> _onSetRideLocations(SetRideLocations event, Emitter<BookingState> emit) async {
    emit(BookingLoading());
    try {
      final distance = LocationHelper.calculateDistance(
        event.pickup.latitude,
        event.pickup.longitude,
        event.destination.latitude,
        event.destination.longitude,
      );


      print('[BookingBloc] Fetching server fare estimates...');
      final estimates = await _bookingRepository.estimateAllFares(
        pickupLat: event.pickup.latitude,
        pickupLng: event.pickup.longitude,
        dropLat: event.destination.latitude,
        dropLng: event.destination.longitude,
      );
      print('[BookingBloc] Server estimates: $estimates');

      if (estimates.isEmpty) {
        throw Exception("No rides are currently available for this route.");
      }

      final List<Vehicle> vehiclesList = [];
      final Map<String, double> fares = {};
      double firstDistKm = 0.0;
      int firstDurationMin = 0;

      for (final est in estimates) {
        final String typeId = est['vehicleTypeId']?.toString() ?? '';
        final String name = est['vehicleTypeName']?.toString() ?? 'Ride';
        final int estimatedFareMinor = est['estimatedFareMinor'] as int? ?? 0;
        final double fareValue = estimatedFareMinor > 0
            ? (estimatedFareMinor / 100.0)
            : ((est['estimatedFare'] as num?)?.toDouble() ?? 0.0);
        
        final double distKm = double.tryParse(est['distanceKm']?.toString() ?? '0.0') ?? (distance * 1.60934);
        final int durationMin = est['durationMin'] as int? ?? (distance * 2.5).round();
        final int durationInTrafficMin = est['durationInTrafficMin'] as int? ?? durationMin;
        final Map<String, dynamic>? breakdown = est['breakdown'] is Map ? Map<String, dynamic>.from(est['breakdown'] as Map) : null;

        if (firstDistKm == 0.0) firstDistKm = distKm;
        if (firstDurationMin == 0) firstDurationMin = durationInTrafficMin > 0 ? durationInTrafficMin : durationMin;

        final int etaMin = (est['etaMinutes'] as num?)?.toInt() ??
            (est['etaMin'] as num?)?.toInt() ??
            (est['eta'] as num?)?.toInt() ??
            (name.toLowerCase().contains('bike') || name.toLowerCase().contains('moto') ? 3 : 5);

        final String cId = est['countryId']?.toString() ?? '';

        final vehicle = Vehicle(
          id: typeId,
          name: name,
          description: '${distKm.toStringAsFixed(1)} km • ${durationInTrafficMin > 0 ? durationInTrafficMin : durationMin} mins',
          baseFare: fareValue,
          perMile: 0,
          perMinute: 0,
          capacity: name.toLowerCase().contains('bike') || name.toLowerCase().contains('moto') ? 1 : 4,
          multiplier: 1.0,
          etaMinutes: etaMin,
          type: name.toLowerCase().contains('bike') || name.toLowerCase().contains('moto') ? 'bike' : 'sedan',
          distanceKm: distKm,
          durationMin: durationMin,
          durationInTrafficMin: durationInTrafficMin,
          breakdown: breakdown,
          countryId: cId,
        );

        vehiclesList.add(vehicle);
        fares[typeId] = fareValue;
      }

      // Fares come in the ride's currency, which the server only allows to be the account's own
      // (INR for India, CAD for Canada). The app-wide symbol stays the account's — not reset here.
      final account = sl.isRegistered<RiderSessionService>()
          ? sl<RiderSessionService>().paymentProfile
          : RiderPaymentProfile.india;
      final String currencyCode = estimates.first['currencyCode']?.toString() ??
          estimates.first['currency']?.toString() ??
          account.currencyCode;
      final String currencySymbol = AppConstants.getCurrencySymbol(currencyCode);
      final String firstCountryId = estimates.first['countryId']?.toString() ?? '';

      Vehicle initialVehicle = vehiclesList.first;
      final pref = event.preferredVehicleType?.trim().toLowerCase();
      if (pref != null && pref.isNotEmpty) {
        initialVehicle = vehiclesList.where((v) {
          final vType = v.type.toLowerCase();
          final vName = v.name.toLowerCase();
          if (pref == 'bike') {
            return vType == 'bike' ||
                vName.contains('bike') ||
                vName.contains('moto') ||
                vName.contains('two');
          }
          return vType == pref || vName.contains(pref);
        }).firstOrNull ??
            vehiclesList.first;
      }

      final loadedState = BookingVehicleOptionsLoaded(
        pickup: event.pickup,
        pickupName: event.pickupName,
        pickupAddress: event.pickupAddress,
        destination: event.destination,
        destinationName: event.destinationName,
        destinationAddress: event.destinationAddress,
        distanceMiles: distance,
        distanceKm: firstDistKm,
        durationMin: firstDurationMin,
        currencyCode: currencyCode,
        currencySymbol: currencySymbol,
        countryId: firstCountryId,
        vehicles: vehiclesList,
        calculatedFares: fares,
        originalFares: Map<String, double>.from(fares),
        selectedVehicle: initialVehicle,
      );

      final queuedPromo = pendingPromoCode;
      if (queuedPromo == null || queuedPromo.isEmpty) {
        emit(loadedState);
        return;
      }

      _pendingPromoCode = null;
      try {
        await _storage?.cacheData(_pendingPromoCacheKey, null);
      } catch (_) {}

      final selectedFare = fares[initialVehicle.id] ?? initialVehicle.baseFare;
      try {
        final promoResult = await _bookingRepository.validatePromo(
          queuedPromo,
          selectedFare,
          vehicleTypeId: initialVehicle.id,
        );
        final double finalFare =
            ((promoResult['finalFareMinor'] as num?) ?? 0).toDouble() / 100.0;
        final double discountAmount =
            ((promoResult['discountAmountMinor'] as num?) ?? 0).toDouble() / 100.0;
        final String? description = promoResult['description']?.toString();
        final newFares = Map<String, double>.from(fares);
        newFares[initialVehicle.id] = finalFare;

        emit(loadedState.copyWith(
          calculatedFares: newFares,
          appliedPromoCode: promoResult['code']?.toString() ?? queuedPromo,
          discountAmount: discountAmount,
          promoDescription: description,
        ));
      } catch (promoErr) {
        emit(loadedState);
        emit(BookingError.from(promoErr));
        emit(loadedState);
      }

    } catch (e) {
      print('[BookingBloc] SetRideLocations failed with error: $e');
      emit(BookingError.from(e));
    }

  }

  Future<void> _onSelectVehicle(SelectVehicle event, Emitter<BookingState> emit) async {
    final currentState = state;
    if (currentState is BookingVehicleOptionsLoaded) {
      if (currentState.appliedPromoCode != null) {
        final origFares = currentState.originalFares ?? currentState.calculatedFares;
        final origFare = origFares[event.vehicle.id] ?? event.vehicle.baseFare;
        try {
          final result = await _bookingRepository.validatePromo(
            currentState.appliedPromoCode!,
            origFare,
            vehicleTypeId: event.vehicle.id,
          );
          final double finalFare = (result['finalFareMinor'] as int) / 100.0;
          final double discount = (result['discountAmountMinor'] as int) / 100.0;
          final newFares = Map<String, double>.from(origFares);
          newFares[event.vehicle.id] = finalFare;

          emit(currentState.copyWith(
            selectedVehicle: event.vehicle,
            calculatedFares: newFares,
            discountAmount: discount,
          ));
          return;
        } catch (_) {
          // If promo doesn't apply to this vehicle (e.g. min fare threshold),
          // preserve original fare for this vehicle
          final newFares = Map<String, double>.from(origFares);
          emit(currentState.copyWith(
            selectedVehicle: event.vehicle,
            calculatedFares: newFares,
          ));
          return;
        }
      }
      emit(currentState.copyWith(selectedVehicle: event.vehicle));
    }
  }

  Future<void> _onConfirmRideBooking(ConfirmRideBooking event, Emitter<BookingState> emit) async {
    final currentState = state;
    if (currentState is BookingVehicleOptionsLoaded) {
      emit(BookingLoading());
      try {
        final selectedFare = currentState.calculatedFares[currentState.selectedVehicle.id] ?? 10.0;

        print('[BookingBloc] Confirming booking with backend requestRide...');
        final result = await _bookingRepository.requestRide(
          vehicleTypeId: currentState.selectedVehicle.id,
          pickupLat: currentState.pickup.latitude,
          pickupLng: currentState.pickup.longitude,
          pickupAddress: currentState.pickupAddress,
          dropLat: currentState.destination.latitude,
          dropLng: currentState.destination.longitude,
          dropAddress: currentState.destinationAddress,
          paymentMethod: event.paymentMethod,
          promoCode: currentState.appliedPromoCode,
          passenger: event.passenger?.toJson(),
          notes: event.notes,
        );
        print('[BookingBloc] requestRide successful: $result');
        
        final rideId = result['ride']?['id']?.toString() ?? 'fake_ride_id_${DateTime.now().millisecondsSinceEpoch}';
        final trackingUrl = result['trackingUrl']?.toString();
        PassengerInfo? passengerInfo = event.passenger;
        if (result['passenger'] != null && result['passenger'] is Map) {
          passengerInfo = PassengerInfo.fromJson(Map<String, dynamic>.from(result['passenger'] as Map));
        }
        
        emit(BookingConfirmed(
          rideId: rideId,
          pickup: currentState.pickup,
          pickupName: currentState.pickupName,
          destination: currentState.destination,
          destinationName: currentState.destinationName,
          selectedVehicle: currentState.selectedVehicle,
          fare: selectedFare,
          paymentMethod: event.paymentMethod,
          passenger: passengerInfo,
          trackingUrl: trackingUrl,
          notes: event.notes,
        ));

      } catch (e) {
        print('[BookingBloc] ConfirmRideBooking failed: $e');
        emit(BookingError.from(e));
        // Restore loaded options so user can retry or change vehicle/payment
        emit(currentState);
      }
    }
  }


  void _onClearBooking(ClearBooking event, Emitter<BookingState> emit) {
    emit(BookingInitial());
  }
}
