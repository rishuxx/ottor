/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  HealthResponse,
  PlanMode,
  PlanRequestParams,
  PlanResponse,
  RedisProbeResult,
  ReplanRequestParams,
  SavedTripDetail,
  SavedTripSummary,
  StatsResponse,
  TripHistoryDetail,
  TripHistorySummary,
  UserMemory,
} from './types';
import { supabase } from './lib/supabase';

async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000';
export const USE_MOCK = false;

const MOCK_PUNE_GOA_PLAN: PlanResponse = {
  mode: 'full_trip',
  trip: {
    origin: 'Pune',
    destination: 'Goa',
    start_date: null,
    days: 5,
    travelers: 2,
    budget_inr: 60000,
    travel_style: 'mid',
    interests: ['beaches', 'seafood'],
  },
  needs_clarification: false,
  question: null,
  transport: {
    origin: 'Pune',
    destination: 'Goa',
    distance_km: 473,
    travelers: 2,
    price_basis: 'One way, total for all travelers, estimated',
    options: [
      {
        mode: 'train',
        name: 'Train (Sleeper)',
        duration_hours: 10.5,
        price_min: 450,
        price_max: 750,
        note: 'Cheapest, less comfortable',
      },
      {
        mode: 'train',
        name: 'Train (3AC)',
        duration_hours: 10.5,
        price_min: 1150,
        price_max: 1500,
        note: 'Comfortable, good value',
      },
      {
        mode: 'bus',
        name: 'Government bus',
        duration_hours: 10.5,
        price_min: 950,
        price_max: 1400,
        note: 'Budget friendly',
      },
      {
        mode: 'bus',
        name: 'Private AC sleeper bus',
        duration_hours: 10.5,
        price_min: 1400,
        price_max: 2350,
        note: 'Many departures, overnight option',
      },
      {
        mode: 'cab',
        name: 'Cab',
        duration_hours: 7.9,
        price_min: 5700,
        price_max: 8500,
        note: '1 cab(s), door to door',
      },
      {
        mode: 'self_drive',
        name: 'Self-drive',
        duration_hours: 7.9,
        price_min: 3800,
        price_max: 5200,
        note: 'Fuel and tolls, flexible',
      },
      {
        mode: 'flight',
        name: 'Flight',
        duration_hours: 3.7,
        price_min: 6350,
        price_max: 11450,
        note: 'Fastest, includes airport time',
      },
    ],
  },
  recommended_transport: {
    option_name: 'Train (3AC)',
    reason:
      'It offers a comfortable 10.5‑hour journey at a mid‑range price, making it the best balance of cost and comfort for two travelers.',
  },
  selected_transport: null,
  hotels: {
    city: 'Goa',
    nights: 4,
    style: 'mid',
    source: 'Names from OpenStreetMap, prices estimated',
    hotels: [
      {
        name: 'Santana Beach Resort',
        category: 'mid',
        price_per_room_night: 4000,
        rooms: 1,
        total_price: 16000,
      },
      {
        name: 'Afonso Guesthouse',
        category: 'mid',
        price_per_room_night: 5300,
        rooms: 1,
        total_price: 21200,
      },
      {
        name: 'Menino Regency',
        category: 'mid',
        price_per_room_night: 5300,
        rooms: 1,
        total_price: 21200,
      },
      {
        name: 'Mandovi',
        category: 'mid',
        price_per_room_night: 5900,
        rooms: 1,
        total_price: 23600,
      },
      {
        name: "OYO 805 Hotel Manvin's",
        category: 'mid',
        price_per_room_night: 6900,
        rooms: 1,
        total_price: 27600,
      },
    ],
  },
  chosen_hotel: {
    name: 'Menino Regency',
    category: 'mid',
    price_per_room_night: 5300,
    rooms: 1,
    total_price: 21200,
  },
  weather: {
    city: 'Goa',
    source: 'Weather data by Open-Meteo.com',
    forecast: [
      {
        date: '2026-10-05',
        condition: 'Light drizzle',
        max_temp_c: 30.9,
        min_temp_c: 27.1,
        rain_chance_pct: 100,
      },
      {
        date: '2026-10-06',
        condition: 'Light drizzle',
        max_temp_c: 31.4,
        min_temp_c: 25.6,
        rain_chance_pct: 91,
      },
      {
        date: '2026-10-07',
        condition: 'Light drizzle',
        max_temp_c: 31.5,
        min_temp_c: 25.9,
        rain_chance_pct: 62,
      },
      {
        date: '2026-10-08',
        condition: 'Light drizzle',
        max_temp_c: 32.0,
        min_temp_c: 26.0,
        rain_chance_pct: 50,
      },
      {
        date: '2026-10-09',
        condition: 'Light drizzle',
        max_temp_c: 31.8,
        min_temp_c: 25.9,
        rain_chance_pct: 86,
      },
    ],
  },
  activities: {
    city: 'Goa',
    source: 'Popular places',
    places: [
      {
        name: 'Calangute Beach',
        type: 'popular',
      },
      {
        name: 'Baga Beach',
        type: 'popular',
      },
      {
        name: 'Fort Aguada',
        type: 'popular',
      },
      {
        name: 'Basilica of Bom Jesus',
        type: 'popular',
      },
      {
        name: 'Anjuna Beach',
        type: 'popular',
      },
      {
        name: 'Chapora Fort',
        type: 'popular',
      },
    ],
  },
  budget: {
    transport: 2650,
    transport_option: 'Train (3AC)',
    hotel: 21200,
    food: 12000,
    activities: 10000,
    total: 45850,
    limit: 60000,
    over_budget: false,
    difference: 14150,
    retrying: false,
    tips: [],
  },
  itinerary: [
    {
      day: 1,
      title: 'Arrival & Fort Aguada',
      plan: 'Morning: Arrive in Goa and check into Menino Regency. Afternoon: Explore Fort Aguada, enjoy panoramic views and learn about its history. Evening: Relax at the hotel and stroll along the nearby promenade.',
    },
    {
      day: 2,
      title: 'Chapora Fort Exploration',
      plan: 'Morning: Visit Chapora Fort, admire the sea view and historic architecture. Afternoon: Continue exploring the fort grounds and capture photos. Evening: Return to hotel for a quiet dinner.',
    },
    {
      day: 3,
      title: 'Basilica of Bom Jesus',
      plan: 'Morning: Tour the Basilica of Bom Jesus, a UNESCO site, and appreciate its baroque interior. Afternoon: Visit the nearby museum or relax in the church courtyard. Evening: Enjoy local cuisine at a nearby restaurant.',
    },
    {
      day: 4,
      title: 'Calangute Beach (weather permitting)',
      plan: 'Morning: Head to Calangute Beach for sun and surf, if the weather allows. Afternoon: Take a leisurely walk along the shoreline and try local beachside snacks. Evening: Return to the hotel and unwind.',
    },
    {
      day: 5,
      title: 'Baga & Anjuna Beaches',
      plan: 'Morning: Start at Baga Beach, enjoy the lively atmosphere and water activities. Afternoon: Move to Anjuna Beach, explore the flea market and relax on the sand. Evening: Conclude the trip with a farewell dinner at the hotel before departure.',
    },
  ],
  errors: [],
  thread_id: 'ba9466fc-7165-4266-b3e6-ba78bf5ff5c2',
  warnings: [],
};

