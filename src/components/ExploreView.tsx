import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  AreaId,
  FoodCategory,
  FoodSpot,
  PriceRangeId,
  ReferenceSpot,
  SortOption,
  TimePreviewMode,
} from '../types';
import {
  AREA_THEMES,
  CATEGORY_LABELS,
  PRICE_RANGE_OPTIONS,
} from '../data/resortData';
import {
  Coordinates,
  calculateDistanceMeters,
  estimateWalkMinutes,
  formatDistance,
  formatYen,
  getOpenStatus,
  getReservationMeta,
  matchesPriceRange,
} from '../utils/geoAndTime';
import { FoodImage } from './FoodImage';

interface ExploreViewProps {
  area: AreaId;
  spots: FoodSpot[];
  referenceSpots: ReferenceSpot[];
  selectedRefSpot: ReferenceSpot;
  onSelectRefSpot: (spot: ReferenceSpot) => void;
  gpsCoords: Coordinates | null;
  useGps: boolean;
  gpsLoading: boolean;
  gpsError: string | null;
  onToggleGps: () => void;
  timeMode: TimePreviewMode;
  onChangeTimeMode: (mode: TimePreviewMode) => void;
  activeMinutes: number;
  displayTime: string;
  savedIds: Set<string>;
  onToggleSave: (spot: FoodSpot) => void;
  onSelectSpot: (spot: FoodSpot) => void;
}

