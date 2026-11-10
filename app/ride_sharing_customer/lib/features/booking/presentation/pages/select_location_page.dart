import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../../../core/constants/constants.dart';
import '../../../../core/models/route_model.dart';
import '../../../../core/services/google_routes_service.dart';
import '../../../../core/widgets/app_map_view.dart';
import '../../../location/location.dart';
import '../../../home/presentation/bloc/home_bloc.dart';
import '../../../profile/presentation/bloc/profile_bloc.dart';
import '../bloc/booking_bloc.dart';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

enum LocationTarget { pickup, destination }

enum SelectionStep {
  initialSearch,  // Step 1: Opening page — no selection yet
  pickupSelected, // Step 2: Pickup confirmed
  destSelected    // Step 3: Destination confirmed — route drawn
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

class SelectLocationPage extends StatefulWidget {
  final Map<String, dynamic>? initialLocation;
  final String? preferredVehicleType;
  const SelectLocationPage({
    super.key,
    this.initialLocation,
    this.preferredVehicleType,
  });

  @override
  State<SelectLocationPage> createState() => _SelectLocationPageState();
}

class _SelectLocationPageState extends State<SelectLocationPage> with SingleTickerProviderStateMixin {
  late AnimationController _rotationController;

  // ---- Text controllers & focus nodes ----
  final TextEditingController _pickupController =
      TextEditingController(text: 'Locating...');
  final TextEditingController _destinationController =
      TextEditingController();
  final FocusNode _pickupFocusNode = FocusNode();
  final FocusNode _destinationFocusNode = FocusNode();

  // ---- Services ----
  final PlacesService _placesService = PlacesService();
  final GeocodingService _geocodingService = GeocodingService();
  final GoogleRoutesService _routesService = GoogleRoutesService();

  // ---- Map controller ----
  GoogleMapController? _mapController;

  // ---- Flow state ----
  SelectionStep _currentStep = SelectionStep.initialSearch;
  LocationTarget _activeInputTarget = LocationTarget.destination;

  // ---- Location state ----
  LatLng _pickupLatLng = const LatLng(0, 0);
  LatLng? _userGpsLocation;
  LatLng? _destLatLng;
  String _pickupName = 'Current Location';
  String _pickupAddress = 'Loading address details...';
  String _destName = '';
  String _destAddress = '';
  bool _isPickupUsingGps = true;
  Timer? _debounceTimer;

  // ---- Autocomplete state ----
  bool _isSearching = false;
  List<Map<String, dynamic>> _searchResults = [];
  bool _showAutocomplete = false;

  // ---- Route state ----
  RouteModel? _currentRoute;
  bool _isLoadingRoute = false;
  String? _dismissedPendingPromoCode;

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  @override
  void initState() {
    super.initState();
    _rotationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
    _placesService.initialize(AppConstants.googleMapsApiKey);

    if (widget.initialLocation != null) {
      final init = widget.initialLocation!;
      final dName = (init['destinationName'] ?? init['name'] ?? '').toString();
      final dAddress = (init['destinationAddress'] ?? init['address'] ?? dName).toString();
      final dLat = double.tryParse((init['destinationLat'] ?? init['latitude'] ?? '').toString());
      final dLng = double.tryParse((init['destinationLng'] ?? init['longitude'] ?? '').toString());

      if (dLat != null && dLng != null && dName.isNotEmpty) {
        _destLatLng = LatLng(dLat, dLng);
        _destName = dName;
        _destAddress = dAddress;
        _destinationController.text = dName;
        _currentStep = SelectionStep.destSelected;
      }
    }

    _pickupController.text = _pickupName;
    _initCurrentLocation();

    _pickupController.addListener(() {
      if (mounted) setState(() {});
    });
    _destinationController.addListener(() {
      if (mounted) setState(() {});
    });

    _pickupFocusNode.addListener(() {
      if (_pickupFocusNode.hasFocus) {
        setState(() {
          _activeInputTarget = LocationTarget.pickup;
          _showAutocomplete = true;
        });
      } else {
        setState(() => _showAutocomplete = _destinationFocusNode.hasFocus);
      }
    });

    _destinationFocusNode.addListener(() {
      if (_destinationFocusNode.hasFocus) {
        setState(() {
          _activeInputTarget = LocationTarget.destination;
          _showAutocomplete = true;
        });
      } else {
        setState(() => _showAutocomplete = _pickupFocusNode.hasFocus);
      }
    });
  }

  StreamSubscription<LatLng>? _gpsSubscription;

  @override
  void dispose() {
    _gpsSubscription?.cancel();
    _debounceTimer?.cancel();
    _pickupController.dispose();
    _destinationController.dispose();
    _pickupFocusNode.dispose();
    _destinationFocusNode.dispose();
    _mapController?.dispose();
    _rotationController.dispose();
    super.dispose();
  }


