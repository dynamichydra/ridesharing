import 'dart:convert';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/constants/constants.dart';
import '../../../../core/services/storage_service.dart';
import '../../../../core/session/rider_session_service.dart';
import '../../../location/services/location_service.dart';
import '../models/promo_banner_model.dart';


abstract class HomeDataSource {
  Future<LatLng> getCurrentLocation();
  Future<List<Map<String, dynamic>>> searchPlaces(String query);
  Future<List<Map<String, dynamic>>> getSavedPlaces();
  Future<List<Map<String, dynamic>>> getRecentRides();
  Future<List<PromoBannerModel>> getHomeBanners({String? countryCode});
}

class HomeDataSourceImpl implements HomeDataSource {
  final DioClient _dioClient;
  final StorageService _storageService;
  final RiderSessionService _riderSessionService;

  HomeDataSourceImpl(
    this._dioClient,
    this._storageService,
    this._riderSessionService,
  );

  @override
  Future<LatLng> getCurrentLocation() async {
    try {
      final locationService = LocationService();
      final currentLoc = await locationService.getCurrentLocation();
      if (currentLoc != null) {
        return currentLoc;
      }
    } catch (_) {}
    // Default fallback coordinates (Kolkata City Center)
    return const LatLng(22.5726, 88.3639);
  }


  @override
  Future<List<Map<String, dynamic>>> searchPlaces(String query) async {
    final list = await _dioClient.getMockData(AppMockAssets.rides) as List<dynamic>;
    if (query.isEmpty) {
      return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    }
    return list
        .where((e) =>
            e['name'].toString().toLowerCase().contains(query.toLowerCase()) ||
            e['address'].toString().toLowerCase().contains(query.toLowerCase()))
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  @override
  Future<List<Map<String, dynamic>>> getSavedPlaces() async {
    try {
      final response = await _dioClient.dio.get('/api/v1/saved-places');
      if (response.data['SUCCESS'] == true && response.data['MESSAGE'] is List) {
        final List<dynamic> list = response.data['MESSAGE'];
        return list.map((e) {
          final item = Map<String, dynamic>.from(e as Map);
          return {
            'id': item['id']?.toString() ?? '',
            'type': item['label']?.toString() ?? 'favorite',
            'name': item['name']?.toString() ?? (item['label']?.toString() ?? 'Place'),
            'address': item['address']?.toString() ?? '',
            'latitude': double.tryParse(item['lat']?.toString() ?? '') ?? 0.0,
            'longitude': double.tryParse(item['lng']?.toString() ?? '') ?? 0.0,
            'isDefaultPickup': item['isDefaultPickup'] == true,
          };
        }).toList();
      }
    } catch (_) {}

    try {
      final response = await _dioClient.getMockData(AppMockAssets.users);
      final user = Map<String, dynamic>.from(response as Map);
      final saved = user['saved_places'] as List? ?? [];
      return saved.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } catch (_) {
      return [];
    }
  }

  @override
  Future<List<Map<String, dynamic>>> getRecentRides() async {
    try {
      final response = await _dioClient.dio.get(
        '/api/v1/riders/rides',
        queryParameters: {'status': 'completed', 'limit': 10},
      );
      if (response.data['SUCCESS'] == true) {
        final List<dynamic> list = response.data['MESSAGE'] ?? response.data['DATA'] ?? [];
        final mappedList = list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        // Ensure only completed rides with valid drop coordinates/addresses are returned
        return mappedList.where((r) => (r['status'] ?? '').toString().toLowerCase() == 'completed').toList();
      }
    } catch (_) {}
    return [];
  }

  @override
  Future<List<PromoBannerModel>> getHomeBanners({String? countryCode}) async {
    final rawCode = countryCode ??
        _riderSessionService.cached?.countryCode ??
        _storageService.getCountryCode();
    final resolvedCountryCode =
        rawCode.trim().isNotEmpty ? rawCode.trim().toUpperCase() : 'IN';
    final cacheKey = 'home_banners_$resolvedCountryCode';

    try {
      final response = await _dioClient.dio.get(
        '/api/v1/promos/banners/active',
        queryParameters: {'countryCode': resolvedCountryCode},
      );
      final body = response.data;
      if (body is Map && body['SUCCESS'] == true && body['MESSAGE'] is Map) {
        final message = Map<String, dynamic>.from(body['MESSAGE'] as Map);
        final countryMap = message['country'] is Map
            ? Map<String, dynamic>.from(message['country'] as Map)
            : null;
        final serverCountryCode =
            countryMap?['isoCode']?.toString().trim().toUpperCase();
        final effectiveCacheKey =
            (serverCountryCode != null && serverCountryCode.isNotEmpty)
                ? 'home_banners_$serverCountryCode'
                : cacheKey;

        final rawBanners = message['banners'] is List
            ? (message['banners'] as List)
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : <Map<String, dynamic>>[];

        await _storageService.cacheData(
          effectiveCacheKey,
          jsonEncode(rawBanners),
        );

        return rawBanners
            .map((e) => PromoBannerModel.fromJson(e))
            .toList();
      }
    } catch (_) {}

    try {
      final cached = _storageService.getCachedData(cacheKey);
      if (cached != null) {
        final decoded = cached is String ? jsonDecode(cached) : cached;
        if (decoded is List) {
          return decoded
              .whereType<Map>()
              .map(
                (e) => PromoBannerModel.fromJson(Map<String, dynamic>.from(e)),
              )
              .toList();
        }
      }
    } catch (_) {}

    return const [];
  }
}