const CATEGORIES: ('all' | FoodCategory)[] = [
  'all',
  'churros_sweets',
  'meat_savory',
  'popcorn',
  'drink',
  'restaurant',
  'bakery_cafe',
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'nearest', label: '近い順' },
  { id: 'trending', label: '流行り順' },
  { id: 'rating', label: '高評価順' },
  { id: 'cheapest', label: '安い順' },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  area,
  spots,
  referenceSpots,
  selectedRefSpot,
  onSelectRefSpot,
  gpsCoords,
  useGps,
  gpsLoading,
  gpsError,
  onToggleGps,
  timeMode,
  onChangeTimeMode,
  activeMinutes,
  displayTime,
  savedIds,
  onToggleSave,
  onSelectSpot,
}) => {
  const theme = AREA_THEMES[area];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | FoodCategory>('all');
  const [selectedPrice, setSelectedPrice] = useState<PriceRangeId>('all');
  const [sortBy, setSortBy] = useState<SortOption>('nearest');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyLimited, setOnlyLimited] = useState(false);
  const [onlyMobileOrder, setOnlyMobileOrder] = useState(false);
  const [showRefPicker, setShowRefPicker] = useState(false);

  const originCoords: Coordinates =
    useGps && gpsCoords
      ? gpsCoords
      : { lat: selectedRefSpot.lat, lng: selectedRefSpot.lng };

  const enrichedSpots = useMemo(() => {
    return spots
      .filter((spot) => spot.area === area)
      .map((spot) => {
        const distance = calculateDistanceMeters(originCoords, {
          lat: spot.lat,
          lng: spot.lng,
        });
        const walkMinutes = estimateWalkMinutes(distance);
        const openInfo = getOpenStatus(spot.openTime, spot.closeTime, activeMinutes);
        return { spot, distance, walkMinutes, openInfo };
      });
  }, [spots, area, originCoords, activeMinutes]);

  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedSpots.filter(({ spot, openInfo }) => {
      if (selectedCategory !== 'all' && spot.category !== selectedCategory) {
        return false;
      }
      if (!matchesPriceRange(spot.price, selectedPrice)) {
        return false;
      }
      if (onlyOpen && openInfo.status === 'closed') {
        return false;
      }
      if (onlyLimited && !spot.isLimited) {
        return false;
      }
      if (onlyMobileOrder && !spot.mobileOrder) {
        return false;
      }
      if (q) {
        const target =
          `${spot.signatureItem} ${spot.shopName} ${spot.subArea} ${spot.description} ${spot.menus
            .map((m) => m.name)
            .join(' ')}`.toLowerCase();
        if (!target.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'nearest':
          return a.distance - b.distance;
        case 'trending':
          return b.spot.trendScore - a.spot.trendScore || b.spot.rating - a.spot.rating;
        case 'rating':
          return b.spot.rating - a.spot.rating || b.spot.reviewCount - a.spot.reviewCount;
        case 'cheapest':
          return a.spot.price - b.spot.price || a.distance - b.distance;
      }
    });
  }, [
    enrichedSpots,
    selectedCategory,
    selectedPrice,
    onlyOpen,
    onlyLimited,
    onlyMobileOrder,
    searchQuery,
    sortBy,
  ]);

  const recommendation = useMemo(() => {
    if (filteredSpots.length === 0) return null;
    // Prefer open spots with highest combined trend + rating score
    const sorted = [...filteredSpots].sort((a, b) => {
      const aOpenBonus = a.openInfo.status === 'closed' ? -20 : 12;
      const bOpenBonus = b.openInfo.status === 'closed' ? -20 : 12;
      const aScore = a.spot.trendScore + a.spot.rating * 10 + aOpenBonus;
      const bScore = b.spot.trendScore + b.spot.rating * 10 + bOpenBonus;
      return bScore - aScore;
    });
    return sorted[0];
  }, [filteredSpots]);

  const openCount = useMemo(
    () => enrichedSpots.filter((item) => item.openInfo.status !== 'closed').length,
    [enrichedSpots]
  );

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedPrice !== 'all' ||
    onlyOpen ||
    onlyLimited ||
    onlyMobileOrder ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedPrice('all');
    setOnlyOpen(false);
    setOnlyLimited(false);
    setOnlyMobileOrder(false);
    setSearchQuery('');
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-3 sm:px-6">
      {/* Location & Park Time Utility Strip */}
      <section
        className="rounded-2xl border bg-white p-3.5 shadow-[0_1px_2px_rgba(31,29,26,0.04)]"
        style={{ borderColor: '#EAE4DC' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowRefPicker((prev) => !prev)}
            className="flex min-h-[44px] flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#FAF8F5] active:scale-[0.99]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.accentSoft, color: theme.accent }}
            >
              {useGps && gpsCoords ? (
                <LocateFixed className="h-4 w-4" />
              ) : (
                <MapPin className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-[#756E65]">
                距離の基準スポット
              </div>
              <div className="truncate text-sm font-semibold text-[#1F1D1A]">
                {useGps && gpsCoords ? '現在地（GPS測位中）' : selectedRefSpot.name}
              </div>
            </div>
            <ChevronRight
              className={`h-4 w-4 shrink-0 text-[#8B8378] transition-transform duration-150 ${
                showRefPicker ? 'rotate-90' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onToggleGps}
            disabled={gpsLoading}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors active:scale-[0.98] whitespace-nowrap"
            style={
              useGps && gpsCoords
                ? {
                    backgroundColor: theme.accent,
                    borderColor: theme.accent,
                    color: '#FFFFFF',
                  }
                : {
                    backgroundColor: '#FAF8F5',
                    borderColor: '#E5DFD6',
                    color: '#3F3A34',
                  }
            }
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{gpsLoading ? '測位中…' : useGps && gpsCoords ? 'GPSオン' : '現在地'}</span>
          </button>
        </div>

        {gpsError && (
          <p className="mt-2 px-1 text-xs text-[#B34A2F]">{gpsError}</p>
        )}

        {/* Expandable Reference Spot Selector */}
        {showRefPicker && (
          <div className="mt-3 border-t border-[#F0EBE4] pt-3">
            <div className="mb-2 text-xs font-medium text-[#756E65]">
              {theme.fullName}内の基準スポットを選択
            </div>
            <div className="flex flex-wrap gap-2">
              {referenceSpots
                .filter((s) => s.area === area)
                .map((ref) => {
                  const active = !useGps && selectedRefSpot.id === ref.id;
                  return (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => {
                        onSelectRefSpot(ref);
                        setShowRefPicker(false);
                      }}
                      className="min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
                      style={
                        active
                          ? {
                              backgroundColor: theme.accent,
                              borderColor: theme.accent,
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: '#FAF8F5',
                              borderColor: '#E6E0D7',
                              color: '#3F3A34',
                            }
                      }
                    >
                      {ref.shortName}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Park Clock / Live Open Status Helper */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE4] pt-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#645E56]">
            <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="font-num font-semibold text-[#1F1D1A]">{displayTime}</span>
            <span>時点</span>
            <span aria-hidden="true">·</span>
            <span className="font-num">
              営業中 <strong className="text-[#1F1D1A]">{openCount}</strong>/{enrichedSpots.length}店舗
            </span>
          </div>

          <div
            className="flex items-center rounded-lg bg-[#F4F0EA] p-0.5"
            role="group"
            aria-label="営業時間の基準時刻"
          >
            {(
              [
                { id: 'live', label: '現在' },
                { id: 'lunch', label: '12:30' },
                { id: 'evening', label: '19:15' },
              ] as { id: TimePreviewMode; label: string }[]
            ).map((opt) => {
              const active = timeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeTimeMode(opt.id)}
                  className={`min-h-[32px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1F1D1A] shadow-xs'
                      : 'text-[#6D665D] hover:text-[#1F1D1A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Search & Quick Filters */}
      <section className="mt-3.5 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B8378]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`${theme.name}のフード・店舗・エリアを検索`}
            aria-label="フードや店舗を検索"
            className="h-11 w-full rounded-xl border border-[#E5DFD6] bg-white pl-10 pr-10 text-sm text-[#1F1D1A] placeholder:text-[#9A9287] focus:border-[#1F1D1A] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="検索をクリア"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#756E65] hover:bg-[#F4F0EA]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* One-Tap Quick Toggles */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap"
            style={
              onlyOpen
                ? {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accent,
                    color: theme.accentText,
                  }
                : {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5DFD6',
                    color: '#4E4840',
                  }
            }
          >
            {onlyOpen && <Check className="h-3.5 w-3.5" />}
            <span>営業中のみ</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyLimited((v) => !v)}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap"
            style={
              onlyLimited
                ? {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accent,
                    color: theme.accentText,
                  }
                : {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5DFD6',
                    color: '#4E4840',
                  }
            }
          >
            {onlyLimited ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 opacity-75" />
            )}
            <span>期間限定のみ</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyMobileOrder((v) => !v)}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap"
            style={
              onlyMobileOrder
                ? {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accent,
                    color: theme.accentText,
                  }
                : {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5DFD6',
                    color: '#4E4840',
                  }
            }
          >
            {onlyMobileOrder ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Smartphone className="h-3.5 w-3.5 opacity-75" />
            )}
            <span>モバイルオーダー対応</span>
          </button>
        </div>

        {/* Category Filter Strip */}
        <div
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="ジャンル絞り込み"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className="min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap"
                style={
                  active
                    ? {
                        backgroundColor: theme.accent,
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: '#F2EFEA',
                        color: '#524C44',
                      }
                }
              >
                {cat === 'all' ? 'すべて' : CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        {/* Price Band Filter Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="flex shrink-0 items-center gap-1 pr-1 text-[11px] font-medium text-[#756E65]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            価格帯
          </span>
          {PRICE_RANGE_OPTIONS.map((opt) => {
            const active = selectedPrice === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedPrice(opt.id)}
                className="font-num min-h-[36px] shrink-0 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap"
                style={
                  active
                    ? {
                        backgroundColor: '#1F1D1A',
                        borderColor: '#1F1D1A',
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5DFD6',
                        color: '#524C44',
                      }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Smart Contextual Recommendation Card */}
      {recommendation && (
        <section className="mt-4">
          <button
            type="button"
            onClick={() => onSelectSpot(recommendation.spot)}
            className="group flex w-full items-center gap-3.5 rounded-2xl border p-3 text-left transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: theme.accentSoft,
              borderColor: theme.accentBorder,
            }}
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white">
              <FoodImage
                src={recommendation.spot.image}
                alt={recommendation.spot.signatureItem}
                category={recommendation.spot.category}
                className="h-full w-full transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div
                className="flex items-center gap-1.5 text-[11px] font-bold"
                style={{ color: theme.accentText }}
              >
                <Flame className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {selectedCategory !== 'all' || selectedPrice !== 'all'
                    ? 'この条件のおすすめピックアップ'
                    : `${theme.name}のいまイチオシ`}
                </span>
              </div>
              <div className="mt-0.5 truncate text-sm font-bold text-[#1F1D1A]">
                {recommendation.spot.signatureItem}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#5E574F]">
                <span className="truncate">{recommendation.spot.shopName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-num font-semibold text-[#1F1D1A]">
                  {formatYen(recommendation.spot.price)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-num">
                  徒歩{recommendation.walkMinutes}分
                </span>
              </div>
            </div>
            <ChevronRight
              className="h-5 w-5 shrink-0"
              style={{ color: theme.accent }}
            />
          </button>
        </section>
      )}

      {/* Sort Bar & Results Count */}
      <section className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-[#645E56]">
          <span className="font-num text-sm font-bold text-[#1F1D1A]">
            {filteredSpots.length}
          </span>
          件のスポット
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-2.5 underline underline-offset-2 hover:text-[#1F1D1A]"
            >
              絞り込み解除
            </button>
          )}
        </div>

        <div
          className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-[#F0ECE6] p-1"
          role="group"
          aria-label="並び替え"
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`min-h-[34px] shrink-0 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#1F1D1A] shadow-xs'
                    : 'text-[#645E56] hover:text-[#1F1D1A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Food & Restaurant List Grid */}
      {filteredSpots.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#EAE4DC] bg-white px-6 py-12 text-center">
          <p className="font-display text-base font-bold text-[#1F1D1A]">
            条件に合うスポットが見つかりませんでした
          </p>
          <p className="mt-1.5 text-xs text-[#756E65]">
            ジャンルや価格帯、営業時間フィルターを少し緩めて探してみてください。
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 min-h-[44px] rounded-xl px-5 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
            style={{ backgroundColor: theme.accent }}
          >
            条件をリセットする
          </button>
        </div>
      ) : (
        <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredSpots.map(({ spot, distance, walkMinutes, openInfo }) => {
            const isSaved = savedIds.has(spot.id);
            const reservation = getReservationMeta(spot.reservationType);

            return (
              <article
                key={spot.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#EAE4DC] bg-white transition-colors hover:border-[#D9D1C5]"
              >
                {/* Media Top */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EFEA]">
                  <button
                    type="button"
                    onClick={() => onSelectSpot(spot)}
                    className="block h-full w-full text-left focus-visible:outline-none"
                    aria-label={`${spot.signatureItem}の詳細を見る`}
                  >
                    <FoodImage
                      src={spot.image}
                      alt={spot.signatureItem}
                      category={spot.category}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {spot.isLimited && spot.limitedPeriod && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3.5 pb-2.5 pt-8">
                        <span className="text-xs font-semibold text-white">
                          期間限定 · {spot.limitedPeriod}
                        </span>
                      </div>
                    )}
                  </button>

                  {/* Save to My List Button (44x44 touch target) */}
                  <button
                    type="button"
                    onClick={() => onToggleSave(spot)}
                    aria-label={
                      isSaved
                        ? `${spot.signatureItem}をマイリストから削除`
                        : `${spot.signatureItem}をマイリストに保存`
                    }
                    className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1F1D1A] shadow-sm backdrop-blur-sm transition-transform active:scale-90"
                  >
                    <Heart
                      className="h-5 w-5 transition-colors"
                      style={
                        isSaved
                          ? { fill: theme.accent, color: theme.accent }
                          : { color: '#4A443D' }
                      }
                    />
                  </button>
                </div>

                {/* Card Body (Zero-Pill Clean Metadata) */}
                <button
                  type="button"
                  onClick={() => onSelectSpot(spot)}
                  className="flex flex-1 flex-col p-4 text-left focus-visible:outline-none"
                >
                  {/* Quiet 1-line location & category kicker */}
                  <div className="flex items-center gap-1.5 text-xs text-[#756E65]">
                    <span className="truncate">{spot.subArea}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{CATEGORY_LABELS[spot.category]}</span>
                  </div>

                  {/* Primary Title & Shop Name */}
                  <h3 className="font-display mt-1 line-clamp-2 text-[16px] font-bold leading-snug text-[#1F1D1A]">
                    {spot.signatureItem}
                  </h3>
                  <div className="mt-0.5 truncate text-xs font-medium text-[#5E574F]">
                    {spot.shopName}
                  </div>

                  {/* Live Open Status + Distance + Rating (unboxed inline row) */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span
                      className={`font-semibold ${
                        openInfo.status === 'open'
                          ? 'text-[#1D7A4D]'
                          : openInfo.status === 'closing_soon'
                          ? 'text-[#C26512]'
                          : 'text-[#8B8378]'
                      }`}
                    >
                      {openInfo.label}
                    </span>
                    <span className="text-[#C8C0B4]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-num font-medium text-[#3F3A34]">
                      {formatDistance(distance)}（徒歩{walkMinutes}分）
                    </span>
                    <span className="text-[#C8C0B4]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-num inline-flex items-center gap-0.5 font-semibold text-[#1F1D1A]">
                      <Star className="h-3.5 w-3.5 fill-[#D98A1F] text-[#D98A1F]" />
                      {spot.rating.toFixed(1)}
                    </span>
                  </div>

                  {/* Subtle Trend Note */}
                  <p className="mt-1.5 line-clamp-1 text-xs text-[#756E65]">
                    {spot.trendNote}
                  </p>

                  {/* Footer Price + Reservation Info */}
                  <div className="mt-auto flex items-baseline justify-between gap-2 border-t border-[#F2EDE6] pt-3 mt-3">
                    <div className="font-num text-base font-bold text-[#1F1D1A]">
                      {formatYen(spot.price)}
                    </div>
                    <div
                      className="truncate text-xs font-medium"
                      style={{
                        color:
                          reservation.tone === 'alert'
                            ? '#B33636'
                            : reservation.tone === 'warm'
                            ? '#A45A12'
                            : reservation.tone === 'info'
                            ? theme.accentText
                            : '#6D665D',
                      }}
                    >
                      {reservation.shortLabel}
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
