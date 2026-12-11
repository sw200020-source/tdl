import React, { useMemo, useState } from 'react';
import { CalendarDays, Heart, Sparkles, Store } from 'lucide-react';
import { AreaId, UpcomingItem, UpcomingType } from '../types';
import { AREA_THEMES, CATEGORY_LABELS } from '../data/resortData';
import {
  formatReleaseDate,
  formatYen,
  getReservationMeta,
} from '../utils/geoAndTime';
import { FoodImage } from './FoodImage';

interface UpcomingViewProps {
  area: AreaId;
  items: UpcomingItem[];
  savedIds: Set<string>;
  onToggleSaveUpcoming: (item: UpcomingItem) => void;
}

export const UpcomingView: React.FC<UpcomingViewProps> = ({
  area,
  items,
  savedIds,
  onToggleSaveUpcoming,
}) => {
  const theme = AREA_THEMES[area];
  const [typeFilter, setTypeFilter] = useState<'all' | UpcomingType>('all');
  const [scopeAllAreas, setScopeAllAreas] = useState(false);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (!scopeAllAreas && item.area !== area) return false;
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => a.daysFromToday - b.daysFromToday);
  }, [items, area, scopeAllAreas, typeFilter]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-3 sm:px-6">
      {/* Header & Filter Bar */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-balance text-xl font-bold text-[#1F1D1A]">
            まもなく登場する新商品・新店舗
          </h2>
          <p className="mt-0.5 text-xs text-[#6D665D]">
            {scopeAllAreas
              ? '全エリアの発売予告・オープン情報を発売日が近い順にチェック'
              : `${theme.fullName}の発売予定・リニューアル予告を先取りチェック`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setScopeAllAreas((v) => !v)}
          className="min-h-[40px] self-start rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap sm:self-auto"
          style={
            scopeAllAreas
              ? {
                  backgroundColor: '#1F1D1A',
                  borderColor: '#1F1D1A',
                  color: '#FFFFFF',
                }
              : {
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E5DFD6',
                  color: '#4A443D',
                }
          }
        >
          {scopeAllAreas ? '全エリア表示中' : '全エリアもまとめて見る'}
        </button>
      </section>

      {/* Segmented Type Filter: すべて / 新商品 / 新店舗 */}
      <div
        className="mt-3.5 grid grid-cols-3 gap-1 rounded-2xl bg-[#EFEBE4] p-1 sm:max-w-md"
        role="tablist"
        aria-label="予告タイプ絞り込み"
      >
        {(
          [
            { id: 'all', label: 'すべて' },
            { id: 'new_food', label: '新商品' },
            { id: 'new_shop', label: '新店舗' },
          ] as { id: 'all' | UpcomingType; label: string }[]
        ).map((tab) => {
          const active = typeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-[#1F1D1A] shadow-xs'
                  : 'text-[#645E56] hover:text-[#1F1D1A]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Upcoming Cards */}
      {filteredItems.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#EAE4DC] bg-white px-6 py-12 text-center">
          <p className="font-display text-base font-bold text-[#1F1D1A]">
            該当する予告情報はありません
          </p>
          <p className="mt-1 text-xs text-[#756E65]">
            「すべて」または「全エリアもまとめて見る」に切り替えてご覧ください。
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const itemTheme = AREA_THEMES[item.area];
            const release = formatReleaseDate(item.daysFromToday);
            const isSaved = savedIds.has(item.id);
            const res = getReservationMeta(item.reservationType);

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#EAE4DC] bg-white"
              >
                {/* Media Header with Countdown Scrim */}
                <div className="relative aspect-[16/10] w-full bg-[#F2EFEA]">
                  <FoodImage
                    src={item.image}
                    alt={item.title}
                    category={item.category}
                    className="h-full w-full"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pb-3 pt-10 text-white">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-white/85">
                          {item.type === 'new_shop' ? 'オープン・刷新予定' : '発売開始予定'}
                        </div>
                        <div className="font-num text-base font-bold leading-tight">
                          {release.dateText}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className="font-num inline-block rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                          style={{ backgroundColor: itemTheme.accent }}
                        >
                          {release.countdownText}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Content */}
                <div className="flex flex-1 flex-col p-4">
                  {/* Unboxed quiet kicker */}
                  <div className="flex items-center gap-1.5 text-xs text-[#756E65]">
                    {item.type === 'new_shop' ? (
                      <Store
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: itemTheme.accent }}
                      />
                    ) : (
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: itemTheme.accent }}
                      />
                    )}
                    <span
                      className="font-semibold"
                      style={{ color: itemTheme.accentText }}
                    >
                      {item.type === 'new_shop' ? '新店舗・リニューアル' : '新商品'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">
                      {itemTheme.name} {item.subArea}
                    </span>
                  </div>

                  <h3 className="font-display mt-1.5 text-base font-bold leading-snug text-[#1F1D1A]">
                    {item.title}
                  </h3>
                  <div className="mt-0.5 text-xs font-medium text-[#5E574F]">
                    {item.shopName} · {CATEGORY_LABELS[item.category]}
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#4A443D]">
                    {item.summary}
                  </p>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#645E56]">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#8B8378]" />
                    <span className="truncate">{item.highlight}</span>
                  </div>

                  {/* Footer Price & Save Action */}
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#F2EDE6] pt-3 mt-4">
                    <div>
                      <div className="font-num text-sm font-bold text-[#1F1D1A]">
                        {item.priceNote ?? formatYen(item.price)}
                      </div>
                      <div className="text-[11px] text-[#756E65]">
                        {item.endPeriodLabel ?? res.shortLabel}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleSaveUpcoming(item)}
                      className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors active:scale-[0.98] whitespace-nowrap"
                      style={
                        isSaved
                          ? {
                              backgroundColor: itemTheme.accentSoft,
                              borderColor: itemTheme.accent,
                              color: itemTheme.accentText,
                            }
                          : {
                              backgroundColor: '#FAF8F5',
                              borderColor: '#DDD6CB',
                              color: '#1F1D1A',
                            }
                      }
                    >
                      <Heart
                        className="h-4 w-4"
                        style={
                          isSaved
                            ? { fill: itemTheme.accent, color: itemTheme.accent }
                            : undefined
                        }
                      />
                      <span>{isSaved ? '保存済み' : 'マイリストへ'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
