import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Compass, Heart, Map, Sparkles } from 'lucide-react';
import {
  AreaId,
  FoodSpot,
  NavTab,
  ReferenceSpot,
  SavedPlanItem,
  TimePreviewMode,
  UpcomingItem,
} from './types';
import {
  AREA_THEMES,
  FOOD_SPOTS,
  REFERENCE_SPOTS,
  UPCOMING_ITEMS,
} from './data/resortData';
import {
  Coordinates,
  formatReleaseDate,
  getActiveMinutes,
} from './utils/geoAndTime';
import { ExploreView } from './components/ExploreView';
import { MapView } from './components/MapView';
import { UpcomingView } from './components/UpcomingView';
import { MyListView } from './components/MyListView';
import { SpotDetailModal } from './components/SpotDetailModal';

const STORAGE_KEY_MYLIST = 'maihama_food_guide_mylist_v1';
const STORAGE_KEY_AREA = 'maihama_food_guide_area_v1';

const AREAS: AreaId[] = ['land', 'sea', 'ikspiari'];

const NAV_TABS: {
  id: NavTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'explore', label: '探す', Icon: Compass },
  { id: 'map', label: 'マップ', Icon: Map },
  { id: 'upcoming', label: 'まもなく', Icon: Sparkles },
  { id: 'mylist', label: 'マイリスト', Icon: Heart },
];

function createStarterPlan(): SavedPlanItem[] {
  const starterIds = ['land-creme-brulee-churro', 'sea-gyoza-dog'];
  return starterIds
    .map((id) => FOOD_SPOTS.find((s) => s.id === id))
    .filter((s): s is FoodSpot => Boolean(s))
    .map((spot, idx) => ({
      id: spot.id,
      sourceType: 'spot',
      area: spot.area,
      subArea: spot.subArea,
      title: spot.signatureItem,
      shopName: spot.shopName,
      price: spot.price,
      category: spot.category,
      image: spot.image,
      eaten: false,
      quantity: 1,
      savedAt: Date.now() - idx * 1000,
    }));
}

function loadSavedPlan(): SavedPlanItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_MYLIST);
    if (raw === null) {
      return createStarterPlan();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch {
    return createStarterPlan();
  }
}

function loadSavedArea(): AreaId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_AREA);
    if (raw === 'land' || raw === 'sea' || raw === 'ikspiari') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'land';
}

