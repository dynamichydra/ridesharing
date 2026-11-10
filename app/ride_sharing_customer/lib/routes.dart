import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'core/services/storage_service.dart';
import 'injection_container.dart';

// Import Pages
import 'features/home/presentation/pages/main_layout.dart';
import 'features/auth/presentation/pages/splash_page.dart';
import 'features/auth/presentation/pages/onboarding_page.dart';
import 'features/auth/presentation/pages/location_permission_page.dart';
import 'features/auth/presentation/pages/login_page.dart';
import 'features/auth/presentation/pages/signup_page.dart';
import 'features/auth/presentation/pages/otp_page.dart';
import 'features/auth/presentation/pages/forgot_password_page.dart';
import 'features/auth/presentation/pages/region_unavailable_page.dart';
import 'core/region/region_guard.dart';
import 'features/home/presentation/pages/home_page.dart';
import 'features/booking/presentation/pages/select_location_page.dart';
import 'features/booking/presentation/pages/ride_options_page.dart';
import 'features/location/presentation/pages/pick_location_map_page.dart';
import 'features/booking/presentation/pages/promo_codes_page.dart';
import 'features/ride_tracking/presentation/pages/ride_tracking_page.dart';
import 'features/wallet/presentation/pages/wallet_page.dart';
import 'features/wallet/presentation/pages/add_funds_page.dart';
import 'features/notifications/presentation/pages/notifications_page.dart';
import 'features/profile/presentation/pages/profile_page.dart';
import 'features/profile/presentation/pages/edit_profile_page.dart';
import 'features/profile/presentation/pages/saved_places_page.dart';
import 'features/profile/presentation/pages/payment_methods_page.dart';
import 'features/profile/presentation/pages/help_page.dart';
import 'features/profile/presentation/pages/settings_page.dart';
import 'features/profile/presentation/pages/ride_history_page.dart';
import 'features/subscription/presentation/pages/subscription_management_page.dart';
import 'features/wallet/presentation/pages/transactions_page.dart';
import 'features/chat/presentation/pages/ride_chat_page.dart';
import 'features/safety/presentation/pages/trusted_contacts_page.dart';
import 'features/profile/presentation/pages/ride_details_page.dart';

class AppRoutes {
  static const String splash = '/';
  static const String onboarding = '/onboarding';
  static const String locationPermission = '/location-permission';
  static const String login = '/login';
  static const String signup = '/signup';
  static const String otp = '/otp';
  static const String forgotPassword = '/forgot-password';
  static const String regionUnavailable = '/region-unavailable';
  static const String home = '/home';
  static const String selectLocation = '/select-location';
  static const String rideOptions = '/ride-options';
  static const String promoCodes = '/promo-codes';
  static const String rideTracking = '/ride-tracking';
  static const String wallet = '/wallet';
  static const String addFunds = '/add-funds';
  static const String notifications = '/notifications';
  static const String profile = '/profile';
  static const String pickLocationMap = '/pick-location-map';
  static const String editProfile = '/edit-profile';
  static const String savedPlaces = '/saved-places';
  static const String paymentMethods = '/payment-methods';
  static const String help = '/help';
  static const String settings = '/settings';
  static const String subscription = '/subscription';
  static const String rideHistory = '/ride-history';
  static const String transactions = '/transactions';
  static const String rideChat = '/ride-chat';
  static const String trustedContacts = '/trusted-contacts';
  static const String rideDetails = '/ride-details/:id';


  // Root navigator key — sub-pages use this to push on top of the shell
  static final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>(debugLabel: 'root');
  static GlobalKey<NavigatorState> get navigatorKey => _rootNavigatorKey;

