import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Coffee,
  Croissant,
  CupSoda,
  Drumstick,
  ExternalLink,
  Heart,
  LocateFixed,
  Maximize2,
  Minus,
  Plus,
  Popcorn,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { AreaId, FoodCategory, FoodSpot } from '../types';
import { AREA_THEMES, CATEGORY_LABELS } from '../data/resortData';
import {
  Coordinates,
  buildGoogleMapsUrl,
  calculateDistanceMeters,
  estimateWalkMinutes,
  formatDistance,
  formatYen,
  getOpenStatus,
} from '../utils/geoAndTime';
import { FoodImage } from './FoodImage';

interface MapViewProps {
  area: AreaId;
  spots: FoodSpot[];
  originCoords: Coordinates;
  originLabel: string;
  useGps: boolean;
  activeMinutes: number;
  savedIds: Set<string>;
  onToggleSave: (spot: FoodSpot) => void;
  onOpenDetail: (spot: FoodSpot) => void;
  onToggleGps: () => void;
}

// Geographic bounding box covering Tokyo Disneyland, Tokyo DisneySea, and Ikspiari
const MAP_BOUNDS = {
  minLat: 35.6214,
  maxLat: 35.6376,
  minLng: 139.8758,
  maxLng: 139.8915,
};

const WORLD_W = 1000;
const WORLD_H = 880;

function projectLatLng(lat: number, lng: number): { x: number; y: number } {
  const x =
    ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) *
    WORLD_W;
  const y =
    ((MAP_BOUNDS.maxLat - lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) *
    WORLD_H;
  return { x, y };
}

const AREA_CAMERA: Record<AreaId | 'all', { lat: number; lng: number; zoom: number }> = {
  land: { lat: 35.6326, lng: 139.8808, zoom: 1.55 },
  sea: { lat: 35.6258, lng: 139.8845, zoom: 1.5 },
  ikspiari: { lat: 35.6344, lng: 139.8861, zoom: 1.85 },
  all: { lat: 35.6296, lng: 139.8835, zoom: 0.92 },
};

const CATEGORY_ICON: Record<
  FoodCategory,
  React.ComponentType<{ className?: string }>
> = {
  churros_sweets: Coffee,
  meat_savory: Drumstick,
  popcorn: Popcorn,
  drink: CupSoda,
  restaurant: Utensils,
  bakery_cafe: Croissant,
};

