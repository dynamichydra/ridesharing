import 'dart:async';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shimmer/shimmer.dart';
import '../../data/models/promo_banner_model.dart';
import '../../domain/entities/promo_banner_entity.dart';

class PromoBannerCarousel extends StatefulWidget {
  final List<PromoBannerEntity> banners;
  final ValueChanged<PromoBannerEntity> onBannerTap;
  final Duration autoSlideInterval;

  const PromoBannerCarousel({
    super.key,
    required this.banners,
    required this.onBannerTap,
    this.autoSlideInterval = const Duration(seconds: 4),
  });

  @override
  State<PromoBannerCarousel> createState() => _PromoBannerCarouselState();
}

class _PromoBannerCarouselState extends State<PromoBannerCarousel> {
  static const int _infiniteMultiplier = 1000;

  PageController? _pageController;
  Timer? _promoTimer;
  int _currentPageIndex = 0;
  int _activePromoPage = 0;
  bool _isUserDragging = false;

  @override
  void initState() {
    super.initState();
    _initCarousel();
  }

  @override
  void didUpdateWidget(covariant PromoBannerCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_didBannersChange(oldWidget.banners, widget.banners)) {
      _disposeCarouselController();
      _initCarousel();
    }
  }

  bool _didBannersChange(
    List<PromoBannerEntity> a,
    List<PromoBannerEntity> b,
  ) {
    if (a.length != b.length) return true;
    for (int i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return true;
    }
    return false;
  }

  void _initCarousel() {
    _promoTimer?.cancel();
    _activePromoPage = 0;

    if (widget.banners.length <= 1) {
      _currentPageIndex = 0;
      return;
    }

    _currentPageIndex = (_infiniteMultiplier ~/ 2) * widget.banners.length;
    _pageController = PageController(initialPage: _currentPageIndex);
    _startAutoSlide();
  }

  void _startAutoSlide() {
    _promoTimer?.cancel();
    if (widget.banners.length <= 1) return;

    _promoTimer = Timer.periodic(widget.autoSlideInterval, (_) {
      if (!mounted ||
          _isUserDragging ||
          _pageController == null ||
          !_pageController!.hasClients ||
          widget.banners.length <= 1) {
        return;
      }
      _currentPageIndex++;
      _pageController!.animateToPage(
        _currentPageIndex,
        duration: const Duration(milliseconds: 650),
        curve: Curves.easeInOutCubic,
      );
    });
  }

  void _disposeCarouselController() {
    _promoTimer?.cancel();
    _promoTimer = null;
    _pageController?.dispose();
    _pageController = null;
  }

  @override
  void dispose() {
    _disposeCarouselController();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.banners.isEmpty) {
      return const SizedBox.shrink();
    }

    if (widget.banners.length == 1) {
      return AspectRatio(
        aspectRatio: 2.15,
        child: _buildBannerCard(widget.banners.first),
      );
    }

    return AspectRatio(
      aspectRatio: 2.15,
      child: Stack(
        alignment: Alignment.bottomCenter,
        children: [
          NotificationListener<ScrollNotification>(
            onNotification: (notification) {
              if (notification is ScrollStartNotification &&
                  notification.dragDetails != null) {
                _isUserDragging = true;
              } else if (notification is ScrollEndNotification) {
                _isUserDragging = false;
              }
              return false;
            },
            child: PageView.builder(
              controller: _pageController,
              onPageChanged: (index) {
                _currentPageIndex = index;
                setState(() {
                  _activePromoPage = index % widget.banners.length;
                });
              },
              itemBuilder: (context, index) {
                final banner = widget.banners[index % widget.banners.length];
                return _buildBannerCard(banner);
              },
            ),
          ),
          Positioned(
            bottom: 12,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: List.generate(
                widget.banners.length,
                (index) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 3),
                  child: GestureDetector(
                    onTap: () {
                      final controller = _pageController;
                      if (controller == null || !controller.hasClients) return;
                      final currentGroup =
                          _currentPageIndex -
                          (_currentPageIndex % widget.banners.length);
                      final targetIndex = currentGroup + index;
                      controller.animateToPage(
                        targetIndex,
                        duration: const Duration(milliseconds: 350),
                        curve: Curves.easeInOut,
                      );
                    },
                    child: _buildDot(isActive: _activePromoPage == index),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBannerCard(PromoBannerEntity banner) {
    final card = Container(
      margin: const EdgeInsets.symmetric(horizontal: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: _BannerMedia(banner: banner),
      ),
    );

    if (!banner.isTappable) {
      return card;
    }

    return InkWell(
      onTap: () => widget.onBannerTap(banner),
      borderRadius: BorderRadius.circular(20),
      child: card,
    );
  }

  Widget _buildDot({required bool isActive}) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      width: isActive ? 18 : 6,
      height: 6,
      decoration: BoxDecoration(
        color: isActive
            ? const Color(0xFF009048)
            : Colors.white.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(3),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.15),
            blurRadius: 2,
            offset: const Offset(0, 1),
          ),
        ],
      ),
    );
  }
}

class _BannerMedia extends StatelessWidget {
  final PromoBannerEntity banner;

  const _BannerMedia({required this.banner});

  @override
  Widget build(BuildContext context) {
    final resolvedUrl = banner is PromoBannerModel
        ? (banner as PromoBannerModel).resolvedImageUrl()
        : PromoBannerModel.resolveBannerImageUrl(
            imageUrl: banner.imageUrl,
            imagePath: banner.imagePath,
          );

    if (resolvedUrl.isEmpty) {
      return _BannerFallbackCard(banner: banner);
    }

    final uri = Uri.tryParse(resolvedUrl);
    final isSvg = (uri?.path ?? resolvedUrl).toLowerCase().endsWith('.svg');

    if (isSvg) {
      return SvgPicture.network(
        resolvedUrl,
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        placeholderBuilder: (_) => const _BannerShimmer(),
        errorBuilder: (_, _, _) => _BannerFallbackCard(banner: banner),
      );
    }

    return CachedNetworkImage(
      imageUrl: resolvedUrl,
      width: double.infinity,
      height: double.infinity,
      fit: BoxFit.cover,
      placeholder: (_, _) => const _BannerShimmer(),
      errorWidget: (_, _, _) => _BannerFallbackCard(banner: banner),
    );
  }
}

class _BannerShimmer extends StatelessWidget {
  const _BannerShimmer();

  @override
  Widget build(BuildContext context) {
    return Shimmer.fromColors(
      baseColor: const Color(0xFFE2E8F0),
      highlightColor: const Color(0xFFF8FAFC),
      child: Container(
        width: double.infinity,
        height: double.infinity,
        color: const Color(0xFFE2E8F0),
      ),
    );
  }
}

class _BannerFallbackCard extends StatelessWidget {
  final PromoBannerEntity banner;

  const _BannerFallbackCard({required this.banner});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      height: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF009048), Color(0xFF006B35)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (banner.name.isNotEmpty)
            Text(
              banner.name,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.w800,
                height: 1.2,
              ),
            ),
          if (banner.description.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              banner.description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.9),
                fontSize: 13,
                fontWeight: FontWeight.w500,
                height: 1.35,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