const MOCK_STATS: StatsResponse = {
  uptime_seconds: 1262,
  requests: 18,
  errors: 5,
  llm_fallbacks: 2,
  plans: {
    full_trip: {
      error: 2,
      ok: 1,
      replan: 1,
      clarification: 1,
    },
    transport: {
      ok: 1,
    },
    hotels: {
      ok: 1,
    },
    weather: {
      ok: 1,
    },
    activities: {
      ok: 1,
    },
    budget: {
      error: 3,
      ok: 1,
    },
  },
  endpoints: {
    '/health': {
      count: 5,
      avg_ms: 409,
      p95_ms: 2042,
      max_ms: 2042,
    },
    '/plan': {
      count: 12,
      avg_ms: 38564,
      p95_ms: 113898,
      max_ms: 113898,
    },
    '/replan': {
      count: 1,
      avg_ms: 6307,
      p95_ms: 6307,
      max_ms: 6307,
    },
  },
  agents: {
    parser: {
      count: 12,
      avg_ms: 1562,
      p95_ms: 7015,
      max_ms: 7015,
    },
    weather: {
      count: 4,
      avg_ms: 8788,
      p95_ms: 14387,
      max_ms: 14387,
    },
    transport: {
      count: 8,
      avg_ms: 6845,
      p95_ms: 15780,
      max_ms: 15780,
    },
    hotels: {
      count: 10,
      avg_ms: 13791,
      p95_ms: 31609,
      max_ms: 31609,
    },
    activities: {
      count: 4,
      avg_ms: 80409,
      p95_ms: 98137,
      max_ms: 98137,
    },
    budget: {
      count: 6,
      avg_ms: 0,
      p95_ms: 0,
      max_ms: 0,
    },
    itinerary: {
      count: 3,
      avg_ms: 10590,
      p95_ms: 15023,
      max_ms: 15023,
    },
  },
  cache: {
    hits: 0,
    misses: 0,
    hit_ratio: null,
  },
  model: 'openai/gpt-oss-20b',
};