  // ---------------------------------------------------------------------------
  // GPS
  // ---------------------------------------------------------------------------

  Future<void> _initCurrentLocation() async {
    try {
      final locationService = LocationService();
      
      // 1. Immediate fresh location fetch
      final currentLoc = await locationService.getCurrentLocation();
      if (currentLoc != null && mounted) {
        setState(() {
          _userGpsLocation = currentLoc;
          if (_isPickupUsingGps || (_pickupLatLng.latitude == 0 && _pickupLatLng.longitude == 0)) {
            _pickupLatLng = currentLoc;
          }
        });
        _mapController?.animateCamera(
          CameraUpdate.newLatLng(currentLoc),
        );
        final place = await _geocodingService.reverseGeocode(currentLoc);
        final placeName = _extractPlaceName(place, fallback: 'Current Location');
        final placeAddress = place?.formattedAddress ?? '';
        if (mounted && _isPickupUsingGps) {
          setState(() {
            _pickupName = placeName;
            _pickupAddress = placeAddress;
            _pickupController.text = placeName;
          });
        }
        if (_destLatLng != null && _destName.isNotEmpty) {
          await _fetchRoute();
        }
      }

      // 2. Subscribe to continuous real-time GPS updates
      _gpsSubscription?.cancel();
      _gpsSubscription = locationService.getPositionStream(distanceFilter: 0).listen((liveLoc) async {
        if (!mounted) return;
        final bool isMoved = _userGpsLocation == null ||
            (_userGpsLocation!.latitude - liveLoc.latitude).abs() > 0.00005 ||
            (_userGpsLocation!.longitude - liveLoc.longitude).abs() > 0.00005;

        setState(() {
          _userGpsLocation = liveLoc;
        });

        // If user is currently using Current Location for pickup, dynamically update it when GPS coordinates change!
        if (_isPickupUsingGps) {
          if (isMoved || (_pickupLatLng.latitude == 0 && _pickupLatLng.longitude == 0)) {
            setState(() {
              _pickupLatLng = liveLoc;
            });
            final place = await _geocodingService.reverseGeocode(liveLoc);
            final placeName = _extractPlaceName(place, fallback: 'Current Location');
            final placeAddress = place?.formattedAddress ?? '';
            if (mounted && _isPickupUsingGps) {
              setState(() {
                _pickupName = placeName;
                _pickupAddress = placeAddress;
                _pickupController.text = placeName;
              });
            }
            if (_destLatLng != null && _destName.isNotEmpty) {
              await _fetchRoute();
            }
          }
        }
      });
    } catch (_) {
      if (mounted && _destLatLng != null && _destName.isNotEmpty) {
        await _fetchRoute();
      }
    }
  }

