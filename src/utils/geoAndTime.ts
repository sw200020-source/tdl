import { OpenStatus, PriceRangeId, ReservationType, TimePreviewMode } from '../types';

export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Haversine distance in meters between two lat/lng coordinates.
 */
export function calculateDistanceMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c);
}

/**
 * Walking time in minutes assuming comfortable park walking pace (75m/min).
 */
export function estimateWalkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 75));
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)}km`;
  }
  return `${meters}m`;
}

/**
 * Get current minutes since midnight in JST (Asia/Tokyo), or simulated preview time.
 */
export function getActiveMinutes(mode: TimePreviewMode): {
  minutes: number;
  displayTime: string;
} {
  if (mode === 'lunch') {
    return { minutes: 12 * 60 + 30, displayTime: '12:30' };
  }
  if (mode === 'evening') {
    return { minutes: 19 * 60 + 15, displayTime: '19:15' };
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const normalizedHour = hour === 24 ? 0 : hour;

  return {
    minutes: normalizedHour * 60 + minute,
    displayTime: `${String(normalizedHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function getOpenStatus(
  openTime: string,
  closeTime: string,
  currentMinutes: number
): {
  status: OpenStatus;
  label: string;
  subLabel: string;
} {
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);

  if (currentMinutes < openMin || currentMinutes >= closeMin) {
    return {
      status: 'closed',
      label: '営業時間外',
      subLabel: `${openTime}〜${closeTime}`,
    };
  }

  const remaining = closeMin - currentMinutes;
  if (remaining <= 45) {
    return {
      status: 'closing_soon',
      label: 'まもなく閉店',
      subLabel: `あと${remaining}分（${closeTime}まで）`,
    };
  }

  return {
    status: 'open',
    label: '営業中',
    subLabel: `${closeTime}まで`,
  };
}

export function matchesPriceRange(price: number, range: PriceRangeId): boolean {
  switch (range) {
    case 'under600':
      return price <= 600;
    case '601_1200':
      return price >= 601 && price <= 1200;
    case '1201_2500':
      return price >= 1201 && price <= 2500;
    case 'over2500':
      return price >= 2500;
    default:
      return true;
  }
}

export function getReservationMeta(type: ReservationType): {
  label: string;
  shortLabel: string;
  tone: 'alert' | 'warm' | 'info' | 'neutral';
} {
  switch (type) {
    case 'required':
      return {
        label: '事前予約必須',
        shortLabel: '要予約',
        tone: 'alert',
      };
    case 'ps_recommended':
      return {
        label: 'プライオリティシーティング推奨',
        shortLabel: 'PS推奨',
        tone: 'warm',
      };
    case 'mobile_order':
      return {
        label: 'モバイルオーダー対応',
        shortLabel: 'モバイルオーダー',
        tone: 'info',
      };
    case 'no_reservation':
      return {
        label: '予約不要・そのまま利用OK',
        shortLabel: '予約不要',
        tone: 'neutral',
      };
  }
}

export function buildGoogleMapsUrl(
  lat: number,
  lng: number,
  shopName?: string
): string {
  const destination = shopName
    ? `${lat},${lng}`
    : `${lat},${lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    destination
  )}&travelmode=walking`;
}

export function formatReleaseDate(daysFromToday: number): {
  dateText: string;
  countdownText: string;
  weekday: string;
} {
  const target = new Date();
  target.setDate(target.getDate() + daysFromToday);
  const month = target.getMonth() + 1;
  const day = target.getDate();
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  const weekday = weekdays[target.getDay()];

  return {
    dateText: `${month}月${day}日(${weekday})`,
    countdownText: daysFromToday <= 0 ? '本日スタート' : `あと${daysFromToday}日`,
    weekday,
  };
}

export function formatYen(amount: number): string {
  return `¥${amount.toLocaleString('ja-JP')}`;
}
