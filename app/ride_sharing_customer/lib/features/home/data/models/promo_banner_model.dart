import '../../../../core/network/dio_client.dart';
import '../../domain/entities/promo_banner_entity.dart';

class PromoBannerModel extends PromoBannerEntity {
  const PromoBannerModel({
    required super.id,
    super.countryId,
    required super.name,
    required super.description,
    super.imageKey,
    super.imagePath,
    required super.imageUrl,
    required super.actionType,
    super.actionCategory,
    super.actionTargetMode,
    super.navigationRoute,
    super.navigationMode,
    super.actionIconKey,
    super.promoCode,
    super.promoAppliesTo,
    super.promoDescription,
    super.externalUrl,
    super.position,
  });

  /// Resolves banner image URLs across platforms:
  /// - Uses relative [imagePath] when present (dev local storage) against [apiBaseUrl]
  ///   so Android emulator/device requests hit the host LAN/emulator IP instead of localhost.
  /// - Rewrites localhost/127.0.0.1 URLs against [apiBaseUrl] when [imagePath] is omitted.
  /// - Leaves external CDN/S3 HTTPS URLs untouched.
  static String resolveBannerImageUrl({
    required String imageUrl,
    String? imagePath,
    String? apiBaseUrl,
  }) {
    final base = apiBaseUrl ?? DioClient.baseUrl;
    final baseUri = Uri.tryParse(base);
    final hasValidOrigin =
        baseUri != null && baseUri.hasScheme && baseUri.host.isNotEmpty;

    final cleanPath = imagePath?.trim() ?? '';
    if (cleanPath.startsWith('/') && hasValidOrigin) {
      return '${baseUri.origin}$cleanPath';
    }

    final cleanUrl = imageUrl.trim();
    if (cleanUrl.isEmpty) {
      return '';
    }

    if (cleanUrl.startsWith('/') && hasValidOrigin) {
      return '${baseUri.origin}$cleanUrl';
    }

    final parsedUrl = Uri.tryParse(cleanUrl);
    if (parsedUrl != null &&
        hasValidOrigin &&
        (parsedUrl.host == 'localhost' || parsedUrl.host == '127.0.0.1')) {
      return parsedUrl
          .replace(
            scheme: baseUri.scheme,
            host: baseUri.host,
            port: baseUri.hasPort ? baseUri.port : null,
          )
          .toString();
    }

    return cleanUrl;
  }

  String resolvedImageUrl({String? apiBaseUrl}) => resolveBannerImageUrl(
        imageUrl: imageUrl,
        imagePath: imagePath,
        apiBaseUrl: apiBaseUrl,
      );

  bool isSvgUrl({String? apiBaseUrl}) {
    final url = resolvedImageUrl(apiBaseUrl: apiBaseUrl);
    final uri = Uri.tryParse(url);
    final path = (uri?.path ?? url).toLowerCase();
    return path.endsWith('.svg');
  }

  factory PromoBannerModel.fromJson(
    Map<String, dynamic> json, {
    String? apiBaseUrl,
  }) {
    final promoSummary = json['promoSummary'] is Map
        ? Map<String, dynamic>.from(json['promoSummary'] as Map)
        : null;

    final rawImageUrl = json['imageUrl']?.toString() ?? '';
    final rawImagePath = json['imagePath']?.toString();
    final resolved = resolveBannerImageUrl(
      imageUrl: rawImageUrl,
      imagePath: rawImagePath,
      apiBaseUrl: apiBaseUrl,
    );

    final rawAppliesTo = json['promoAppliesTo']?.toString() ??
        promoSummary?['appliesTo']?.toString();

    return PromoBannerModel(
      id: json['id']?.toString() ?? '',
      countryId: json['countryId']?.toString(),
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      imageKey: json['imageKey']?.toString(),
      imagePath: rawImagePath,
      imageUrl: resolved.isNotEmpty ? resolved : rawImageUrl,
      actionType: json['actionType']?.toString() ?? 'none',
      actionCategory: json['actionCategory']?.toString(),
      actionTargetMode: json['actionTargetMode']?.toString(),
      navigationRoute: json['navigationRoute']?.toString(),
      navigationMode: json['navigationMode']?.toString(),
      actionIconKey: json['actionIconKey']?.toString(),
      promoCode: json['promoCode']?.toString(),
      promoAppliesTo: rawAppliesTo,
      promoDescription: promoSummary?['description']?.toString() ??
          json['promoDescription']?.toString(),
      externalUrl: json['externalUrl']?.toString(),
      position: (json['position'] as num?)?.toInt() ?? 1,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'countryId': countryId,
        'name': name,
        'description': description,
        'imageKey': imageKey,
        'imagePath': imagePath,
        'imageUrl': imageUrl,
        'actionType': actionType,
        'actionCategory': actionCategory,
        'actionTargetMode': actionTargetMode,
        'navigationRoute': navigationRoute,
        'navigationMode': navigationMode,
        'actionIconKey': actionIconKey,
        'promoCode': promoCode,
        'promoAppliesTo': promoAppliesTo,
        'promoDescription': promoDescription,
        'externalUrl': externalUrl,
        'position': position,
      };
}
