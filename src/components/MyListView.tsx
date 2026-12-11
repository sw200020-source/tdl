import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AreaId, FoodSpot, NavTab, SavedPlanItem } from '../types';
import { AREA_THEMES } from '../data/resortData';
import { formatYen } from '../utils/geoAndTime';
import { FoodImage } from './FoodImage';

interface MyListViewProps {
  area: AreaId;
  items: SavedPlanItem[];
  allSpots: FoodSpot[];
  onToggleEaten: (id: string) => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearEaten: () => void;
  onOpenSpotDetail: (spot: FoodSpot) => void;
  onNavigateTab: (tab: NavTab) => void;
}

export const MyListView: React.FC<MyListViewProps> = ({
  area,
  items,
  allSpots,
  onToggleEaten,
  onUpdateQuantity,
  onRemoveItem,
  onClearEaten,
  onOpenSpotDetail,
  onNavigateTab,
}) => {
  const theme = AREA_THEMES[area];
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'eaten'>('all');

  const stats = useMemo(() => {
    const totalCount = items.length;
    const eatenCount = items.filter((i) => i.eaten).length;
    const totalBudget = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const spentBudget = items
      .filter((i) => i.eaten)
      .reduce((sum, item) => sum + item.price * item.quantity, 0);
    const remainingBudget = totalBudget - spentBudget;
    const progress = totalCount > 0 ? Math.round((eatenCount / totalCount) * 100) : 0;

    return {
      totalCount,
      eatenCount,
      totalBudget,
      spentBudget,
      remainingBudget,
      progress,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter === 'todo') return !item.eaten;
      if (statusFilter === 'eaten') return item.eaten;
      return true;
    });
  }, [items, statusFilter]);

  // SVG progress ring math
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (stats.progress / 100) * circumference;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-3 sm:px-6">
      {/* Top 2-Column Summary Dashboard */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Total Budget Card */}
        <div className="rounded-2xl border border-[#EAE4DC] bg-white p-4">
          <div className="text-xs font-medium text-[#756E65]">
            食べ歩き 合計予算目安
          </div>
          <div className="font-num mt-1 text-2xl font-bold tracking-tight text-[#1F1D1A]">
            {formatYen(stats.totalBudget)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#645E56]">
            <span>
              残り予定 <strong className="font-num text-[#1F1D1A]">{formatYen(stats.remainingBudget)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              食べた分 <strong className="font-num text-[#1D7A4D]">{formatYen(stats.spentBudget)}</strong>
            </span>
          </div>
        </div>

        {/* Progress Ring Card */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#EAE4DC] bg-white p-4">
          <div>
            <div className="text-xs font-medium text-[#756E65]">
              「食べた！」達成進捗
            </div>
            <div className="font-num mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#1F1D1A]">
                {stats.eatenCount}
              </span>
              <span className="text-sm font-medium text-[#756E65]">
                / {stats.totalCount} 件
              </span>
            </div>
            <div className="mt-1.5 text-xs text-[#645E56]">
              {stats.totalCount === 0
                ? '気になるフードを保存してプラン作成'
                : stats.progress === 100
                ? 'すべて制覇しました！おつかれさまです'
                : `あと${stats.totalCount - stats.eatenCount}件でプラン達成`}
            </div>
          </div>

          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#EFEBE4"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={theme.accent}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 280ms ease' }}
              />
            </svg>
            <span className="font-num absolute text-xs font-bold text-[#1F1D1A]">
              {stats.progress}%
            </span>
          </div>
        </div>
      </section>

      {/* Filter & Actions Row */}
      {items.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-1 rounded-xl bg-[#EFEBE4] p-1"
            role="tablist"
            aria-label="マイリスト状態フィルター"
          >
            {(
              [
                { id: 'all', label: `すべて (${stats.totalCount})` },
                { id: 'todo', label: `これから (${stats.totalCount - stats.eatenCount})` },
                { id: 'eaten', label: `食べた！ (${stats.eatenCount})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`font-num min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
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

          {stats.eatenCount > 0 && (
            <button
              type="button"
              onClick={onClearEaten}
              className="min-h-[36px] px-2 text-xs font-medium text-[#756E65] underline underline-offset-2 hover:text-[#1F1D1A]"
            >
              食べた項目を整理
            </button>
          )}
        </div>
      )}

      {/* Checklist Items or Empty State */}
      {items.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-[#EAE4DC] bg-white px-6 py-12 text-center">
          <h3 className="font-display text-lg font-bold text-[#1F1D1A]">
            まだ食べ歩きプランが空です
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#6D665D]">
            「探す」や「まもなく」画面でハートをタップすると、このブラウザに自動保存され、合計予算と「食べた！」進捗を管理できます。
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('explore')}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 text-sm font-bold text-white active:scale-[0.98]"
              style={{ backgroundColor: theme.accent }}
            >
              <Compass className="h-4 w-4" />
              <span>食べ歩きを探す</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('upcoming')}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DDD6CB] bg-[#FAF8F5] px-4 text-sm font-bold text-[#1F1D1A] active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" />
              <span>新商品予告を見る</span>
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-[#EAE4DC] bg-white px-6 py-10 text-center text-sm text-[#756E65]">
          この条件に該当する保存項目はありません。
        </div>
      ) : (
        <ul className="mt-3.5 divide-y divide-[#EFEAE2] overflow-hidden rounded-2xl border border-[#EAE4DC] bg-white">
          {filteredItems.map((item) => {
            const itemTheme = AREA_THEMES[item.area];
            const matchedSpot =
              item.sourceType === 'spot'
                ? allSpots.find((s) => s.id === item.id)
                : undefined;

            return (
              <li
                key={item.id}
                className={`flex items-center gap-3 p-3.5 transition-colors ${
                  item.eaten ? 'bg-[#FAF9F6]' : 'bg-white'
                }`}
              >
                {/* 44x44 Tactile "食べた！" Checkbox */}
                <button
                  type="button"
                  onClick={() => onToggleEaten(item.id)}
                  aria-label={
                    item.eaten
                      ? `${item.title}を未食に戻す`
                      : `${item.title}を食べた！にチェック`
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl active:scale-90"
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors"
                    style={
                      item.eaten
                        ? {
                            backgroundColor: '#1D7A4D',
                            borderColor: '#1D7A4D',
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: '#FFFFFF',
                            borderColor: '#CFC7BC',
                            color: 'transparent',
                          }
                    }
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </span>
                </button>

                {/* Thumbnail */}
                <button
                  type="button"
                  disabled={!matchedSpot}
                  onClick={() => matchedSpot && onOpenSpotDetail(matchedSpot)}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F2EFEA] ${
                    item.eaten ? 'opacity-65' : ''
                  }`}
                >
                  <FoodImage
                    src={item.image}
                    alt={item.title}
                    category={item.category}
                    className="h-full w-full"
                  />
                </button>

                {/* Item Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#756E65]">
                    <span
                      className="font-semibold"
                      style={{ color: itemTheme.accentText }}
                    >
                      {itemTheme.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.shopName}</span>
                    {item.sourceType === 'upcoming' && item.releaseDateLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-medium text-[#B86B19]">
                          {item.releaseDateLabel}発売
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!matchedSpot}
                    onClick={() => matchedSpot && onOpenSpotDetail(matchedSpot)}
                    className={`font-display mt-0.5 line-clamp-1 text-left text-sm font-bold ${
                      item.eaten
                        ? 'text-[#8B8378] line-through'
                        : 'text-[#1F1D1A]'
                    }`}
                  >
                    {item.title}
                  </button>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-num text-sm font-bold text-[#1F1D1A]">
                      {formatYen(item.price * item.quantity)}
                      {item.quantity > 1 && (
                        <span className="ml-1 text-[11px] font-normal text-[#756E65]">
                          ({formatYen(item.price)} × {item.quantity})
                        </span>
                      )}
                    </div>

                    {/* Quantity Stepper & Delete */}
                    <div className="flex items-center gap-1">
                      <div className="flex items-center rounded-lg border border-[#E5DFD6] bg-[#FAF8F5]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          aria-label="個数を減らす"
                          className="flex h-8 w-8 items-center justify-center text-[#524C44] active:bg-[#EFEAE2]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-num min-w-[22px] text-center text-xs font-bold text-[#1F1D1A]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          aria-label="個数を増やす"
                          className="flex h-8 w-8 items-center justify-center text-[#524C44] active:bg-[#EFEAE2]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`${item.title}を削除`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9A9287] hover:bg-[#F5EFEA] hover:text-[#B33636]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
