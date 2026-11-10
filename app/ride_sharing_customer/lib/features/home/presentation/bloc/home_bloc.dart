import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../domain/entities/promo_banner_entity.dart';
import '../../domain/repositories/home_repository.dart';

// ==========================================
// Home Events
// ==========================================
abstract class HomeEvent extends Equatable {
  const HomeEvent();

  @override
  List<Object?> get props => [];
}

class LoadHomeData extends HomeEvent {}

class RefreshHomeBanners extends HomeEvent {
  final String? countryCode;

  const RefreshHomeBanners({this.countryCode});

  @override
  List<Object?> get props => [countryCode];
}

class SearchPlacesQueryChanged extends HomeEvent {
  final String query;

  const SearchPlacesQueryChanged(this.query);

  @override
  List<Object?> get props => [query];
}

// ==========================================
// Home States
// ==========================================
abstract class HomeState extends Equatable {
  const HomeState();

  @override
  List<Object?> get props => [];
}

class HomeInitial extends HomeState {}

class HomeLoading extends HomeState {}

class HomeLoaded extends HomeState {
  final LatLng currentPosition;
  final List<Map<String, dynamic>> savedPlaces;
  final List<Map<String, dynamic>> recentRides;
  final List<Map<String, dynamic>> searchResults;
  final List<PromoBannerEntity> promoBanners;

  const HomeLoaded({
    required this.currentPosition,
    required this.savedPlaces,
    this.recentRides = const [],
    this.searchResults = const [],
    this.promoBanners = const [],
  });

  HomeLoaded copyWith({
    LatLng? currentPosition,
    List<Map<String, dynamic>>? savedPlaces,
    List<Map<String, dynamic>>? recentRides,
    List<Map<String, dynamic>>? searchResults,
    List<PromoBannerEntity>? promoBanners,
  }) {
    return HomeLoaded(
      currentPosition: currentPosition ?? this.currentPosition,
      savedPlaces: savedPlaces ?? this.savedPlaces,
      recentRides: recentRides ?? this.recentRides,
      searchResults: searchResults ?? this.searchResults,
      promoBanners: promoBanners ?? this.promoBanners,
    );
  }

  @override
  List<Object?> get props => [
        currentPosition,
        savedPlaces,
        recentRides,
        searchResults,
        promoBanners,
      ];
}

class HomeError extends HomeState {
  final String message;

  const HomeError(this.message);

  @override
  List<Object?> get props => [message];
}

// ==========================================
// Home BLoC
// ==========================================
class HomeBloc extends Bloc<HomeEvent, HomeState> {
  final HomeRepository _homeRepository;

  HomeBloc(this._homeRepository) : super(HomeInitial()) {
    on<LoadHomeData>(_onLoadHomeData);
    on<RefreshHomeBanners>(_onRefreshHomeBanners);
    on<SearchPlacesQueryChanged>(_onSearchPlacesQueryChanged);
  }

  Future<void> _onLoadHomeData(LoadHomeData event, Emitter<HomeState> emit) async {
    if (state is! HomeLoaded) {
      emit(HomeLoading());
    }
    try {
      final results = await Future.wait<dynamic>([
        _homeRepository.getCurrentLocation(),
        _homeRepository.getSavedPlaces(),
        _homeRepository.getRecentRides(),
        _homeRepository
            .getHomeBanners()
            .catchError((_) => <PromoBannerEntity>[]),
      ]);
      final position = results[0] as LatLng;
      final saved = results[1] as List<Map<String, dynamic>>;
      final recent = results[2] as List<Map<String, dynamic>>;
      final banners = results[3] as List<PromoBannerEntity>;
      final currentState = state;
      emit(HomeLoaded(
        currentPosition: position,
        savedPlaces: saved,
        recentRides: recent,
        searchResults: currentState is HomeLoaded ? currentState.searchResults : const [],
        promoBanners: banners,
      ));
    } catch (e) {
      if (state is! HomeLoaded) {
        emit(HomeError(e.toString()));
      }
    }
  }

  Future<void> _onRefreshHomeBanners(
    RefreshHomeBanners event,
    Emitter<HomeState> emit,
  ) async {
    final currentState = state;
    if (currentState is HomeLoaded) {
      try {
        final banners = await _homeRepository.getHomeBanners(
          countryCode: event.countryCode,
        );
        emit(currentState.copyWith(promoBanners: banners));
      } catch (_) {
        // Keep existing banners cleanly on refresh failure
      }
    }
  }

  Future<void> _onSearchPlacesQueryChanged(SearchPlacesQueryChanged event, Emitter<HomeState> emit) async {
    final currentState = state;
    if (currentState is HomeLoaded) {
      try {
        final results = await _homeRepository.searchPlaces(event.query);
        emit(currentState.copyWith(searchResults: results));
      } catch (_) {
        // Suppress search errors to preserve map state
      }
    }
  }
}
