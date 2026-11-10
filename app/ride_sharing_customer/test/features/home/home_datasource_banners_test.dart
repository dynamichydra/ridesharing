import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ride_sharing_customer/core/network/dio_client.dart';
import 'package:ride_sharing_customer/core/services/storage_service.dart';
import 'package:ride_sharing_customer/core/session/rider_session_service.dart';
import 'package:ride_sharing_customer/features/home/data/datasources/home_datasource.dart';
import 'package:ride_sharing_customer/injection_container.dart';

class _MockAdapter implements HttpClientAdapter {
  ResponseBody Function(RequestOptions options) handler;

  _MockAdapter(this.handler);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

class _FakeStorageService implements StorageService {
  final Map<String, dynamic> _cache = {};
  String countryCode = 'IN';

  @override
  String getCountryCode() => countryCode;

  @override
  Future<void> setCountryCode(String code) async {
    countryCode = code;
  }

  @override
  Future<void> cacheData(String key, dynamic value) async {
    _cache[key] = value;
  }

  @override
  dynamic getCachedData(String key) => _cache[key];

  @override
  Future<String?> getToken() async => 'test-token';

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

class _FakeRiderSessionService implements RiderSessionService {
  RiderSession? _session;

  void setSession(RiderSession? session) {
    _session = session;
  }

  @override
  RiderSession? get cached => _session;

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

void main() {
  late _FakeStorageService storageService;
  late _FakeRiderSessionService sessionService;
  late Dio dio;
  late DioClient dioClient;
  late HomeDataSourceImpl dataSource;
  late _MockAdapter adapter;

  setUp(() async {
    storageService = _FakeStorageService();
    sessionService = _FakeRiderSessionService();

    await sl.reset();
    sl.registerSingleton<StorageService>(storageService);

    dio = Dio();
    dioClient = DioClient(dio);
    adapter = _MockAdapter(
      (_) => ResponseBody.fromString(
        jsonEncode({
          'SUCCESS': true,
          'MESSAGE': {
            'country': {'id': 'in-id', 'isoCode': 'IN'},
            'banners': [
              {
                'id': 'b-in-1',
                'countryId': 'in-id',
                'name': 'India Ride',
                'description': 'Save on IN rides',
                'imagePath': '/api/v1/dev-storage/promo-banners/in-1.png',
                'imageUrl':
                    'http://localhost:3000/api/v1/dev-storage/promo-banners/in-1.png',
                'actionType': 'apply_ride_coupon',
                'actionCategory': 'coupon',
                'actionTargetMode': 'ride_coupon',
                'navigationRoute': '/select-location',
                'navigationMode': 'push',
                'actionIconKey': 'ticket',
                'promoCode': 'FIRST50',
                'promoAppliesTo': 'ride',
                'position': 1,
              },
            ],
          },
        }),
        200,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      ),
    );
    dio.httpClientAdapter = adapter;
    dataSource = HomeDataSourceImpl(dioClient, storageService, sessionService);
  });

  tearDown(() async {
    await sl.reset();
  });

  test('fetches banners, caches per countryCode, and falls back to cache offline', () async {
    sessionService.setSession(
      const RiderSession(
        name: 'Asha',
        email: 'asha@example.com',
        countryCode: 'IN',
      ),
    );

    final liveBanners = await dataSource.getHomeBanners();
    expect(liveBanners, hasLength(1));
    expect(liveBanners.first.id, 'b-in-1');
    expect(liveBanners.first.actionTargetMode, 'ride_coupon');
    expect(liveBanners.first.effectiveTargetMode, 'ride_coupon');
    expect(liveBanners.first.effectiveRoute, '/select-location');
    expect(liveBanners.first.promoAppliesTo, 'ride');
    expect(storageService.getCachedData('home_banners_IN'), isNotNull);

    // Switch offline -> returns IN cached banner
    adapter.handler = (_) => throw DioException(
          requestOptions: RequestOptions(path: '/api/v1/promos/banners/active'),
          type: DioExceptionType.connectionTimeout,
        );
    final offlineInBanners = await dataSource.getHomeBanners();
    expect(offlineInBanners, hasLength(1));
    expect(offlineInBanners.first.id, 'b-in-1');

    // Switch rider to CA offline -> never leaks IN cache
    sessionService.setSession(
      const RiderSession(
        name: 'Alex',
        email: 'alex@example.com',
        countryCode: 'CA',
      ),
    );
    final offlineCaBanners = await dataSource.getHomeBanners();
    expect(offlineCaBanners, isEmpty);
  });

  test('server empty banner list overwrites previous cache cleanly', () async {
    sessionService.setSession(
      const RiderSession(
        name: 'Asha',
        email: 'asha@example.com',
        countryCode: 'IN',
      ),
    );

    final initial = await dataSource.getHomeBanners();
    expect(initial, hasLength(1));

    adapter.handler = (_) => ResponseBody.fromString(
          jsonEncode({
            'SUCCESS': true,
            'MESSAGE': {
              'country': {'id': 'in-id', 'isoCode': 'IN'},
              'banners': [],
            },
          }),
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        );

    final updated = await dataSource.getHomeBanners();
    expect(updated, isEmpty);

    // Offline afterwards still sees empty list instead of stale banner
    adapter.handler = (_) => throw DioException(
          requestOptions: RequestOptions(path: '/api/v1/promos/banners/active'),
          type: DioExceptionType.connectionError,
        );
    final offlineAfterDisable = await dataSource.getHomeBanners();
    expect(offlineAfterDisable, isEmpty);
  });
}