const MOCK_HEALTH: HealthResponse = {
  status: 'ok',
  redis: false,
  plan_storage: 'Sqlite',
  model: 'openai/gpt-oss-20b',
};

// Helper for realistic mock latency
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch Backend Health
 */
export async function getHealth(): Promise<HealthResponse> {
  if (USE_MOCK) {
    await wait(200);
    return MOCK_HEALTH;
  }

  try {
    const res = await fetch(`${BASE_URL}/health`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    return await res.json();
  } catch (err) {
    // Return offline indicator or fallback
    return {
      status: 'offline',
      redis: false,
      plan_storage: 'Local Fallback',
      model: 'openai/gpt-oss-20b',
    };
  }
}

/**
 * Generate Trip Plan
 */
export async function postPlan(params: PlanRequestParams): Promise<PlanResponse> {
  if (USE_MOCK) {
    // 2.2s delay to show realistic loading state
    await wait(2200);

    const q = params.query.toLowerCase();

    // Check if clarification mock trigger is explicitly prompted
    if (q.includes('somewhere') && !q.includes('beach') && !q.includes('mountain') && !q.includes('.')) {
      return {
        ...MOCK_PUNE_GOA_PLAN,
        mode: params.mode,
        needs_clarification: true,
        question: 'Which type of holiday do you prefer? Beaches, historic forts, hill station retreats, or cultural heritage?',
        thread_id: 'clarify-thread-' + Math.random().toString(36).substring(2, 9),
      };
    }

    // Dynamic mock adjustments for Jaipur / Manali / Goa
    if (q.includes('jaipur')) {
      return {
        ...MOCK_PUNE_GOA_PLAN,
        mode: params.mode,
        trip: {
          origin: 'Delhi',
          destination: 'Jaipur',
          start_date: '2026-10-10',
          days: 3,
          travelers: 2,
          budget_inr: 25000,
          travel_style: 'mid',
          interests: ['palaces', 'heritage', 'bazaars'],
        },
        transport: {
          origin: 'Delhi',
          destination: 'Jaipur',
          distance_km: 280,
          travelers: 2,
          price_basis: 'One way, total for all travelers, estimated',
          options: [
            { mode: 'train', name: 'Vande Bharat Express', duration_hours: 3.5, price_min: 1400, price_max: 2100, note: 'Fastest train, super clean' },
            { mode: 'bus', name: 'RSRTC Volvo AC Bus', duration_hours: 5.5, price_min: 1200, price_max: 1800, note: 'Comfortable frequent departures' },
            { mode: 'cab', name: 'Cab', duration_hours: 4.5, price_min: 3500, price_max: 4800, note: 'Direct highway route' },
            { mode: 'flight', name: 'Flight', duration_hours: 1.0, price_min: 5000, price_max: 8500, note: 'Short flight, add airport time' },
          ],
        },
        recommended_transport: {
          option_name: 'Vande Bharat Express',
          reason: 'Scenic and rapid 3.5-hour journey directly from Delhi to Jaipur with executive comfort.',
        },
        hotels: {
          city: 'Jaipur',
          nights: 2,
          style: 'mid',
          source: 'OpenStreetMap',
          hotels: [
            { name: 'Shahpura Haveli', category: 'mid', price_per_room_night: 4200, rooms: 1, total_price: 8400 },
            { name: 'Alsisar Haveli Heritage', category: 'mid', price_per_room_night: 5800, rooms: 1, total_price: 11600 },
          ],
        },
        chosen_hotel: { name: 'Shahpura Haveli', category: 'mid', price_per_room_night: 4200, rooms: 1, total_price: 8400 },
        weather: {
          city: 'Jaipur',
          source: 'Open-Meteo.com',
          forecast: [
            { date: '2026-10-10', condition: 'Sunny', max_temp_c: 33.2, min_temp_c: 21.0, rain_chance_pct: 0 },
            { date: '2026-10-11', condition: 'Sunny', max_temp_c: 34.0, min_temp_c: 21.5, rain_chance_pct: 0 },
            { date: '2026-10-12', condition: 'Partly Cloudy', max_temp_c: 33.5, min_temp_c: 22.0, rain_chance_pct: 5 },
          ],
        },
        activities: {
          city: 'Jaipur',
          source: 'Heritage sights',
          places: [
            { name: 'Amber Palace & Sheesh Mahal', type: 'popular' },
            { name: 'Hawa Mahal (Palace of Winds)', type: 'popular' },
            { name: 'City Palace & Jantar Mantar', type: 'popular' },
            { name: 'Nahargarh Fort Sunset Point', type: 'popular' },
            { name: 'Johari & Bapu Bazaars', type: 'popular' },
          ],
        },
        budget: {
          transport: 2800,
          transport_option: 'Vande Bharat Express',
          hotel: 8400,
          food: 6000,
          activities: 4000,
          total: 21200,
          limit: 25000,
          over_budget: false,
          difference: 3800,
          retrying: false,
          tips: [],
        },
        itinerary: [
          { day: 1, title: 'Arrival & Old City Exploration', plan: 'Morning: Arrive via Vande Bharat, check into Haveli. Afternoon: Visit Hawa Mahal and City Palace. Evening: Stroll through Johari Bazaar and savor Pyaz Kachori.' },
          { day: 2, title: 'Grand Forts & Sunset', plan: 'Morning: Ascend Amber Fort and visit Sheesh Mahal. Afternoon: Jaigarh Fort and the world’s largest wheeled cannon. Evening: Sunset at Nahargarh Fort overlooking pink city.' },
          { day: 3, title: 'Museums & Departure', plan: 'Morning: Albert Hall Museum and Central Park. Afternoon: Local handicraft shopping. Evening: Return train to Delhi.' },
        ],
      };
    }

    if (q.includes('manali')) {
      return {
        ...MOCK_PUNE_GOA_PLAN,
        mode: params.mode,
        trip: {
          origin: 'Mumbai',
          destination: 'Manali',
          start_date: '2026-10-15',
          days: 6,
          travelers: 2,
          budget_inr: 95000,
          travel_style: 'luxury',
          interests: ['himalayas', 'snow', 'adventure', 'cafes'],
        },
        transport: {
          origin: 'Mumbai',
          destination: 'Manali',
          distance_km: 1950,
          travelers: 2,
          price_basis: 'One way, total for all travelers, estimated',
          options: [
            { mode: 'flight', name: 'Flight (Mumbai -> Kullu/Bhuntar)', duration_hours: 5.5, price_min: 14500, price_max: 22000, note: 'Direct seasonal connection' },
            { mode: 'train', name: 'Flight to Delhi + Volvo AC Sleeper', duration_hours: 15.0, price_min: 7500, price_max: 11000, note: 'Comfortable scenic mountain route' },
            { mode: 'cab', name: 'Private Luxury SUV Transfer from Chandigarh', duration_hours: 8.5, price_min: 9000, price_max: 13500, note: 'Doorstep mountain pickup' },
          ],
        },
        recommended_transport: {
          option_name: 'Flight (Mumbai -> Kullu/Bhuntar)',
          reason: 'Maximizes luxury mountain time and minimizes 18 hours of winding hill road travel.',
        },
        hotels: {
          city: 'Manali',
          nights: 5,
          style: 'luxury',
          source: 'OpenStreetMap',
          hotels: [
            { name: 'The Himalayan Luxury Castle & Resort', category: 'luxury', price_per_room_night: 9500, rooms: 1, total_price: 47500 },
            { name: 'Span Resort & Spa', category: 'luxury', price_per_room_night: 11000, rooms: 1, total_price: 55000 },
          ],
        },
        chosen_hotel: { name: 'The Himalayan Luxury Castle & Resort', category: 'luxury', price_per_room_night: 9500, rooms: 1, total_price: 47500 },
        weather: {
          city: 'Manali',
          source: 'Open-Meteo.com',
          forecast: [
            { date: '2026-10-15', condition: 'Sunny', max_temp_c: 18.2, min_temp_c: 7.0, rain_chance_pct: 5 },
            { date: '2026-10-16', condition: 'Partly Cloudy', max_temp_c: 17.5, min_temp_c: 6.2, rain_chance_pct: 12 },
            { date: '2026-10-17', condition: 'Sunny', max_temp_c: 19.0, min_temp_c: 6.5, rain_chance_pct: 0 },
            { date: '2026-10-18', condition: 'Light drizzle', max_temp_c: 15.0, min_temp_c: 4.8, rain_chance_pct: 45 },
            { date: '2026-10-19', condition: 'Sunny', max_temp_c: 17.8, min_temp_c: 5.5, rain_chance_pct: 8 },
            { date: '2026-10-20', condition: 'Sunny', max_temp_c: 18.5, min_temp_c: 6.0, rain_chance_pct: 2 },
          ],
        },
        activities: {
          city: 'Manali',
          source: 'Mountain attractions',
          places: [
            { name: 'Solang Valley Adventure Arena', type: 'popular' },
            { name: 'Atal Tunnel & Sissu Valley', type: 'popular' },
            { name: 'Hadimba Devi Ancient Temple', type: 'popular' },
            { name: 'Old Manali Riverside Cafes', type: 'popular' },
            { name: 'Jogini Waterfall Trek', type: 'popular' },
          ],
        },
        budget: {
          transport: 22000,
          transport_option: 'Flight (Mumbai -> Kullu/Bhuntar)',
          hotel: 47500,
          food: 14000,
          activities: 9000,
          total: 92500,
          limit: 95000,
          over_budget: false,
          difference: 2500,
          retrying: false,
          tips: [],
        },
        itinerary: [
          { day: 1, title: 'Arrival & Castle Check-in', plan: 'Morning: Land at Bhuntar airport and private transfer through Beas river valley. Afternoon: Check in to The Himalayan Castle. Evening: Bonfire and hot Himachali Siddu dinner.' },
          { day: 2, title: 'Hadimba & Old Manali Culture', plan: 'Morning: Cedar forest walk and Hadimba Devi temple. Afternoon: Explore Old Manali artisan cafes and apple orchards. Evening: Riverside tea.' },
          { day: 3, title: 'Atal Tunnel & Sissu Lahaul', plan: 'Morning: Drive across the engineering marvel Atal Tunnel into Lahaul valley. Afternoon: Waterfall views at Sissu and snow views. Evening: Return to Manali for luxury spa.' },
          { day: 4, title: 'Solang Valley Alpine Thrills', plan: 'Morning: Solang Valley ropeway and paragliding. Afternoon: Anjani Mahadev sacred spring trek. Evening: Mall Road stroll.' },
          { day: 5, title: 'Jogini Falls & Naggar Castle', plan: 'Morning: Gentle hike to Jogini Waterfalls. Afternoon: Visit historic Naggar Castle and Nicholas Roerich Art Gallery. Evening: Gourmet trout dinner.' },
          { day: 6, title: 'Mountain Farewell', plan: 'Morning: Breakfast with snow peak vistas. Afternoon: Departure transfer to airport.' },
        ],
      };
    }

    // Default Pune -> Goa mock response
    return {
      ...MOCK_PUNE_GOA_PLAN,
      mode: params.mode,
    };
  }

  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    let errMessage = `Failed to create plan (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.detail) {
        errMessage = typeof errJson.detail === 'string' ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch {
      const errText = await res.text().catch(() => '');
      if (errText) errMessage = errText;
    }
    throw new Error(errMessage);
  }

  return await res.json();
}

/**
 * Replan with selected transport
 */
export async function postReplan(params: ReplanRequestParams): Promise<PlanResponse> {
  if (USE_MOCK) {
    await wait(900);

    const isFlight = params.selected_transport.toLowerCase().includes('flight');
    const isCab = params.selected_transport.toLowerCase().includes('cab');
    const isSleeper = params.selected_transport.toLowerCase().includes('sleeper');

    let transportCost = 2650;
    if (isFlight) transportCost = 17800;
    else if (isCab) transportCost = 7100;
    else if (isSleeper) transportCost = 1200;

    const total = transportCost + 21200 + 12000 + 10000;
    const limit = 60000;
    const over = total > limit;
    const difference = limit - total;

    return {
      ...MOCK_PUNE_GOA_PLAN,
      selected_transport: params.selected_transport,
      budget: {
        transport: transportCost,
        transport_option: params.selected_transport,
        hotel: 21200,
        food: 12000,
        activities: 10000,
        total: total,
        limit: limit,
        over_budget: over,
        difference: difference,
        retrying: false,
        tips: over
          ? [
              'Switch to Train (Sleeper) to save about ₹16,600.',
              'Choose budget travel style to lower hotel, food and activity costs.',
              'Reduce the trip by one day to save on hotel and food.',
            ]
          : [],
      },
      itinerary: [
        {
          day: 1,
          title: `Arrival via ${params.selected_transport} & Basilica`,
          plan: `Morning: Arrive in Goa via ${params.selected_transport} and check into Menino Regency. Afternoon: Visit Basilica of Bom Jesus, an indoor heritage site. Evening: Relax at the hotel and stroll through a nearby local market.`,
        },
        {
          day: 2,
          title: 'Fort Aguada Exploration',
          plan: 'Morning: Explore Fort Aguada, enjoying sea views (weather permitting). Afternoon: Spend time at a local art gallery or café. Evening: Dinner at the hotel.',
        },
        {
          day: 3,
          title: 'Chapora & Baga',
          plan: 'Morning: Visit Chapora Fort (weather permitting). Afternoon: Head to Baga Beach for a quick stroll (weather permitting). Evening: Sunset at a beachside café.',
        },
        {
          day: 4,
          title: 'Calangute Beach Day',
          plan: 'Morning: Spend time at Calangute Beach (weather permitting). Afternoon: Engage in beachside activities or water sports if possible. Evening: Enjoy a sunset view and local seafood dinner.',
        },
        {
          day: 5,
          title: 'Anjuna & Departure',
          plan: `Morning: Visit Anjuna Beach (weather permitting). Afternoon: Explore the flea market. Evening: Depart back home via ${params.selected_transport}.`,
        },
      ],
    };
  }

  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/replan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    let errMessage = `Failed to replan trip (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.detail) {
        errMessage = typeof errJson.detail === 'string' ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch {
      const errText = await res.text().catch(() => '');
      if (errText) errMessage = errText;
    }
    throw new Error(errMessage);
  }

  return await res.json();
}

/**
 * Fetch Stats & Telemetry
 */
export async function getStats(): Promise<StatsResponse> {
  if (USE_MOCK) {
    await wait(300);
    return MOCK_STATS;
  }

  const res = await fetch(`${BASE_URL}/stats`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return await res.json();
}

export async function probeRedisLive(): Promise<RedisProbeResult> {
  const res = await fetch(`${BASE_URL}/stats/redis/probe`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return await res.json();
}

export async function getAuthMe(): Promise<{
  user: { id: string; email?: string; role?: string; user_metadata?: Record<string, unknown> };
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/auth/me`, {
    headers: {
      Accept: 'application/json',
      ...authHeaders,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return await res.json();
}

export interface PackingItem {
  id: string;
  name: string;
  quantity: number;
  packed: boolean;
}

export interface PackingCategory {
  id: string;
  name: string;
  icon: string;
  items: PackingItem[];
}

export interface SavedPackingRecord {
  trip_key: string;
  trip_label: string;
  lists: PackingCategory[];
  updated_at: string;
}

export async function fetchPackingLists(tripKey: string): Promise<SavedPackingRecord | null> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) return null;
  const res = await fetch(`${BASE_URL}/packing?trip_key=${encodeURIComponent(tripKey)}`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.saved ?? null;
}

export async function savePackingLists(
  tripKey: string,
  tripLabel: string,
  lists: PackingCategory[]
): Promise<SavedPackingRecord | null> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) return null;
  const res = await fetch(`${BASE_URL}/packing`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ trip_key: tripKey, trip_label: tripLabel, lists }),
  });
  if (!res.ok) {
    throw new Error(`Failed to save packing list (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.saved ?? null;
}

// ---------- Per-User Memory, Saved Trips & Last Trip Search ----------

export async function getUserMemory(): Promise<UserMemory | null> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) return null;
  const res = await fetch(`${BASE_URL}/user/memory`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.memory ?? null;
}

export async function updateUserMemory(payload: Partial<UserMemory>): Promise<UserMemory> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/memory`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to update travel memory (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.memory;
}

export async function clearUserMemory(): Promise<UserMemory> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/memory`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to reset travel memory (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.memory;
}

export async function listSavedTrips(): Promise<SavedTripSummary[]> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) return [];
  const res = await fetch(`${BASE_URL}/user/trips/saved`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.trips ?? [];
}

export async function saveUserTrip(params: {
  thread_id: string;
  query: string;
  mode: string;
  title?: string;
  plan: PlanResponse;
}): Promise<SavedTripSummary> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/saved`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Failed to save trip (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.trip;
}

export async function getSavedTrip(tripId: string): Promise<SavedTripDetail> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/saved/${encodeURIComponent(tripId)}`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to load saved trip (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.trip;
}

export async function deleteSavedTrip(tripId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/saved/${encodeURIComponent(tripId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to delete saved trip (HTTP ${res.status})`);
  }
}

export async function listTripHistory(
  limit = 15
): Promise<{ last_trip: TripHistoryDetail | null; history: TripHistorySummary[] }> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) return { last_trip: null, history: [] };
  const res = await fetch(`${BASE_URL}/user/trips/history?limit=${limit}`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) return { last_trip: null, history: [] };
  const data = await res.json();
  return {
    last_trip: data.last_trip ?? null,
    history: data.history ?? [],
  };
}

export async function getTripHistoryItem(historyId: string): Promise<TripHistoryDetail> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/history/${encodeURIComponent(historyId)}`, {
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to load trip history entry (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.trip;
}

export async function deleteTripHistoryItem(historyId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/history/${encodeURIComponent(historyId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to delete search history item (HTTP ${res.status})`);
  }
}

export async function clearTripHistory(): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/user/trips/history`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders },
  });
  if (!res.ok) {
    throw new Error(`Failed to clear search history (HTTP ${res.status})`);
  }
}
