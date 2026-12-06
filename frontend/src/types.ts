/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PlanMode =
  | 'full_trip'
  | 'transport'
  | 'hotels'
  | 'weather'
  | 'activities'
  | 'budget';

export interface TripInfo {
  origin: string | null;
  destination: string | null;
  start_date: string | null;
  days: number | null;
  travelers: number;
  budget_inr: number | null;
  travel_style: 'budget' | 'mid' | 'luxury' | string;
  interests: string[];
}

export interface BookingLink {
  label: string;
  partner: string;
  url: string;
}

export interface TrainClassFare {
  class: string;
  price_inr: number;
  estimated?: boolean;
}

export interface TransportService {
  number: string;
  name: string;
  from_stn_code?: string;
  from_stn_name?: string;
  to_stn_code?: string;
  to_stn_name?: string;
  departure?: string;
  arrival?: string;
  duration?: string;
  duration_hours?: number | null;
  runs_on?: string[];
  class_code?: string;
  price_inr: number;
  all_classes?: TrainClassFare[];
  estimated?: boolean;
  irctc_url: string;
  ixigo_url?: string;
  makemytrip_url: string;
  confirmtkt_url?: string;
}

export interface TransportSchedule {
  label: string;
  timing: string;
  duration: string;
  operator: string;
}

export interface TransportLeg {
  mode: 'train' | 'bus' | 'cab' | string;
  from: string;
  to: string;
  distance_km?: number;
  duration_hours: number;
  price_min: number;
  price_max: number;
  note: string;
  services?: TransportService[];
  booking_links?: BookingLink[];
}

export interface TransportOption {
  mode: 'train' | 'bus' | 'cab' | 'self_drive' | 'flight' | string;
  name: string;
  duration_hours: number;
  price_min: number;
  price_max: number;
  note: string;
  is_live?: boolean;
  services?: TransportService[];
  legs?: TransportLeg[];
  schedules?: TransportSchedule[];
  booking_links?: BookingLink[];
}

export interface RecommendedTransport {
  option_name: string;
  reason: string;
}

export interface Coords {
  lat: number;
  lon: number;
}

export interface StationRef {
  station_code: string;
  station_name: string;
}

export interface TransportData {
  origin: string;
  destination: string;
  origin_coords?: Coords | null;
  destination_coords?: Coords | null;
  distance_km: number;
  travelers: number;
  start_date?: string | null;
  price_basis: string;
  direct_train_available?: boolean;
  train_notice?: string | null;
  origin_station?: StationRef | null;
  destination_station?: StationRef | null;
  options: TransportOption[];
}

export interface HotelItem {
  name: string;
  category: string;
  price_per_room_night: number;
  rooms: number;
  total_price: number;
  lat?: number;
  lon?: number;
  address?: string;
  rating?: number;
  reviews_count?: number;
  image_url?: string | null;
}

export interface HotelsData {
  city: string;
  nights: number;
  style: string;
  source: string;
  city_coords?: Coords;
  hotels: HotelItem[];
}

export interface WeatherForecastDay {
  date: string;
  condition: string;
  max_temp_c: number;
  min_temp_c: number;
  rain_chance_pct: number;
}

export interface WeatherData {
  city: string;
  source: string;
  forecast: WeatherForecastDay[];
}

export interface ActivityPlace {
  name: string;
  type: string;
  image_url?: string | null;
  image_query?: string;
  why_visit?: string;
  pro_tip?: string;
  lat?: number;
  lon?: number;
}

export interface ActivitiesData {
  city: string;
  source: string;
  overview?: string;
  city_coords?: Coords;
  places: ActivityPlace[];
  follow_up_questions?: string[];
}

export interface BudgetData {
  transport: number;
  transport_option: string | null;
  hotel: number;
  food: number;
  activities: number;
  total: number;
  limit: number | null;
  over_budget: boolean;
  difference: number | null;
  retrying: boolean;
  tips: string[];
}

export interface ItineraryDay {
  day: number;
  title: string;
  plan: string;
}

export interface PlanResponse {
  mode: PlanMode;
  trip: TripInfo;
  needs_clarification: boolean;
  question: string | null;
  transport: TransportData | null;
  recommended_transport: RecommendedTransport | null;
  selected_transport: string | null;
  hotels: HotelsData | null;
  chosen_hotel: HotelItem | null;
  weather: WeatherData | null;
  activities: ActivitiesData | null;
  budget: BudgetData | null;
  itinerary: ItineraryDay[] | null;
  errors: string[];
  thread_id: string;
  warnings: string[];
}

export interface ParseResponse {
  mode: PlanMode;
  trip: TripInfo;
  missing_fields: string[];
  needs_clarification: boolean;
  question: string | null;
}

export interface HealthResponse {
  status: string;
  redis: boolean;
  plan_storage: string;
  model: string;
}

export interface AgentStat {
  count: number;
  avg_ms: number;
  p95_ms: number;
  max_ms: number;
}

export interface EndpointStat {
  count: number;
  avg_ms: number;
  p95_ms: number;
  max_ms: number;
}

export interface StatsResponse {
  uptime_seconds: number;
  requests: number;
  errors: number;
  llm_fallbacks: number;
  plans: Record<string, Record<string, number>>;
  endpoints: Record<string, EndpointStat>;
  agents: Record<string, AgentStat>;
  cache: {
    hits: number;
    misses: number;
    hit_ratio: number | null;
  };
  model: string;
}

export interface PlanRequestParams {
  mode: PlanMode;
  query: string;
}

export interface ReplanRequestParams {
  thread_id: string;
  selected_transport: string;
}