  Future<void> _useCurrentGpsLocation() async {
    setState(() {
      _isPickupUsingGps = true;
      _pickupController.text = 'Locating...';
      _showAutocomplete = false;
    });
    _pickupFocusNode.unfocus();

    final locationService = LocationService();
    final freshLoc = await locationService.getCurrentLocation() ?? _userGpsLocation;
    if (freshLoc != null && mounted) {
      setState(() {
        _pickupLatLng = freshLoc;
        _userGpsLocation = freshLoc;
      });
      _mapController?.animateCamera(CameraUpdate.newLatLng(freshLoc));
      final place = await _geocodingService.reverseGeocode(freshLoc);
      final placeName = _extractPlaceName(place, fallback: 'Current Location');
      final placeAddress = place?.formattedAddress ?? '';
      if (mounted && _isPickupUsingGps) {
        setState(() {
          _pickupName = placeName;
          _pickupAddress = placeAddress;
          _pickupController.text = placeName;
        });
      }
      if (_destLatLng != null && _destName.isNotEmpty) {
        await _fetchRoute();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Map
  // ---------------------------------------------------------------------------

  void _onMapControllerCreated(GoogleMapController controller) {
    _mapController = controller;
  }

  Future<void> _onMapTapped(LatLng position) async {
    _pickupFocusNode.unfocus();
    _destinationFocusNode.unfocus();

    final place = await _geocodingService.reverseGeocode(position);
    final placeName = _extractPlaceName(place, fallback: 'Pinned Location');
    final placeAddress = place?.formattedAddress ?? '';

    if (_activeInputTarget == LocationTarget.pickup) {
      setState(() {
        _isPickupUsingGps = false;
        _pickupLatLng = position;
        _pickupName = placeName;
        _pickupAddress = placeAddress;
        _pickupController.text = placeName;
        _searchResults = [];
        _showAutocomplete = false;
        if (_destLatLng != null && _destName.isNotEmpty) {
          _currentStep = SelectionStep.destSelected;
        } else {
          _currentStep = SelectionStep.pickupSelected;
          _currentRoute = null;
        }
      });
      if (_destLatLng != null && _destName.isNotEmpty) {
        await _fetchRoute();
      }
    } else {
      setState(() {
        _destLatLng = position;
        _destName = placeName;
        _destAddress = placeAddress;
        _destinationController.text = placeName;
        _currentStep = SelectionStep.destSelected;
        _searchResults = [];
        _showAutocomplete = false;
      });
      await _fetchRoute();
    }
  }

  // ---------------------------------------------------------------------------
  // Route
  // ---------------------------------------------------------------------------

  Future<void> _fetchRoute() async {
    if (_destLatLng == null) return;

    setState(() {
      _isLoadingRoute = true;
      _currentRoute = null;
    });

    final route = await _routesService.computeRoute(
      _pickupLatLng,
      _destLatLng!,
      travelMode: AppTravelMode.drive,
    );

    if (!mounted) return;

    setState(() {
      _currentRoute = route;
      _isLoadingRoute = false;
    });

    if (route != null && route.bounds != null && _mapController != null) {
      await Future.delayed(const Duration(milliseconds: 300));
      if (mounted && _mapController != null) {
        _mapController!.animateCamera(
          CameraUpdate.newLatLngBounds(route.bounds!, 80),
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Swap pickup ↔ destination
  // ---------------------------------------------------------------------------

  Future<void> _swapLocations() async {
    if (_pickupName.isEmpty || _destLatLng == null || _destName.isEmpty) return;

    final tmpLatLng = _pickupLatLng;
    final tmpName = _pickupName;
    final tmpAddress = _pickupAddress;

    // Trigger 180 degree rotation animation
    if (_rotationController.status == AnimationStatus.completed) {
      _rotationController.reverse();
    } else {
      _rotationController.forward();
    }

    setState(() {
      _pickupLatLng = _destLatLng!;
      _pickupName = _destName;
      _pickupAddress = _destAddress;
      _pickupController.text = _destName;
      _isPickupUsingGps = false;

      _destLatLng = tmpLatLng;
      _destName = tmpName;
      _destAddress = tmpAddress;
      _destinationController.text = tmpName;

      _currentRoute = null;
      _currentStep = SelectionStep.destSelected;
    });

    await _fetchRoute();
  }

  void _clearPickup() {
    setState(() {
      _pickupController.clear();
      _pickupName = '';
      _pickupAddress = '';
      _pickupLatLng = const LatLng(0, 0);
      _isPickupUsingGps = false;
      _currentRoute = null;
      _searchResults = [];
      _currentStep = SelectionStep.initialSearch;
      _activeInputTarget = LocationTarget.pickup;
      _showAutocomplete = true;
    });
    _pickupFocusNode.requestFocus();
  }

  void _clearDestination() {
    setState(() {
      _destinationController.clear();
      _destName = '';
      _destAddress = '';
      _destLatLng = null;
      _currentRoute = null;
      _searchResults = [];
      _currentStep = _pickupName.isNotEmpty ? SelectionStep.pickupSelected : SelectionStep.initialSearch;
      _activeInputTarget = LocationTarget.destination;
      _showAutocomplete = true;
    });
    _destinationFocusNode.requestFocus();
  }


  // ---------------------------------------------------------------------------
  // Autocomplete search (Debounced with user GPS Location Bias & RegionCode: "IN")
  // ---------------------------------------------------------------------------

  void _onSearchQueryChanged(String query, LocationTarget target) {
    if (_activeInputTarget != target) {
      setState(() => _activeInputTarget = target);
    }

    _debounceTimer?.cancel();

    if (query.trim().isEmpty) {
      setState(() {
        _searchResults = [];
        _isSearching = false;
        _showAutocomplete = true;
      });
      return;
    }

    setState(() {
      _isSearching = true;
      _showAutocomplete = true;
    });

    _debounceTimer = Timer(const Duration(milliseconds: 350), () async {
      _performSearch(query);
    });
  }

  Future<void> _performSearch(String query) async {
    try {
      final results = await _placesService.searchPlacesMulti(
        query,
        userLocation: _userGpsLocation ?? (_pickupLatLng.latitude != 0 ? _pickupLatLng : null),
      );
      if (!mounted) return;

      if (results.isNotEmpty) {
        setState(() {
          _searchResults = results;
          _isSearching = false;
        });
        return;
      }

      // Final fallback: forward geocoding
      final coord = await _geocodingService.forwardGeocode(query);
      if (!mounted) return;

      if (coord != null) {
        String displayAddress = query;
        try {
          final reversedPlace = await _geocodingService.reverseGeocode(coord);
          final resolved = _extractPlaceName(reversedPlace, fallback: query);
          if (resolved.isNotEmpty) displayAddress = resolved;
        } catch (_) {}

        if (mounted) {
          setState(() {
            _searchResults = [
              {
                'name': query,
                'address': displayAddress,
                'latitude': coord.latitude,
                'longitude': coord.longitude,
                'type': 'geocode',
              }
            ];
            _isSearching = false;
          });
        }
      } else if (mounted) {
        setState(() => _isSearching = false);
      }
    } catch (_) {
      if (mounted) setState(() => _isSearching = false);
    }
  }

  Future<void> _onSelectLocationItem(Map<String, dynamic> place) async {
    final String placeId = (place['placeId'] as String?) ?? '';
    String name = (place['name'] as String?) ?? 'Selected Location';
    String address = (place['address'] as String?) ?? name;
    double? lat = place['latitude'] is num ? (place['latitude'] as num).toDouble() : null;
    double? lng = place['longitude'] is num ? (place['longitude'] as num).toDouble() : null;

    if (lat == null || lng == null) {
      if (placeId.isNotEmpty) {
        final details = await _placesService.getPlaceDetails(placeId, apiKey: AppConstants.googleMapsApiKey);
        if (details != null) {
          lat = details.latitude;
          lng = details.longitude;
          if (details.name.isNotEmpty) name = details.name;
          if (details.address.isNotEmpty) address = details.address;
        }
      }
    }

    if (lat == null || lng == null) {
      final coords = await _geocodingService.forwardGeocode('$name $address');
      if (coords != null) {
        lat = coords.latitude;
        lng = coords.longitude;
      } else {
        lat = _pickupLatLng.latitude + 0.015;
        lng = _pickupLatLng.longitude + 0.015;
      }
    }

    final coords = LatLng(lat, lng);

    final selectedPlace = PlaceDetails(
      placeId: placeId,
      name: name,
      address: address,
      latitude: coords.latitude,
      longitude: coords.longitude,
    );
    debugPrint('[PlaceSelected] placeId: ${selectedPlace.placeId}, name: ${selectedPlace.name}, address: ${selectedPlace.address}, lat: ${selectedPlace.latitude}, lng: ${selectedPlace.longitude}');

    _pickupFocusNode.unfocus();
    _destinationFocusNode.unfocus();

    // Reverse geocode for full location name consistency
    String resolvedName = name;
    String resolvedAddress = address;
    try {
      final reversePlace = await _geocodingService.reverseGeocode(coords);
      final extracted = _extractPlaceName(reversePlace, fallback: name);
      if (extracted.isNotEmpty) resolvedName = extracted;
      final revAddress = reversePlace?.formattedAddress ?? '';
      if (revAddress.isNotEmpty) resolvedAddress = revAddress;
    } catch (_) {}

    if (_activeInputTarget == LocationTarget.pickup) {
      setState(() {
        _isPickupUsingGps = false;
        _pickupLatLng = coords;
        _pickupName = resolvedName;
        _pickupAddress = resolvedAddress;
        _pickupController.text = resolvedName;
        _searchResults = [];
        _showAutocomplete = false;
        if (_destLatLng != null && _destName.isNotEmpty) {
          _currentStep = SelectionStep.destSelected;
        } else {
          _currentStep = SelectionStep.pickupSelected;
          _currentRoute = null;
        }
      });
      if (_destLatLng != null && _destName.isNotEmpty) {
        await _fetchRoute();
      } else if (_mapController != null) {
        await Future.delayed(const Duration(milliseconds: 200));
        if (mounted && _mapController != null) {
          _mapController!.animateCamera(
            CameraUpdate.newCameraPosition(
              CameraPosition(target: coords, zoom: 15.5),
            ),
          );
        }
      }
    } else {
      setState(() {
        _destLatLng = coords;
        _destName = resolvedName;
        _destAddress = resolvedAddress;
        _destinationController.text = resolvedName;
        _currentStep = SelectionStep.destSelected;
        _searchResults = [];
        _showAutocomplete = false;
      });
      await _fetchRoute();
    }
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  void _proceedToRideOptions() {
    if (_destLatLng == null) return;
    context.read<BookingBloc>().add(
          SetRideLocations(
            pickup: _pickupLatLng,
            pickupName: _pickupName,
            pickupAddress: _pickupAddress,
            destination: _destLatLng!,
            destinationName: _destName,
            destinationAddress: _destAddress,
            preferredVehicleType: widget.preferredVehicleType,
          ),
        );
    context.push('/ride-options');
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  String _extractPlaceName(dynamic place, {required String fallback}) {
    if (place == null) return fallback;
    final parts = <String>[];
    if (place.street != null && (place.street as String).isNotEmpty) {
      parts.add(place.street as String);
    }
    if (place.locality != null &&
        (place.locality as String).isNotEmpty &&
        place.locality != place.street) {
      parts.add(place.locality as String);
    }
    if (place.city != null &&
        (place.city as String).isNotEmpty &&
        place.city != place.locality) {
      parts.add(place.city as String);
    }
    if (parts.isNotEmpty) return parts.take(2).join(', ');
    final addr = place.formattedAddress as String?;
    if (addr != null && addr.isNotEmpty) return addr;
    return fallback;
  }

  // ---------------------------------------------------------------------------
  // Bottom sheets
  // ---------------------------------------------------------------------------

  Widget _buildDynamicBottomSheet(
    BuildContext context,
    String? pendingPromoCode,
  ) {
    if (_currentStep == SelectionStep.pickupSelected) {
      return _buildPickupSheet();
    }
    if (_currentStep == SelectionStep.destSelected) {
      return _buildDestinationSheet(pendingPromoCode);
    }
    return _buildInitialSheet();
  }

  Widget _buildPickupSheet() {
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 20,
            offset: const Offset(0, -6),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(top: 2.0),
                child: Text('📍', style: TextStyle(fontSize: 20)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _pickupName,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _pickupAddress,
                      style: const TextStyle(
                        fontSize: 13,
                        color: Color(0xFF64748B),
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            height: 54,
            child: ElevatedButton(
              onPressed: () {
                if (_destLatLng != null && _destName.isNotEmpty) {
                  setState(() => _currentStep = SelectionStep.destSelected);
                  _fetchRoute();
                } else {
                  setState(() {
                    _activeInputTarget = LocationTarget.destination;
                    _showAutocomplete = true;
                    _currentStep = SelectionStep.initialSearch;
                  });
                  _destinationFocusNode.requestFocus();
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF009048),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16)),
                elevation: 0,
              ),
              child: const Text('Confirm pickup',
                  style:
                      TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDestinationSheet(String? pendingPromoCode) {
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 20,
            offset: const Offset(0, -6),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 36, height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(top: 2.0),
                child: Text('📍', style: TextStyle(fontSize: 20)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _destName,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _destAddress,
                      style: const TextStyle(
                        fontSize: 13,
                        color: Color(0xFF64748B),
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          if (pendingPromoCode != null) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFBBF7D0)),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.local_offer_rounded,
                    size: 16,
                    color: Color(0xFF009048),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Coupon $pendingPromoCode will auto-apply to your fare',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF166534),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          SizedBox(

            width: double.infinity,
            height: 54,
            child: ElevatedButton(
              onPressed: _isLoadingRoute ? null : _proceedToRideOptions,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF009048),
                disabledBackgroundColor: Colors.grey.shade300,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16)),
                elevation: 0,
              ),
              child: _isLoadingRoute
                  ? const SizedBox(
                      width: 22, height: 22,
                      child: CircularProgressIndicator(
                          strokeWidth: 2.5, color: Colors.white))
                  : const Text('Confirm destination',
                      style: TextStyle(
                          fontSize: 16, fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInitialSheet() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.12),
            blurRadius: 20,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: const Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.search_rounded, size: 20, color: Color(0xFF009048)),
              SizedBox(width: 10),
              Text(
                'Search destination',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF0F172A),
                ),
              ),
            ],
          ),
          SizedBox(height: 10),
          Text(
            'Type your destination in the search box above, or tap anywhere on the map to set a location pin.',
            style: TextStyle(
              fontSize: 13,
              color: Color(0xFF64748B),
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }


  Widget _buildPendingPromoBannerChip(String code) {
    return Container(
      constraints: const BoxConstraints(minHeight: 44),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFF0FDF4),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: const Color(0xFF86EFAC)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.1),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 26,
            height: 26,
            decoration: const BoxDecoration(
              color: Color(0xFFDCFCE7),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.local_offer_rounded,
              color: Color(0xFF009048),
              size: 14,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Coupon $code applied',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF14532D),
                    height: 1.2,
                  ),
                ),
                const Text(
                  'Auto-applied when viewing rides',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    color: Color(0xFF15803D),
                    height: 1.2,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),
          GestureDetector(
            key: const Key('clear_pending_promo_button'),
            onTap: () {
              context.read<BookingBloc>().add(ClearPendingPromoCode());
              setState(() {
                _dismissedPendingPromoCode = code;
              });
            },
            child: Container(
              width: 26,
              height: 26,
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7).withValues(alpha: 0.7),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.close_rounded,
                size: 15,
                color: Color(0xFF166534),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Build
  // ---------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final routePoints = _currentRoute?.decodedPoints ?? const <LatLng>[];
    final activePendingPromo = context.select<BookingBloc, String?>(
      (bloc) => bloc.pendingPromoCode,
    );
    final visiblePendingPromo = (activePendingPromo != null &&
            activePendingPromo != _dismissedPendingPromoCode)
        ? activePendingPromo
        : null;

    return Scaffold(
      backgroundColor: Colors.white,
      body: Stack(
        children: [
          // ── 1. Full-screen Map ─────────────────────────────────────────────
          Positioned.fill(
            child: AppMapView(
              key: const ValueKey('main_map'),
              onMapCreated: _onMapControllerCreated,
              onTap: _onMapTapped,
              pickup: _pickupLatLng,
              destination: _destLatLng,
              routePoints: routePoints,
              myLocationEnabled: true,
            ),
          ),

          // ── 2. Route loading chip ──────────────────────────────────────────
          if (_isLoadingRoute)
            const Positioned(
              bottom: 180,
              left: 0,
              right: 0,
              child: Center(child: _RouteLoadingChip()),
            ),

          // ── 3. Top header: back + dual input card ──────────────────────────
          Positioned(
            top: MediaQuery.of(context).padding.top + 8,
            left: 16,
            right: 16,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Back button + active banner coupon badge
                Row(
                  children: [
                    GestureDetector(
                      onTap: () {
                        _pickupFocusNode.unfocus();
                        _destinationFocusNode.unfocus();
                        if (Navigator.of(context).canPop()) {
                          context.pop();
                        } else {
                          context.go('/home');
                        }
                      },
                      child: Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF0F172A).withValues(alpha: 0.12),
                              blurRadius: 16,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: const Icon(Icons.arrow_back,
                            color: Color(0xFF0F172A), size: 20),
                      ),
                    ),
                    if (visiblePendingPromo != null) ...[
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildPendingPromoBannerChip(visiblePendingPromo),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 12),

                // Dual input card
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 18, vertical: 16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF0F172A).withValues(alpha: 0.1),
                        blurRadius: 20,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      // Route node graphic
                      Column(
                        children: [
                          const Icon(
                            Icons.location_on,
                            color: Color(0xFF009048),
                            size: 18,
                          ),
                          Container(
                            height: 28,
                            width: 2,
                            margin: const EdgeInsets.symmetric(vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade300,
                              borderRadius: BorderRadius.circular(1),
                            ),
                          ),
                          const Icon(
                            Icons.location_on,
                            color: Color(0xFFE11D48),
                            size: 18,
                          ),
                        ],
                      ),
                      const SizedBox(width: 14),

                      // Input fields
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // ── PICKUP TextField ──
                            TextField(
                              controller: _pickupController,
                              focusNode: _pickupFocusNode,
                              cursorColor: const Color(0xFF009048),
                              onTap: () => setState(() {
                                _activeInputTarget = LocationTarget.pickup;
                                _showAutocomplete = true;
                              }),
                              onChanged: (val) =>
                                  _onSearchQueryChanged(val, LocationTarget.pickup),
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: _activeInputTarget == LocationTarget.pickup
                                    ? const Color(0xFF009048)
                                    : const Color(0xFF0F172A),
                              ),
                              decoration: InputDecoration(
                                labelText: 'Pickup location',
                                labelStyle: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: _activeInputTarget == LocationTarget.pickup
                                      ? const Color(0xFF009048)
                                      : const Color(0xFF64748B),
                                ),
                                floatingLabelBehavior: FloatingLabelBehavior.always,
                                hintText: 'Enter pickup location',
                                hintStyle: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w400,
                                  color: Color(0xFF94A3B8),
                                ),
                                isDense: true,
                                contentPadding: const EdgeInsets.only(top: 4),
                                border: InputBorder.none,
                                enabledBorder: InputBorder.none,
                                focusedBorder: InputBorder.none,
                                suffixIconConstraints:
                                    const BoxConstraints(maxHeight: 24, maxWidth: 24),
                                suffixIcon: _pickupController.text.isNotEmpty
                                    ? IconButton(
                                        icon: const Icon(
                                          Icons.cancel_rounded,
                                          size: 18,
                                          color: Color(0xFF94A3B8),
                                        ),
                                        onPressed: _clearPickup,
                                        padding: EdgeInsets.zero,
                                        constraints: const BoxConstraints(),
                                        splashRadius: 16,
                                      )
                                    : null,
                              ),
                            ),

                            Divider(height: 1, color: Colors.grey.shade200),

                            // ── DESTINATION TextField ──
                            TextField(
                              controller: _destinationController,
                              focusNode: _destinationFocusNode,
                              cursorColor: const Color(0xFFE11D48),
                              onTap: () => setState(() {
                                _activeInputTarget = LocationTarget.destination;
                                _showAutocomplete = true;
                              }),
                              onChanged: (val) => _onSearchQueryChanged(
                                  val, LocationTarget.destination),
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: _activeInputTarget ==
                                        LocationTarget.destination
                                    ? const Color(0xFFE11D48)
                                    : const Color(0xFF0F172A),
                              ),
                              decoration: InputDecoration(
                                labelText: 'Destination',
                                labelStyle: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: _activeInputTarget ==
                                          LocationTarget.destination
                                      ? const Color(0xFFE11D48)
                                      : const Color(0xFF64748B),
                                ),
                                floatingLabelBehavior: FloatingLabelBehavior.always,
                                hintText: 'Where to?',
                                hintStyle: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w400,
                                  color: Color(0xFF94A3B8),
                                ),
                                isDense: true,
                                contentPadding: const EdgeInsets.only(top: 4),
                                border: InputBorder.none,
                                enabledBorder: InputBorder.none,
                                focusedBorder: InputBorder.none,
                                suffixIconConstraints:
                                    const BoxConstraints(maxHeight: 24, maxWidth: 24),
                                suffixIcon: _destinationController.text.isNotEmpty
                                    ? IconButton(
                                        icon: const Icon(
                                          Icons.cancel_rounded,
                                          size: 18,
                                          color: Color(0xFF94A3B8),
                                        ),
                                        onPressed: _clearDestination,
                                        padding: EdgeInsets.zero,
                                        constraints: const BoxConstraints(),
                                        splashRadius: 16,
                                      )
                                    : null,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),

                      // Swap button with rotation transition animation
                      GestureDetector(
                        onTap: _swapLocations,
                        child: RotationTransition(
                          turns: Tween<double>(begin: 0.0, end: 0.5).animate(
                            CurvedAnimation(
                              parent: _rotationController,
                              curve: Curves.easeInOutBack,
                            ),
                          ),
                          child: Container(
                            padding: const EdgeInsets.all(8),
                            child: const Icon(Icons.swap_vert_rounded,
                                color: Colors.black54, size: 20),
                          ),
                        ),
                      ),

                    ],
                  ),
                ),

                // ── Autocomplete dropdown ──────────────────────────────────
                if (_showAutocomplete) ...[
                  const SizedBox(height: 8),
                  _buildAutocompleteDropdown(),
                ],
              ],
            ),
          ),

