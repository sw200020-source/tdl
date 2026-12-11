export type AreaId = 'land' | 'sea' | 'ikspiari';

export type FoodCategory =
  | 'churros_sweets'
  | 'meat_savory'
  | 'popcorn'
  | 'drink'
  | 'restaurant'
  | 'bakery_cafe';

export type PriceRangeId =
  | 'all'
  | 'under600'
  | '601_1200'
  | '1201_2500'
  | 'over2500';

export type SortOption = 'nearest' | 'trending' | 'rating' | 'cheapest';

export type ReservationType =
  | 'required'
  | 'ps_recommended'
  | 'mobile_order'
  | 'no_reservation';

export type OpenStatus = 'open' | 'closing_soon' | 'closed';

export type NavTab = 'explore' | 'map' | 'upcoming' | 'mylist';

export type UpcomingType = 'new_food' | 'new_shop';

export type TimePreviewMode = 'live' | 'lunch' | 'evening';

export interface MenuItem {
  name: string;
  price: number;
  note?: string;
  isLimited?: boolean;
  isPopular?: boolean;
}

export interface FoodSpot {
  id: string;
  area: AreaId;
  subArea: string;
  shopName: string;
  signatureItem: string;
  price: number;
  category: FoodCategory;
  rating: number;
  reviewCount: number;
  trendScore: number;
  trendNote: string;
  isLimited: boolean;
  limitedPeriod?: string;
  mobileOrder: boolean;
  reservationType: ReservationType;
  reservationNote: string;
  openTime: string; // "HH:MM"
  closeTime: string; // "HH:MM"
  waitTimeLabel: string;
  seatsLabel: string;
  lat: number;
  lng: number;
  image: string;
  description: string;
  menus: MenuItem[];
}

export interface UpcomingItem {
  id: string;
  area: AreaId;
  subArea: string;
  type: UpcomingType;
  title: string;
  shopName: string;
  price: number;
  priceNote?: string;
  daysFromToday: number;
  endPeriodLabel?: string;
  category: FoodCategory;
  summary: string;
  highlight: string;
  image: string;
  reservationType: ReservationType;
}

export interface ReferenceSpot {
  id: string;
  area: AreaId;
  name: string;
  shortName: string;
  lat: number;
  lng: number;
}

export interface SavedPlanItem {
  id: string;
  sourceType: 'spot' | 'upcoming';
  area: AreaId;
  subArea: string;
  title: string;
  shopName: string;
  price: number;
  category: FoodCategory;
  image: string;
  eaten: boolean;
  quantity: number;
  savedAt: number;
  releaseDateLabel?: string;
}

export interface AreaTheme {
  id: AreaId;
  name: string;
  fullName: string;
  subtitle: string;
  accent: string;
  accentDeep: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
}