export function App() {
  const [activeArea, setActiveArea] = useState<AreaId>(loadSavedArea);
  const [activeTab, setActiveTab] = useState<NavTab>('explore');
  const [selectedSpot, setSelectedSpot] = useState<FoodSpot | null>(null);

  // Reference spot per area
  const [refSpotByArea, setRefSpotByArea] = useState<Record<AreaId, string>>({
    land: 'land_castle',
    sea: 'sea_harbor',
    ikspiari: 'ikspiari_maihama',
  });

  // GPS geolocation state
  const [gpsCoords, setGpsCoords] = useState<Coordinates | null>(null);
  const [useGps, setUseGps] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Live JST clock + preview mode
  const [timeMode, setTimeMode] = useState<TimePreviewMode>('live');
  const [clockTick, setClockTick] = useState(0);

  // Browser-persisted My List
  const [myList, setMyList] = useState<SavedPlanItem[]>(loadSavedPlan);

  // Subtle toast banner
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const theme = AREA_THEMES[activeArea];

  // Update theme-color meta tag for iPhone Safari status bar harmony
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#FAF8F5');
    }
  }, [activeArea]);

  // Persist area selection
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_AREA, activeArea);
    } catch {
      // ignore storage errors
    }
  }, [activeArea]);

  // Persist My List
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_MYLIST, JSON.stringify(myList));
    } catch {
      // ignore storage errors
    }
  }, [myList]);

  // Refresh live clock every minute
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const { minutes: activeMinutes, displayTime } = useMemo(() => {
    void clockTick;
    return getActiveMinutes(timeMode);
  }, [timeMode, clockTick]);

  const selectedRefSpot = useMemo(() => {
    const targetId = refSpotByArea[activeArea];
    return (
      REFERENCE_SPOTS.find((r) => r.id === targetId) ??
      REFERENCE_SPOTS.find((r) => r.area === activeArea) ??
      REFERENCE_SPOTS[0]
    );
  }, [activeArea, refSpotByArea]);

  const originCoords: Coordinates =
    useGps && gpsCoords
      ? gpsCoords
      : { lat: selectedRefSpot.lat, lng: selectedRefSpot.lng };

  const originLabel =
    useGps && gpsCoords ? '現在地' : selectedRefSpot.shortName;

  const savedIds = useMemo(
    () => new Set(myList.map((item) => item.id)),
    [myList]
  );

  const handleSelectRefSpot = useCallback((spot: ReferenceSpot) => {
    setRefSpotByArea((prev) => ({ ...prev, [spot.area]: spot.id }));
    setUseGps(false);
    setGpsError(null);
  }, []);

  const handleToggleGps = useCallback(() => {
    if (useGps && gpsCoords) {
      setUseGps(false);
      setGpsError(null);
      showToast('基準スポットからの距離に戻しました');
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError('お使いのブラウザでは現在地取得に対応していません。基準スポットをお選びください。');
      return;
    }

    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setUseGps(true);
        setGpsLoading(false);
        showToast('現在地（GPS）からの距離を表示します');
      },
      () => {
        setGpsLoading(false);
        setUseGps(false);
        setGpsError(
          '現在地の取得が許可されませんでした。パーク内の基準スポットから距離を確認できます。'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [useGps, gpsCoords, showToast]);

  const handleToggleSaveSpot = useCallback(
    (spot: FoodSpot) => {
      setMyList((prev) => {
        const exists = prev.some((i) => i.id === spot.id);
        if (exists) {
          showToast('マイリストから削除しました');
          return prev.filter((i) => i.id !== spot.id);
        }
        showToast('マイリストに保存しました');
        const nextItem: SavedPlanItem = {
          id: spot.id,
          sourceType: 'spot',
          area: spot.area,
          subArea: spot.subArea,
          title: spot.signatureItem,
          shopName: spot.shopName,
          price: spot.price,
          category: spot.category,
          image: spot.image,
          eaten: false,
          quantity: 1,
          savedAt: Date.now(),
        };
        return [nextItem, ...prev];
      });
    },
    [showToast]
  );

  const handleToggleSaveUpcoming = useCallback(
    (item: UpcomingItem) => {
      setMyList((prev) => {
        const exists = prev.some((i) => i.id === item.id);
        if (exists) {
          showToast('マイリストから削除しました');
          return prev.filter((i) => i.id !== item.id);
        }
        showToast('新商品をマイリストに保存しました');
        const release = formatReleaseDate(item.daysFromToday);
        const nextItem: SavedPlanItem = {
          id: item.id,
          sourceType: 'upcoming',
          area: item.area,
          subArea: item.subArea,
          title: item.title,
          shopName: item.shopName,
          price: item.price,
          category: item.category,
          image: item.image,
          eaten: false,
          quantity: 1,
          savedAt: Date.now(),
          releaseDateLabel: release.dateText,
        };
        return [nextItem, ...prev];
      });
    },
    [showToast]
  );

  const handleToggleEaten = useCallback((id: string) => {
    setMyList((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, eaten: !item.eaten } : item
      )
    );
  }, []);

  const handleUpdateQuantity = useCallback((id: string, delta: number) => {
    setMyList((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, Math.min(20, item.quantity + delta)) }
          : item
      )
    );
  }, []);

  const handleRemovePlanItem = useCallback(
    (id: string) => {
      setMyList((prev) => prev.filter((item) => item.id !== id));
      showToast('プランから削除しました');
    },
    [showToast]
  );

  const handleClearEaten = useCallback(() => {
    setMyList((prev) => prev.filter((item) => !item.eaten));
    showToast('食べた項目を整理しました');
  }, [showToast]);

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#1F1D1A]">
      {/* Compact Sticky Top App Bar (1-row, 3-zone contract on desktop, sleek 52px on mobile) */}
      <header className="pt-safe sticky top-0 z-30 border-b border-[#EAE4DC] bg-[#FAF8F5]/92 backdrop-blur-md">
        <div className="mx-auto flex h-[52px] w-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleTabChange('explore')}
            className="font-display text-lg font-bold tracking-tight text-[#1F1D1A] whitespace-nowrap shrink-0"
          >
            ディズニー食べ歩きツアー
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="メインナビゲーション"
          >
            {NAV_TABS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  className="relative py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    color: active ? theme.accent : '#5E574F',
                  }}
                >
                  <span>{label}</span>
                  {id === 'mylist' && myList.length > 0 && (
                    <span className="font-num ml-1 text-xs opacity-80">
                      ({myList.length})
                    </span>
                  )}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 rounded-full"
                      style={{ backgroundColor: theme.accent }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Contextual Action (My List quick button) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('mylist')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition-transform active:scale-95 whitespace-nowrap shrink-0"
              style={{ backgroundColor: theme.accent }}
            >
              <Heart className="h-3.5 w-3.5 fill-white" />
              <span>マイリスト</span>
              <span className="font-num">({myList.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Area Switcher Tabs (Scrollable above content so mobile sticky stays <= 15%) */}
      <div className="border-b border-[#EFEAE2] bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-2.5 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F3EFE9] p-1 sm:w-[340px]"
              role="tablist"
              aria-label="エリア切り替え"
            >
              {AREAS.map((id) => {
                const areaInfo = AREA_THEMES[id];
                const active = activeArea === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveArea(id)}
                    className="relative min-h-[40px] rounded-xl px-2 text-xs font-bold transition-colors whitespace-nowrap"
                    style={{
                      color: active ? '#FFFFFF' : '#5E574F',
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-area-pill"
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-xl shadow-xs"
                        style={{ backgroundColor: areaInfo.accent }}
                      />
                    )}
                    <span className="relative z-10">{areaInfo.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-2 text-xs text-[#6D665D] sm:flex">
              <span
                className="font-semibold"
                style={{ color: theme.accentText }}
              >
                {theme.fullName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{theme.subtitle}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Active Screen */}
      <main>
        {activeTab === 'explore' && (
          <ExploreView
            area={activeArea}
            spots={FOOD_SPOTS}
            referenceSpots={REFERENCE_SPOTS}
            selectedRefSpot={selectedRefSpot}
            onSelectRefSpot={handleSelectRefSpot}
            gpsCoords={gpsCoords}
            useGps={useGps}
            gpsLoading={gpsLoading}
            gpsError={gpsError}
            onToggleGps={handleToggleGps}
            timeMode={timeMode}
            onChangeTimeMode={setTimeMode}
            activeMinutes={activeMinutes}
            displayTime={displayTime}
            savedIds={savedIds}
            onToggleSave={handleToggleSaveSpot}
            onSelectSpot={setSelectedSpot}
          />
        )}

        {activeTab === 'map' && (
          <MapView
            area={activeArea}
            spots={FOOD_SPOTS}
            originCoords={originCoords}
            originLabel={originLabel}
            useGps={useGps && Boolean(gpsCoords)}
            activeMinutes={activeMinutes}
            savedIds={savedIds}
            onToggleSave={handleToggleSaveSpot}
            onOpenDetail={setSelectedSpot}
            onToggleGps={handleToggleGps}
          />
        )}

        {activeTab === 'upcoming' && (
          <UpcomingView
            area={activeArea}
            items={UPCOMING_ITEMS}
            savedIds={savedIds}
            onToggleSaveUpcoming={handleToggleSaveUpcoming}
          />
        )}

        {activeTab === 'mylist' && (
          <MyListView
            area={activeArea}
            items={myList}
            allSpots={FOOD_SPOTS}
            onToggleEaten={handleToggleEaten}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemovePlanItem}
            onClearEaten={handleClearEaten}
            onOpenSpotDetail={setSelectedSpot}
            onNavigateTab={handleTabChange}
          />
        )}
      </main>

      {/* Subtle Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4"
          >
            <div className="rounded-xl bg-[#1F1D1A]/92 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
              {toastMessage}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Bottom Navigation Bar (iPhone Thumb-Zone Anchor) */}
      <nav
        aria-label="下部ナビゲーション"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE4DC] bg-white/94 backdrop-blur-md"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-4 items-center">
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabChange(id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-transform active:scale-95"
                style={{ color: active ? theme.accent : '#7A736A' }}
              >
                <div className="relative">
                  <Icon
                    className={`h-[22px] w-[22px] ${
                      active && id === 'mylist' ? 'fill-current' : ''
                    }`}
                  />
                  {id === 'mylist' && myList.length > 0 && (
                    <span
                      className="font-num absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                      style={{ backgroundColor: theme.accent }}
                    >
                      {myList.length}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Detail Sheet / Modal */}
      <SpotDetailModal
        spot={selectedSpot}
        originCoords={originCoords}
        originLabel={originLabel}
        activeMinutes={activeMinutes}
        isSaved={selectedSpot ? savedIds.has(selectedSpot.id) : false}
        onClose={() => setSelectedSpot(null)}
        onToggleSave={handleToggleSaveSpot}
      />
    </div>
  );
}

export default App;