export const MapView: React.FC<MapViewProps> = ({
  area,
  spots,
  originCoords,
  originLabel,
  useGps,
  activeMinutes,
  savedIds,
  onToggleSave,
  onOpenDetail,
  onToggleGps,
}) => {
  const theme = AREA_THEMES[area];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [showAllAreas, setShowAllAreas] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | FoodCategory>('all');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);

  // Pan & Zoom state in screen pixels relative to container center
  const [zoom, setZoom] = useState(AREA_CAMERA[area].zoom);
  const [centerWorld, setCenterWorld] = useState(() =>
    projectLatLng(AREA_CAMERA[area].lat, AREA_CAMERA[area].lng)
  );
  const [containerSize, setContainerSize] = useState({ w: 400, h: 600 });

  // Pointer drag state
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originCenterX: number;
    originCenterY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    originCenterX: 500,
    originCenterY: 440,
    moved: false,
  });

  // Track container dimensions
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setContainerSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Recenter smoothly when active area changes
  useEffect(() => {
    if (showAllAreas) return;
    const cam = AREA_CAMERA[area];
    setCenterWorld(projectLatLng(cam.lat, cam.lng));
    setZoom(cam.zoom);
    setSelectedSpotId(null);
  }, [area, showAllAreas]);

  const visibleSpots = useMemo(() => {
    return spots.filter((s) => {
      if (!showAllAreas && s.area !== area) return false;
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      return true;
    });
  }, [spots, area, showAllAreas, categoryFilter]);

  const selectedSpot = useMemo(
    () => spots.find((s) => s.id === selectedSpotId) ?? null,
    [spots, selectedSpotId]
  );

  const originWorld = projectLatLng(originCoords.lat, originCoords.lng);

  // Convert world coordinates to screen coordinates inside container
  const tx = containerSize.w / 2 - centerWorld.x * zoom;
  const ty = containerSize.h / 2 - centerWorld.y * zoom;

  const focusOnSpot = (spot: FoodSpot) => {
    setSelectedSpotId(spot.id);
    const pt = projectLatLng(spot.lat, spot.lng);
    // Offset slightly upward so bottom preview card doesn't cover the pin
    setCenterWorld({ x: pt.x, y: pt.y + 45 / zoom });
  };

  const handleResetView = () => {
    const key = showAllAreas ? 'all' : area;
    const cam = AREA_CAMERA[key];
    setCenterWorld(projectLatLng(cam.lat, cam.lng));
    setZoom(cam.zoom);
  };

  const handleToggleAllAreas = () => {
    const next = !showAllAreas;
    setShowAllAreas(next);
    const cam = AREA_CAMERA[next ? 'all' : area];
    setCenterWorld(projectLatLng(cam.lat, cam.lng));
    setZoom(cam.zoom);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originCenterX: centerWorld.x,
      originCenterY: centerWorld.y,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const nextX = Math.max(
      80,
      Math.min(WORLD_W - 80, dragRef.current.originCenterX - dx / zoom)
    );
    const nextY = Math.max(
      80,
      Math.min(WORLD_H - 80, dragRef.current.originCenterY - dy / zoom)
    );
    setCenterWorld({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.75, Math.min(2.6, z * factor)));
  };

  // Pre-projected landmark coordinates for crisp vector geography
  const landCenter = projectLatLng(35.6329, 139.8804);
  const seaHarbor = projectLatLng(35.6266, 139.8851);
  const seaFs = projectLatLng(35.6236, 139.8801);
  const seaAwf = projectLatLng(35.6264, 139.8881);
  const iksCenter = projectLatLng(35.6342, 139.8864);
  const maihamaStation = projectLatLng(35.6362, 139.8837);

  return (
    <div className="mx-auto flex h-[calc(100dvh-185px)] min-h-[460px] w-full max-w-6xl flex-col px-0 pb-2 md:h-[calc(100dvh-190px)] md:px-6 md:pt-3">
      <div className="relative flex-1 overflow-hidden border-y border-[#E6E0D6] bg-[#E8EFEA] md:rounded-3xl md:border">
        {/* Top Floating Filter Strip */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2">
          <div className="pointer-events-auto flex items-center justify-between gap-2">
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#EAE4DC] bg-white/92 p-1.5 shadow-sm backdrop-blur-md">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="min-h-[34px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap"
                style={
                  categoryFilter === 'all'
                    ? { backgroundColor: theme.accent, color: '#FFFFFF' }
                    : { color: '#524C44' }
                }
              >
                すべて ({visibleSpots.length})
              </button>
              {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className="min-h-[34px] shrink-0 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
                    style={
                      active
                        ? { backgroundColor: theme.accent, color: '#FFFFFF' }
                        : { color: '#524C44' }
                    }
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleAllAreas}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors whitespace-nowrap"
              style={
                showAllAreas
                  ? {
                      backgroundColor: '#1F1D1A',
                      borderColor: '#1F1D1A',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'rgba(255,255,255,0.92)',
                      borderColor: '#EAE4DC',
                      color: '#3F3A34',
                    }
              }
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{showAllAreas ? '全体表示中' : '全エリア'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Map Stage */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
          aria-label="東京ディズニーリゾート 食べ歩きマップ"
        >
          <div
            style={{
              width: WORLD_W,
              height: WORLD_H,
              transform: `translate3d(${tx}px, ${ty}px, 0) scale(${zoom})`,
              transformOrigin: '0 0',
              transition: dragRef.current.active
                ? 'none'
                : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="absolute left-0 top-0"
          >
            {/* Vector Resort Geography SVG */}
            <svg
              width={WORLD_W}
              height={WORLD_H}
              viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
              className="pointer-events-none block h-full w-full"
            >
              {/* Base Warm Landmass */}
              <rect width={WORLD_W} height={WORLD_H} fill="#F3EFE8" />

              {/* Tokyo Bay Water (South & West Coastline) */}
              <path
                d="M 0,680 Q 180,715 360,760 T 760,810 L 1000,790 L 1000,880 L 0,880 Z"
                fill="#CFE4EB"
              />
              <path
                d="M 0,380 Q 45,510 85,685 L 0,720 Z"
                fill="#CFE4EB"
              />

              {/* Tokyo Disneyland Park Zone */}
              <ellipse
                cx={landCenter.x}
                cy={landCenter.y}
                rx={245}
                ry={185}
                fill="#FAF2F4"
                stroke="#EBC8D0"
                strokeWidth="2"
              />
              {/* Castle Moat Waterway */}
              <circle
                cx={landCenter.x}
                cy={landCenter.y}
                r={52}
                fill="#D7EAF0"
                stroke="#BCD9E2"
                strokeWidth="1.5"
              />
              {/* Cinderella Castle Plaza Center */}
              <circle
                cx={landCenter.x}
                cy={landCenter.y}
                r={26}
                fill="#FDF7F8"
                stroke="#E5BAC4"
                strokeWidth="1.5"
              />
              {/* Promenade Paths */}
              <line
                x1={landCenter.x}
                y1={landCenter.y - 115}
                x2={landCenter.x}
                y2={landCenter.y - 26}
                stroke="#E7D8C8"
                strokeWidth="10"
                strokeLinecap="round"
              />

              {/* Tokyo DisneySea Park Zone */}
              <path
                d={`M ${seaFs.x - 95},${seaFs.y - 60}
                    Q ${seaHarbor.x - 100},${seaHarbor.y - 165} ${seaAwf.x + 115},${seaAwf.y - 120}
                    Q ${seaAwf.x + 150},${seaAwf.y + 70} ${seaHarbor.x + 40},${seaHarbor.y + 150}
                    Q ${seaFs.x + 20},${seaFs.y + 120} ${seaFs.x - 105},${seaFs.y + 60} Z`}
                fill="#EDF6F7"
                stroke="#BDDCE1"
                strokeWidth="2"
              />
              {/* Mediterranean Harbor & Waterways */}
              <path
                d={`M ${seaHarbor.x - 60},${seaHarbor.y - 25}
                    Q ${seaHarbor.x + 10},${seaHarbor.y - 65} ${seaHarbor.x + 85},${seaHarbor.y - 10}
                    Q ${seaHarbor.x + 95},${seaHarbor.y + 65} ${seaHarbor.x + 10},${seaHarbor.y + 75}
                    Q ${seaHarbor.x - 75},${seaHarbor.y + 55} ${seaHarbor.x - 60},${seaHarbor.y - 25} Z`}
                fill="#C4E1EA"
                stroke="#A8D0DC"
                strokeWidth="1.5"
              />
              {/* Fantasy Springs Lagoon */}
              <ellipse
                cx={seaFs.x + 10}
                cy={seaFs.y + 15}
                rx={55}
                ry={34}
                fill="#C9E5EC"
              />

              {/* Ikspiari Town Zone */}
              <rect
                x={iksCenter.x - 120}
                y={iksCenter.y - 88}
                width={235}
                height={165}
                rx={42}
                fill="#FBF4E7"
                stroke="#E7CFA9"
                strokeWidth="2"
              />

              {/* Disney Resort Line Monorail Loop */}
              <path
                d={`M ${maihamaStation.x},${maihamaStation.y + 24}
                    C ${landCenter.x + 100},${landCenter.y - 165} ${landCenter.x - 245},${landCenter.y - 110} ${landCenter.x - 255},${landCenter.y + 130}
                    C ${seaFs.x - 140},${seaFs.y + 80} ${seaHarbor.x - 60},${seaHarbor.y + 170} ${seaAwf.x + 135},${seaAwf.y + 65}
                    C ${iksCenter.x + 155},${iksCenter.y + 120} ${iksCenter.x + 130},${maihamaStation.y + 20} ${maihamaStation.x},${maihamaStation.y + 24} Z`}
                fill="none"
                stroke="#D1C7B8"
                strokeWidth="3"
                strokeDasharray="8 6"
              />

              {/* JR Maihama Station Track */}
              <line
                x1={320}
                y1={maihamaStation.y - 16}
                x2={980}
                y2={maihamaStation.y - 16}
                stroke="#C9C1B6"
                strokeWidth="4"
              />

              {/* Subtle Area & Landmark Typography Labels */}
              <g
                fontFamily="Zen Maru Gothic, Noto Sans JP, sans-serif"
                textAnchor="middle"
              >
                <text
                  x={landCenter.x}
                  y={landCenter.y - 152}
                  fontSize="15"
                  fontWeight="700"
                  fill="#B0465B"
                  opacity="0.85"
                >
                  東京ディズニーランド
                </text>
                <text
                  x={landCenter.x}
                  y={landCenter.y + 4}
                  fontSize="10"
                  fontWeight="700"
                  fill="#8F4C5A"
                >
                  シンデレラ城
                </text>
                <text
                  x={landCenter.x - 135}
                  y={landCenter.y + 35}
                  fontSize="9.5"
                  fill="#8B7E74"
                >
                  ウエスタンランド
                </text>
                <text
                  x={landCenter.x + 135}
                  y={landCenter.y - 5}
                  fontSize="9.5"
                  fill="#8B7E74"
                >
                  トゥモローランド
                </text>
                <text
                  x={landCenter.x + 15}
                  y={landCenter.y + 92}
                  fontSize="9.5"
                  fill="#8B7E74"
                >
                  ファンタジーランド
                </text>

                <text
                  x={seaHarbor.x + 15}
                  y={seaHarbor.y - 108}
                  fontSize="15"
                  fontWeight="700"
                  fill="#136F7D"
                  opacity="0.88"
                >
                  東京ディズニーシー
                </text>
                <text
                  x={seaHarbor.x + 10}
                  y={seaHarbor.y + 18}
                  fontSize="10"
                  fontWeight="700"
                  fill="#175B66"
                >
                  メディテレーニアンハーバー
                </text>
                <text
                  x={seaAwf.x + 25}
                  y={seaAwf.y - 5}
                  fontSize="9.5"
                  fill="#6E7C7E"
                >
                  アメリカンウォーターフロント
                </text>
                <text
                  x={seaFs.x}
                  y={seaFs.y - 32}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#2C6C75"
                >
                  ファンタジースプリングス
                </text>

                <text
                  x={iksCenter.x}
                  y={iksCenter.y - 62}
                  fontSize="14"
                  fontWeight="700"
                  fill="#A35E15"
                  opacity="0.9"
                >
                  イクスピアリ
                </text>
                <text
                  x={maihamaStation.x}
                  y={maihamaStation.y - 26}
                  fontSize="10"
                  fontWeight="700"
                  fill="#6D665D"
                >
                  JR 舞浜駅
                </text>
                <text
                  x={185}
                  y={815}
                  fontSize="13"
                  fontWeight="500"
                  fill="#6A9AA8"
                  letterSpacing="0.2em"
                >
                  東京湾
                </text>
              </g>
            </svg>

            {/* Reference Spot / Live GPS User Marker */}
            <div
              style={{
                left: originWorld.x,
                top: originWorld.y,
                transform: `translate(-50%, -50%) scale(${1 / zoom})`,
              }}
              className="pointer-events-none absolute z-10 flex flex-col items-center"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] shadow-md">
                <div className="h-2 w-2 rounded-full bg-white" />
              </div>
              <span className="mt-1 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-[#1E40AF] shadow-xs whitespace-nowrap">
                {useGps ? '現在地' : originLabel}
              </span>
            </div>

            {/* Spot Pins */}
            {visibleSpots.map((spot) => {
              const pt = projectLatLng(spot.lat, spot.lng);
              const spotTheme = AREA_THEMES[spot.area];
              const isSelected = selectedSpotId === spot.id;
              const openInfo = getOpenStatus(
                spot.openTime,
                spot.closeTime,
                activeMinutes
              );
              const Icon = CATEGORY_ICON[spot.category];

              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => focusOnSpot(spot)}
                  aria-label={`${spot.shopName} ${spot.signatureItem}`}
                  style={{
                    left: pt.x,
                    top: pt.y,
                    transform: `translate(-50%, -100%) scale(${
                      (isSelected ? 1.18 : 1) / zoom
                    })`,
                    zIndex: isSelected ? 30 : 15,
                  }}
                  className="group absolute flex flex-col items-center focus-visible:outline-none"
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform"
                    style={{
                      backgroundColor:
                        openInfo.status === 'closed'
                          ? '#8F887E'
                          : spotTheme.accent,
                      boxShadow: isSelected
                        ? `0 0 0 4px ${spotTheme.accentSoft}, 0 6px 16px rgba(0,0,0,0.2)`
                        : undefined,
                    }}
                  >
                    <Icon className="h-4.5 w-4.5 text-white" />
                  </div>
                  <div
                    className="mt-0.5 max-w-[110px] truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-xs"
                    style={
                      isSelected
                        ? {
                            backgroundColor: '#1F1D1A',
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: 'rgba(255,255,255,0.95)',
                            color: '#2B2722',
                          }
                    }
                  >
                    {spot.shopName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right-Side Thumb-Zone Map Controls */}
        <div className="absolute right-3 bottom-4 z-20 flex flex-col gap-2">
          <button
            type="button"
            onClick={onToggleGps}
            aria-label="現在地を取得"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EAE4DC] bg-white/95 text-[#1F1D1A] shadow-sm backdrop-blur-md active:scale-95"
            style={useGps ? { color: '#2563EB', borderColor: '#BFDBFE' } : undefined}
          >
            <LocateFixed className="h-5 w-5" />
          </button>
          <div className="flex flex-col overflow-hidden rounded-2xl border border-[#EAE4DC] bg-white/95 shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, z * 1.2))}
              aria-label="拡大"
              className="flex h-11 w-11 items-center justify-center border-b border-[#EFEAE2] text-[#1F1D1A] active:bg-[#F5F1EB]"
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, z * 0.84))}
              aria-label="縮小"
              className="flex h-11 w-11 items-center justify-center text-[#1F1D1A] active:bg-[#F5F1EB]"
            >
              <Minus className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetView}
            className="flex h-11 items-center justify-center rounded-2xl border border-[#EAE4DC] bg-white/95 px-2.5 text-[11px] font-bold text-[#3F3A34] shadow-sm backdrop-blur-md active:scale-95"
          >
            中央
          </button>
        </div>

        {/* Bottom Floating Preview Card on Pin Tap */}
        <AnimatePresence>
          {selectedSpot && (
            <motion.div
              key={selectedSpot.id}
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-3 bottom-3 z-30 md:left-4 md:right-auto md:w-[400px]"
            >
              {(() => {
                const spotTheme = AREA_THEMES[selectedSpot.area];
                const dist = calculateDistanceMeters(originCoords, {
                  lat: selectedSpot.lat,
                  lng: selectedSpot.lng,
                });
                const walkMin = estimateWalkMinutes(dist);
                const openInfo = getOpenStatus(
                  selectedSpot.openTime,
                  selectedSpot.closeTime,
                  activeMinutes
                );
                const isSaved = savedIds.has(selectedSpot.id);
                const mapsUrl = buildGoogleMapsUrl(
                  selectedSpot.lat,
                  selectedSpot.lng,
                  selectedSpot.shopName
                );

                return (
                  <div className="overflow-hidden rounded-2xl border border-[#E5DFD6] bg-white p-3.5 shadow-xl">
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(selectedSpot)}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F2EFEA]"
                      >
                        <FoodImage
                          src={selectedSpot.image}
                          alt={selectedSpot.signatureItem}
                          category={selectedSpot.category}
                          className="h-full w-full"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[11px] text-[#756E65]">
                              {selectedSpot.subArea} · {selectedSpot.shopName}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenDetail(selectedSpot)}
                              className="font-display mt-0.5 line-clamp-1 text-left text-sm font-bold text-[#1F1D1A]"
                            >
                              {selectedSpot.signatureItem}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedSpotId(null)}
                            aria-label="プレビューを閉じる"
                            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#756E65] hover:bg-[#F4F0EA]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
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
                          <span className="text-[#C8C0B4]">·</span>
                          <span className="font-num text-[#3F3A34]">
                            {formatDistance(dist)}（徒歩{walkMin}分）
                          </span>
                          <span className="text-[#C8C0B4]">·</span>
                          <span className="font-num inline-flex items-center gap-0.5 font-semibold text-[#1F1D1A]">
                            <Star className="h-3 w-3 fill-[#D98A1F] text-[#D98A1F]" />
                            {selectedSpot.rating.toFixed(1)}
                          </span>
                        </div>

                        <div className="font-num mt-1 text-sm font-bold text-[#1F1D1A]">
                          {formatYen(selectedSpot.price)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSave(selectedSpot)}
                        aria-label={isSaved ? '保存解除' : 'マイリスト保存'}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] active:scale-95"
                      >
                        <Heart
                          className="h-4.5 w-4.5"
                          style={
                            isSaved
                              ? { fill: spotTheme.accent, color: spotTheme.accent }
                              : { color: '#4A443D' }
                          }
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenDetail(selectedSpot)}
                        className="min-h-[44px] flex-1 rounded-xl border border-[#DDD6CB] bg-white px-3 text-xs font-bold text-[#1F1D1A] active:scale-[0.98] whitespace-nowrap"
                      >
                        詳細・メニュー
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] flex-[1.2] items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold text-white active:scale-[0.98] whitespace-nowrap"
                        style={{ backgroundColor: spotTheme.accent }}
                      >
                        <span>経路案内</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