  static final GoRouter router = GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: splash,
    redirect: (context, state) async {
      // The region block screen is reachable logged in or out and must never be redirected away.
      if (state.matchedLocation == regionUnavailable) return null;
      final storage = sl<StorageService>();
      final token = await storage.getToken();
      final isLoggedIn = token != null;

      final authPaths = [
        login,
        signup,
        forgotPassword,
        otp,
        onboarding,
        splash,
        locationPermission,
      ];
      final isGoingToAuth = authPaths.contains(state.matchedLocation);

      if (!isLoggedIn && !isGoingToAuth) {
        return login;
      }
      if (isLoggedIn &&
          isGoingToAuth &&
          state.matchedLocation != splash &&
          state.matchedLocation != signup &&
          state.matchedLocation != onboarding) {
        return home;
      }
      return null;
    },
    routes: [
      GoRoute(path: splash, builder: (context, state) => const SplashPage()),
      GoRoute(
        path: onboarding,
        builder: (context, state) => const OnboardingPage(),
      ),
      GoRoute(
        path: locationPermission,
        builder: (context, state) {
          final onGranted = state.extra as VoidCallback?;
          return LocationPermissionPage(onPermissionGranted: onGranted);
        },
      ),
      GoRoute(path: login, builder: (context, state) => const LoginPage()),
      GoRoute(
        path: regionUnavailable,
        builder: (context, state) => RegionUnavailablePage(result: state.extra as RegionResult?),
      ),
      GoRoute(path: signup, builder: (context, state) => const SignupPage()),
      GoRoute(
        path: otp,
        builder: (context, state) {
          final phone = state.extra as String? ?? '';
          return OtpPage(phoneNumber: phone);
        },
      ),
      GoRoute(
        path: forgotPassword,
        builder: (context, state) => const ForgotPasswordPage(),
      ),
      // StatefulShellRoute preserves the state of all 4 main tabs (Map, history, wallet, profile)
      // preventing unnecessary re-creation of Google Map and avoiding loading flickers
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return MainLayout(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(path: home, builder: (context, state) => const HomePage()),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: rideHistory,
                builder: (context, state) => const RideHistoryPage(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: wallet,
                builder: (context, state) => const WalletPage(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: profile,
                builder: (context, state) => const ProfilePage(),
                routes: [
                  GoRoute(
                    parentNavigatorKey: _rootNavigatorKey,
                    path: 'settings',
                    builder: (context, state) => const SettingsPage(),
                  ),
                  GoRoute(
                    parentNavigatorKey: _rootNavigatorKey,
                    path: 'subscription',
                    builder: (context, state) => const SubscriptionManagementPage(),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
      // Sub-pages: parentNavigatorKey forces them onto the root navigator
      // so they render full-screen WITHOUT the bottom nav bar
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: addFunds,
        builder: (context, state) {
          final extra = state.extra is Map ? Map<String, dynamic>.from(state.extra as Map) : null;
          final promoCode =
              state.uri.queryParameters['promoCode'] ??
              extra?['promoCode']?.toString();
          return AddFundsPage(initialCouponCode: promoCode);
        },
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: transactions,
        builder: (context, state) => const TransactionsPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: editProfile,
        builder: (context, state) => const EditProfilePage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: savedPlaces,
        builder: (context, state) => const SavedPlacesPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: paymentMethods,
        builder: (context, state) => const PaymentMethodsPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: pickLocationMap,
        builder: (context, state) => const PickLocationMapPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: help,
        builder: (context, state) => const HelpPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: settings,
        builder: (context, state) => const SettingsPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: subscription,
        builder: (context, state) => const SubscriptionManagementPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: selectLocation,
        builder: (context, state) {
          final extra = state.extra is Map ? Map<String, dynamic>.from(state.extra as Map) : null;
          final preferredVehicle =
              state.uri.queryParameters['vehicle'] ??
              extra?['preferredVehicleType']?.toString();
          return SelectLocationPage(
            initialLocation: extra,
            preferredVehicleType: preferredVehicle,
          );
        },
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: rideOptions,
        builder: (context, state) => const RideOptionsPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: promoCodes,
        builder: (context, state) {
          final extra = state.extra is Map ? Map<String, dynamic>.from(state.extra as Map) : null;
          final section =
              state.uri.queryParameters['section'] ??
              extra?['section']?.toString();
          return PromoCodesPage(initialSection: section);
        },
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: rideTracking,
        builder: (context, state) => const RideTrackingPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: notifications,
        builder: (context, state) => const NotificationsPage(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: rideChat,
        builder: (context, state) {
          final extra = state.extra is Map ? Map<String, dynamic>.from(state.extra as Map) : <String, dynamic>{};
          return CustomerRideChatPage(
            rideId: extra['rideId']?.toString() ?? '',
            otherPartyName: extra['name']?.toString() ?? 'Driver',
            otherPartyAvatar: extra['avatar']?.toString(),
            otherPartyPhone: extra['phone']?.toString(),
          );
        },
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: trustedContacts,
        builder: (context, state) => const TrustedContactsPage(),
      ),

      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/ride-details/:id',
        builder: (context, state) {
          final id = state.pathParameters['id'] ?? '';
          return RideDetailsPage(rideId: id);
        },
      ),
    ],
  );

  /// Sends the rider to the region block screen whenever a check fails after start-up
  /// (resume, or the API rejecting a request with a region error code).
  static void listenForRegionBlocks() {
    sl<RegionGuard>().onBlocked.listen((result) {
      if (result.needsLocationPermission) return; // splash/permission page handles this
      final current = router.routerDelegate.currentConfiguration.uri.path;
      if (current != regionUnavailable) router.go(regionUnavailable, extra: result);
    });
  }
}

