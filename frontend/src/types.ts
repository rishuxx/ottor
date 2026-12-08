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
  memory_applied?: string[];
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
  redis_ping_ms?: number | null;
  plan_storage: string;
  sqlite_size_kb?: number | null;
  model: string;
  auth_configured?: boolean;
  langsmith_tracing?: boolean;
  langsmith_project?: string;
  rate_limit_per_minute?: number;
}

export interface AgentStat {
  count: number;
  min_ms?: number;
  avg_ms: number;
  p95_ms: number;
  max_ms: number;
  last_ms?: number;
}

export interface EndpointStat {
  count: number;
  min_ms?: number;
  avg_ms: number;
  p95_ms: number;
  max_ms: number;
  last_ms?: number;
}

export interface RedisDetails {
  connected: boolean;
  url: string;
  ping_ms: number | null;
  version: string | null;
  used_memory_human: string | null;
  used_memory_bytes: number | null;
  connected_clients: number | null;
  total_keys: number;
  uptime_seconds: number | null;
  keyspace_hits: number;
  keyspace_misses: number;
  cache_keys_total: number;
  cache_keys_by_prefix: Record<string, number>;
  rate_limit_keys: number;
  rate_limit_per_minute: number;
}

export interface RedisProbeResult {
  ok: boolean;
  ping_ms: number | null;
  roundtrip_ms: number | null;
  verified: boolean;
  timestamp?: string;
  error?: string;
}

export interface LlmPipelineTier {
  tier: number;
  provider: string;
  model: string;
  configured: boolean;
  role: string;
}

export interface RecentRequestItem {
  timestamp: string;
  path: string;
  status: number;
  duration_ms: number;
  request_id: string;
}

export interface RecentEventItem {
  timestamp: string;
  kind: string;
  message: string;
  level: 'info' | 'success' | 'warn' | 'error' | string;
}

export interface StatsResponse {
  uptime_seconds: number;
  requests: number;
  requests_per_minute?: number;
  errors: number;
  success_rate?: number;
  status_codes?: {
    '2xx': number;
    '4xx': number;
    '5xx': number;
  };
  llm_fallbacks: number;
  fallback_by_model?: Record<string, number>;
  plans: Record<string, Record<string, number>>;
  endpoints: Record<string, EndpointStat>;
  agents: Record<string, AgentStat>;
  orchestration?: {
    measured: boolean;
    parallel_agents_count: number;
    sequential_avg_ms: number;
    parallel_wall_ms: number;
    time_saved_ms: number;
    speedup_factor: number | null;
  };
  recent_requests?: RecentRequestItem[];
  recent_events?: RecentEventItem[];
  system?: {
    python_version: string;
    platform: string;
    pid: number;
    threads: number;
    memory_mb: number | null;
  };
  cache: {
    hits: number;
    misses: number;
    hit_ratio: number | null;
  };
  redis?: RedisDetails;
  llm_pipeline?: LlmPipelineTier[];
  services?: {
    plan_storage: string;
    sqlite_size_kb: number | null;
    auth_configured: boolean;
    langsmith_tracing: boolean;
    langsmith_project: string;
    rate_limit_per_minute: number;
    prometheus_endpoint: string;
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

export interface UserMemory {
  home_city: string;
  travel_style: '' | 'budget' | 'mid' | 'luxury' | string;
  typical_budget_inr: number | null;
  default_travelers: number | null;
  favorite_interests: string[];
  recent_destinations: string[];
  notes: string;
  auto_apply: boolean;
  updated_at: string | null;
}

export interface SavedTripSummary {
  id: string;
  thread_id: string;
  title: string;
  query: string;
  mode: PlanMode | string;
  origin: string;
  destination: string;
  days: number | null;
  budget_inr: number | null;
  travel_style: string;
  saved_at: string;
}

export interface SavedTripDetail extends SavedTripSummary {
  plan: PlanResponse;
}

export interface TripHistorySummary {
  id: string;
  thread_id: string;
  query: string;
  mode: PlanMode | string;
  origin: string;
  destination: string;
  days: number | null;
  budget_inr: number | null;
  outcome: string;
  searched_at: string;
}

export interface TripHistoryDetail extends TripHistorySummary {
  plan: PlanResponse;
}
