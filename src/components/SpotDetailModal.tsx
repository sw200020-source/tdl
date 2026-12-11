import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Armchair,
  CalendarCheck2,
  Clock,
  ExternalLink,
  Heart,
  Hourglass,
  MapPin,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { FoodSpot } from '../types';
import { AREA_THEMES, CATEGORY_LABELS } from '../data/resortData';
import {
  Coordinates,
  buildGoogleMapsUrl,
  calculateDistanceMeters,
  estimateWalkMinutes,
  formatDistance,
  formatYen,
  getOpenStatus,
  getReservationMeta,
} from '../utils/geoAndTime';
import { FoodImage } from './FoodImage';

interface SpotDetailModalProps {
  spot: FoodSpot | null;
  originCoords: Coordinates;
  originLabel: string;
  activeMinutes: number;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (spot: FoodSpot) => void;
}

export const SpotDetailModal: React.FC<SpotDetailModalProps> = ({
  spot,
  originCoords,
  originLabel,
  activeMinutes,
  isSaved,
  onClose,
  onToggleSave,
}) => {
  useEffect(() => {
    if (!spot) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [spot, onClose]);

  return (
    <AnimatePresence>
      {spot && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spot-detail-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Bottom Sheet / Desktop Modal */}
          {(() => {
            const theme = AREA_THEMES[spot.area];
            const distance = calculateDistanceMeters(originCoords, {
              lat: spot.lat,
              lng: spot.lng,
            });
            const walkMin = estimateWalkMinutes(distance);
            const openInfo = getOpenStatus(
              spot.openTime,
              spot.closeTime,
              activeMinutes
            );
            const reservation = getReservationMeta(spot.reservationType);
            const mapsUrl = buildGoogleMapsUrl(spot.lat, spot.lng, spot.shopName);

            return (
              <motion.div
                initial={{ y: '100%', opacity: 0.9 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0.9 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#FAF8F5] shadow-2xl md:max-h-[85dvh] md:max-w-xl md:rounded-3xl"
              >
                {/* Drag Handle on Mobile */}
                <div className="flex shrink-0 justify-center bg-[#FAF8F5] pt-2.5 pb-1 md:hidden">
                  <div className="h-1.5 w-10 rounded-full bg-[#D8D0C5]" />
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto overscroll-contain">
                  {/* Hero Image */}
                  <div className="relative aspect-[16/10] w-full bg-[#EFEAE2]">
                    <FoodImage
                      src={spot.image}
                      alt={spot.signatureItem}
                      category={spot.category}
                      className="h-full w-full"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

                    {/* Top Controls */}
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="閉じる"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1F1D1A] shadow-sm backdrop-blur-sm transition-transform active:scale-95"
                      >
                        <X className="h-5 w-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSave(spot)}
                        aria-label={isSaved ? 'マイリストから削除' : 'マイリストに保存'}
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1F1D1A] shadow-sm backdrop-blur-sm transition-transform active:scale-95"
                      >
                        <Heart
                          className="h-5 w-5"
                          style={
                            isSaved
                              ? { fill: theme.accent, color: theme.accent }
                              : { color: '#3F3A34' }
                          }
                        />
                      </button>
                    </div>

                    {/* Area & Rating Caption */}
                    <div className="absolute inset-x-4 bottom-3 flex items-end justify-between text-white">
                      <div className="text-xs font-medium text-white/95">
                        {theme.fullName} · {spot.subArea}
                      </div>
                      <div className="font-num flex items-center gap-1 text-xs font-semibold">
                        <Star className="h-3.5 w-3.5 fill-[#F5B041] text-[#F5B041]" />
                        <span>{spot.rating.toFixed(1)}</span>
                        <span className="text-white/75">({spot.reviewCount})</span>
                      </div>
                    </div>
                  </div>

                  {/* Detail Content */}
                  <div className="space-y-5 px-5 pb-6 pt-4">
                    {/* Title & Shop */}
                    <div>
                      <div className="text-xs font-medium text-[#756E65]">
                        {spot.shopName} · {CATEGORY_LABELS[spot.category]}
                      </div>
                      <h2
                        id="spot-detail-title"
                        className="font-display text-balance mt-1 text-xl font-bold leading-snug text-[#1F1D1A]"
                      >
                        {spot.signatureItem}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5E574F]">
                        <span className="inline-flex items-center gap-1 font-num font-semibold text-[#1F1D1A]">
                          <MapPin className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                          {originLabel}から {formatDistance(distance)}（徒歩{walkMin}分）
                        </span>
                        {spot.isLimited && spot.limitedPeriod && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className="font-semibold"
                              style={{ color: theme.accentText }}
                            >
                              期間限定（{spot.limitedPeriod}）
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-[#4A443D]">
                        {spot.description}
                      </p>
                    </div>

                    {/* Key Facts Grid (Hours, Wait Time, Seats) */}
                    <div className="grid grid-cols-1 divide-y divide-[#EFEAE2] rounded-2xl border border-[#EAE4DC] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#756E65]">
                          <Clock className="h-3.5 w-3.5" />
                          <span>営業時間</span>
                        </div>
                        <div className="font-num mt-1 text-sm font-bold text-[#1F1D1A]">
                          {spot.openTime} 〜 {spot.closeTime}
                        </div>
                        <div
                          className={`mt-0.5 text-xs font-semibold ${
                            openInfo.status === 'open'
                              ? 'text-[#1D7A4D]'
                              : openInfo.status === 'closing_soon'
                              ? 'text-[#C26512]'
                              : 'text-[#8B8378]'
                          }`}
                        >
                          {openInfo.label}（{openInfo.subLabel}）
                        </div>
                      </div>

                      <div className="p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#756E65]">
                          <Hourglass className="h-3.5 w-3.5" />
                          <span>待ち時間目安</span>
                        </div>
                        <div className="font-num mt-1 text-sm font-bold text-[#1F1D1A]">
                          {spot.waitTimeLabel}
                        </div>
                        <div className="mt-0.5 text-xs text-[#756E65]">
                          ピーク帯は変動あり
                        </div>
                      </div>

                      <div className="p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#756E65]">
                          <Armchair className="h-3.5 w-3.5" />
                          <span>座席数</span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-[#1F1D1A]">
                          {spot.seatsLabel}
                        </div>
                      </div>
                    </div>

                    {/* Reservation Guidance Box */}
                    <div
                      className="rounded-2xl border p-4"
                      style={{
                        backgroundColor:
                          reservation.tone === 'alert'
                            ? '#FDF3F2'
                            : reservation.tone === 'warm'
                            ? '#FCF6EC'
                            : reservation.tone === 'info'
                            ? theme.accentSoft
                            : '#F5F2EC',
                        borderColor:
                          reservation.tone === 'alert'
                            ? '#F0CCC9'
                            : reservation.tone === 'warm'
                            ? '#E9D3B0'
                            : reservation.tone === 'info'
                            ? theme.accentBorder
                            : '#E5DFD6',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        {spot.reservationType === 'mobile_order' ? (
                          <Smartphone
                            className="h-4 w-4 shrink-0"
                            style={{ color: theme.accent }}
                          />
                        ) : (
                          <CalendarCheck2
                            className="h-4 w-4 shrink-0"
                            style={{
                              color:
                                reservation.tone === 'alert'
                                  ? '#B33636'
                                  : reservation.tone === 'warm'
                                  ? '#9E5611'
                                  : '#5C544B',
                            }}
                          />
                        )}
                        <span className="text-sm font-bold text-[#1F1D1A]">
                          予約・利用案内：{reservation.label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4F4941]">
                        {spot.reservationNote}
                      </p>
                    </div>

                    {/* Menu List */}
                    <div>
                      <div className="mb-2.5 flex items-baseline justify-between">
                        <h3 className="font-display text-base font-bold text-[#1F1D1A]">
                          主なメニューと価格
                        </h3>
                        <span className="text-[11px] text-[#756E65]">税込目安</span>
                      </div>
                      <div className="divide-y divide-[#EFEAE2] rounded-2xl border border-[#EAE4DC] bg-white">
                        {spot.menus.map((menu) => (
                          <div
                            key={menu.name}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-[#1F1D1A]">
                                {menu.name}
                              </div>
                              {(menu.isPopular || menu.isLimited || menu.note) && (
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#756E65]">
                                  {menu.isPopular && (
                                    <span
                                      className="font-semibold"
                                      style={{ color: theme.accentText }}
                                    >
                                      人気メニュー
                                    </span>
                                  )}
                                  {menu.isPopular && menu.isLimited && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  {menu.isLimited && (
                                    <span className="font-semibold text-[#B86B19]">
                                      期間限定
                                    </span>
                                  )}
                                  {menu.note && <span>{menu.note}</span>}
                                </div>
                              )}
                            </div>
                            <div className="font-num shrink-0 text-sm font-bold text-[#1F1D1A]">
                              {formatYen(menu.price)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Fixed Bottom Action Bar inside Sheet */}
                <div className="pb-safe flex shrink-0 items-center gap-2.5 border-t border-[#EAE4DC] bg-white/95 px-4 pt-3 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => onToggleSave(spot)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-colors active:scale-[0.98] whitespace-nowrap"
                    style={
                      isSaved
                        ? {
                            backgroundColor: theme.accentSoft,
                            borderColor: theme.accent,
                            color: theme.accentText,
                          }
                        : {
                            backgroundColor: '#FAF8F5',
                            borderColor: '#DCD5CA',
                            color: '#1F1D1A',
                          }
                    }
                  >
                    <Heart
                      className="h-4 w-4"
                      style={
                        isSaved
                          ? { fill: theme.accent, color: theme.accent }
                          : undefined
                      }
                    />
                    <span>{isSaved ? '保存済み' : 'マイリスト保存'}</span>
                  </button>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[48px] flex-[1.3] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98] whitespace-nowrap"
                    style={{ backgroundColor: theme.accent }}
                  >
                    <span>Googleマップで経路を開く</span>
                    <ExternalLink className="h-4 w-4 shrink-0" />
                  </a>
                </div>
              </motion.div>
            );
          })()}
        </div>
      )}
    </AnimatePresence>
  );
};