          // ── 4. Dynamic bottom sheet ────────────────────────────────────────
          if (!_showAutocomplete)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: _buildDynamicBottomSheet(context, visiblePendingPromo),
            ),

          // ── 5. Recenter / My Location Button ───────────────────────────────
          if (!_showAutocomplete)
            Positioned(
              right: 16,
              bottom: _currentStep == SelectionStep.initialSearch ? 160 : 220,
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF0F172A).withValues(alpha: 0.15),
                      blurRadius: 14,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: IconButton(
                  icon: const Icon(Icons.my_location_rounded, color: Color(0xFF009048), size: 22),
                  onPressed: _useCurrentGpsLocation,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildAutocompleteDropdown() {
    final isPickup = _activeInputTarget == LocationTarget.pickup;
    final accentColor =
        isPickup ? const Color(0xFF009048) : const Color(0xFFE11D48);

    if (_searchResults.isEmpty && !_isSearching) {
      final profileState = context.read<ProfileBloc>().state;
      List<Map<String, dynamic>> savedPlaces = [];
      if (profileState is ProfileLoaded) {
        final raw = profileState.userProfile['saved_places'] as List? ?? [];
        savedPlaces = raw.map((e) => Map<String, dynamic>.from(e as Map)).toList();
      }

      final homeState = context.read<HomeBloc>().state;
      List<Map<String, dynamic>> recentCompletedRides = [];
      if (homeState is HomeLoaded) {
        recentCompletedRides = homeState.recentRides
            .where((r) => (r['status'] ?? '').toString().toLowerCase() == 'completed')
            .take(5)
            .toList();
      }

      return Container(
        constraints: const BoxConstraints(maxHeight: 340),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0F172A).withValues(alpha: 0.12),
              blurRadius: 20,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: [
              if (isPickup) ...[
                // Current Location Option
                InkWell(
                  onTap: _useCurrentGpsLocation,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    child: Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color: const Color(0xFF009048).withValues(alpha: 0.12),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.my_location_rounded, size: 18, color: Color(0xFF009048)),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Use current location',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF009048),
                                ),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Set pickup from live GPS',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: Color(0xFF64748B),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Icon(Icons.gps_fixed_rounded, size: 16, color: Color(0xFF009048)),
                      ],
                    ),
                  ),
                ),
                Divider(height: 1, color: Colors.grey.shade100),
              ],
              if (savedPlaces.isNotEmpty) ...[
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  child: Text(
                    'SAVED PLACES',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.8,
                      color: Color(0xFF94A3B8),
                    ),
                  ),
                ),
                ...savedPlaces.map((sp) {
                  final type = (sp['type'] ?? sp['label'] ?? 'favorite').toString().toLowerCase();
                  IconData spIcon = Icons.star_rounded;
                  Color spColor = const Color(0xFFEAB308);
                  if (type == 'home') {
                    spIcon = Icons.home_rounded;
                    spColor = const Color(0xFF0165B7);
                  } else if (type == 'work') {
                    spIcon = Icons.work_rounded;
                    spColor = const Color(0xFF009048);
                  }

                  return InkWell(
                    onTap: () => _onSelectLocationItem({
                      'name': sp['name'] ?? 'Saved Place',
                      'address': sp['address'] ?? '',
                      'latitude': sp['latitude'],
                      'longitude': sp['longitude'],
                      'type': type,
                    }),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                      child: Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              color: spColor.withValues(alpha: 0.12),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(spIcon, size: 18, color: spColor),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  sp['name']?.toString() ?? 'Saved Place',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                                if (sp['address'] != null && sp['address'].toString().isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    sp['address'].toString(),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF64748B),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const Icon(Icons.arrow_forward_ios_rounded, size: 12, color: Color(0xFFCBD5E1)),
                        ],
                      ),
                    ),
                  );
                }),
                Divider(height: 1, color: Colors.grey.shade100),
              ],
              if (recentCompletedRides.isNotEmpty) ...[
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  child: Text(
                    'RECENT DESTINATIONS',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.8,
                      color: Color(0xFF94A3B8),
                    ),
                  ),
                ),
                ...recentCompletedRides.map((ride) {
                  String title = '';
                  String subtitle = '';

                  if (ride.containsKey('dropAddress') && (ride['dropAddress'] ?? '').toString().isNotEmpty) {
                    final address = (ride['dropAddress'] ?? '').toString().trim();
                    final parts = address.split(',').map((p) => p.trim()).where((p) => p.isNotEmpty).toList();
                    if (parts.length <= 2) {
                      title = parts.join(', ');
                      subtitle = (ride['pickupAddress'] ?? 'Recent Ride').toString();
                    } else {
                      title = parts.take(2).join(', ');
                      subtitle = parts.sublist(2).join(', ');
                    }
                  } else {
                    title = (ride['title'] ?? 'Destination').toString();
                    subtitle = (ride['subtitle'] ?? '').toString();
                  }

                  final lat = double.tryParse((ride['dropLat'] ?? ride['drop_lat'] ?? '').toString());
                  final lng = double.tryParse((ride['dropLng'] ?? ride['drop_lng'] ?? '').toString());

                  return InkWell(
                    onTap: () => _onSelectLocationItem({
                      'name': title,
                      'address': (ride['dropAddress'] ?? ride['drop_address'] ?? title).toString(),
                      'latitude': lat,
                      'longitude': lng,
                      'type': 'popular',
                    }),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                      child: Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: const BoxDecoration(
                              color: Color(0xFFF1F5F9),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.access_time_rounded, size: 18, color: Color(0xFF334155)),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                                if (subtitle.isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    subtitle,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF64748B),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const Icon(Icons.arrow_forward_ios_rounded, size: 12, color: Color(0xFFCBD5E1)),
                        ],
                      ),
                    ),
                  );
                }),
                Divider(height: 1, color: Colors.grey.shade100),
              ],
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
                child: Row(
                  children: [
                    Icon(Icons.search_rounded, color: accentColor, size: 20),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        isPickup
                            ? 'Type to search any other pickup location...'
                            : 'Type to search any other destination...',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: Color(0xFF64748B),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    }


    final showList = _searchResults;

    return Container(

      constraints: const BoxConstraints(maxHeight: 280),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.12),
            blurRadius: 20,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: _isSearching
            ? const Padding(
                padding: EdgeInsets.all(24.0),
                child: Center(
                  child: CircularProgressIndicator(
                    color: Color(0xFF009048),
                    strokeWidth: 2.5,
                  ),
                ),
              )
            : ListView.separated(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(vertical: 8),
                itemCount: showList.length,
                separatorBuilder: (_, __) => Divider(
                  height: 1,
                  indent: 60,
                  endIndent: 16,
                  color: Colors.grey.shade100,
                ),
                itemBuilder: (context, index) {
                  final item = showList[index];
                  final type = item['type'] as String?;

                  IconData typeIcon;
                  switch (type) {
                    case 'home':
                      typeIcon = Icons.home_rounded;
                      break;
                    case 'work':
                      typeIcon = Icons.work_rounded;
                      break;
                    case 'airport':
                      typeIcon = Icons.local_airport_rounded;
                      break;
                    case 'station':
                      typeIcon = Icons.directions_railway_rounded;
                      break;
                    case 'popular':
                      typeIcon = Icons.stars_rounded;
                      break;
                    default:
                      typeIcon = Icons.location_on_rounded;
                  }

                  return InkWell(
                    onTap: () => _onSelectLocationItem(item),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 12),
                      child: Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              color: accentColor.withValues(alpha: 0.08),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              typeIcon,
                              size: 18,
                              color: accentColor,
                            ),
                          ),

                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item['name'] as String,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                                if ((item['address'] as String?)?.isNotEmpty ==
                                    true) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    item['address'] as String,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF64748B),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          Icon(Icons.north_west_rounded,
                              size: 14, color: Colors.grey.shade400),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Private widgets
// ---------------------------------------------------------------------------

class _RouteLoadingChip extends StatelessWidget {
  const _RouteLoadingChip();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: const Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: 16, height: 16,
            child: CircularProgressIndicator(
                strokeWidth: 2, color: Color(0xFF009048)),
          ),
          SizedBox(width: 10),
          Text('Finding best route...',
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF0F172A))),
        ],
      ),
    );
  }
}
