import 'package:equatable/equatable.dart';
import 'promo_banner_action_catalog.dart';

class PromoBannerEntity extends Equatable {
  final String id;
  final String? countryId;
  final String name;
  final String description;
  final String? imageKey;
  final String? imagePath;
  final String imageUrl;
  final String actionType;
  final String? actionCategory;
  final String? actionTargetMode;
  final String? navigationRoute;
  final String? navigationMode;
  final String? actionIconKey;
  final String? promoCode;
  final String? promoAppliesTo;
  final String? promoDescription;
  final String? externalUrl;
  final int position;

  const PromoBannerEntity({
    required this.id,
    this.countryId,
    required this.name,
    required this.description,
    this.imageKey,
    this.imagePath,
    required this.imageUrl,
    required this.actionType,
    this.actionCategory,
    this.actionTargetMode,
    this.navigationRoute,
    this.navigationMode,
    this.actionIconKey,
    this.promoCode,
    this.promoAppliesTo,
    this.promoDescription,
    this.externalUrl,
    this.position = 1,
  });

  String get effectiveTargetMode => PromoBannerActionCatalog.resolveTargetMode(
        actionType: actionType,
        actionTargetMode: actionTargetMode,
        promoAppliesTo: promoAppliesTo,
      );

  String? get effectiveRoute => PromoBannerActionCatalog.resolveRoute(
        actionType: actionType,
        navigationRoute: navigationRoute,
      );

  String get effectiveNavigationMode =>
      PromoBannerActionCatalog.resolveNavigationMode(
        actionType: actionType,
        navigationMode: navigationMode,
      );

  bool get isTappable {
    switch (effectiveTargetMode) {
      case 'navigation':
        final route = effectiveRoute;
        return route != null && route.startsWith('/');
      case 'ride_coupon':
      case 'wallet_coupon':
        return promoCode != null && promoCode!.trim().isNotEmpty;
      case 'external_url':
        return externalUrl != null && externalUrl!.trim().isNotEmpty;
      case 'none':
      default:
        return false;
    }
  }

  @override
  List<Object?> get props => [
        id,
        countryId,
        name,
        description,
        imageKey,
        imagePath,
        imageUrl,
        actionType,
        actionCategory,
        actionTargetMode,
        navigationRoute,
        navigationMode,
        actionIconKey,
        promoCode,
        promoAppliesTo,
        promoDescription,
        externalUrl,
        position,
      ];
}
