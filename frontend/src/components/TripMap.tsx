import React, { useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  ActivitiesData,
  ActivityPlace,
  Coords,
  HotelsData,
  TransportData,
  TripInfo,
} from '../types';
import { formatDuration, formatINR } from '../utils/formatters';
import { Navigation, Landmark, Hotel, Maximize2, MapPin } from 'lucide-react';

export type MapLayerMode = 'transport' | 'attractions' | 'hotels';

interface TripMapProps {
  trip: TripInfo;
  transport: TransportData | null;
  selectedTransportName: string | null;
  activities: ActivitiesData | null;
  hotels: HotelsData | null;
  layerMode: MapLayerMode;
  onLayerModeChange: (mode: MapLayerMode) => void;
  focusedPlaceName?: string | null;
  onSelectPlace?: (name: string) => void;
  focusedHotelName?: string | null;
  onSelectHotel?: (name: string) => void;
}

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

const geocodeCache = new Map<string, Coords | null>();

async function geocodeMapbox(query: string, proximity?: Coords | null): Promise<Coords | null> {
  if (!MAPBOX_TOKEN || !query.trim()) return null;
  const key = `${query.toLowerCase()}|${proximity ? `${proximity.lat.toFixed(2)},${proximity.lon.toFixed(2)}` : ''}`;
  if (geocodeCache.has(key)) return geocodeCache.get(key) ?? null;

  try {
    const params = new URLSearchParams({
      access_token: MAPBOX_TOKEN,
      country: 'in',
      limit: '1',
    });
    if (proximity) {
      params.set('proximity', `${proximity.lon},${proximity.lat}`);
    }
    const resp = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?${params.toString()}`
    );
    if (!resp.ok) {
      geocodeCache.set(key, null);
      return null;
    }
    const data = await resp.json();
    const feature = data?.features?.[0];
    if (!feature?.center) {
      geocodeCache.set(key, null);
      return null;
    }
    const result: Coords = { lon: Number(feature.center[0]), lat: Number(feature.center[1]) };
    geocodeCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

function buildArcCoordinates(points: [number, number][]): [number, number][] {
  if (points.length < 2) return points;
  const result: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [lon1, lat1] = points[i];
    const [lon2, lat2] = points[i + 1];
    const steps = 28;
    const dx = lon2 - lon1;
    const dy = lat2 - lat1;
    const dist = Math.hypot(dx, dy);
    const curveOffset = Math.min(dist * 0.14, 1.2);
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const arc = Math.sin(Math.PI * t) * curveOffset;
      const nx = dist > 0 ? -dy / dist : 0;
      const ny = dist > 0 ? dx / dist : 0;
      result.push([lon1 + dx * t + nx * arc, lat1 + dy * t + ny * arc]);
    }
  }
  return result;
}

function createPinElement(
  label: string,
  variant: 'origin' | 'destination' | 'hub' | 'attraction' | 'hotel',
  sublabel?: string,
  active = false
): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-center cursor-pointer select-none';

  const pill = document.createElement('div');
  const bgClass =
    variant === 'origin'
      ? 'bg-white text-[#0F2747] border-[#EA580C]'
      : variant === 'destination'
      ? 'bg-[#0F2747] text-white border-[#EC4899]'
      : variant === 'hub'
      ? 'bg-white text-[#0F2747] border-[#D97706]'
      : variant === 'hotel'
      ? 'bg-white text-[#0F2747] border-[#0284C7]'
      : active
      ? 'bg-[#0284C7] text-white border-white scale-105'
      : 'bg-white/95 text-[#0F2747] border-[#0284C7]';

  pill.className = `px-2.5 py-1 rounded-lg border-2 shadow-lg text-xs font-bold leading-tight whitespace-nowrap max-w-[180px] truncate transition-transform ${bgClass}`;
  pill.textContent = label;

  if (sublabel) {
    const sub = document.createElement('div');
    sub.className = `text-[10px] font-semibold ${
      variant === 'destination' || active ? 'text-[#BAE6FD]' : 'text-[#64748B]'
    }`;
    sub.textContent = sublabel;
    pill.appendChild(sub);
  }

  const dot = document.createElement('div');
  const dotColor =
    variant === 'origin'
      ? 'bg-[#EA580C]'
      : variant === 'destination'
      ? 'bg-[#EC4899]'
      : variant === 'hub'
      ? 'bg-[#D97706]'
      : 'bg-[#0284C7]';
  dot.className = `w-3.5 h-3.5 rounded-full border-2 border-white shadow-md mt-1 ${dotColor}`;

  wrapper.appendChild(pill);
  wrapper.appendChild(dot);
  return wrapper;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const TripMap: React.FC<TripMapProps> = ({
  trip,
  transport,
  selectedTransportName,
  activities,
  hotels,
  layerMode,
  onLayerModeChange,
  focusedPlaceName,
  onSelectPlace,
  focusedHotelName,
  onSelectHotel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const placeMarkersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const hotelMarkersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const [mapReady, setMapReady] = useState(false);

  const [resolvedOrigin, setResolvedOrigin] = useState<Coords | null>(
    transport?.origin_coords ?? null
  );
  const [resolvedDest, setResolvedDest] = useState<Coords | null>(
    transport?.destination_coords ??
      activities?.city_coords ??
      hotels?.city_coords ??
      null
  );
  const [resolvedPlaces, setResolvedPlaces] = useState<ActivityPlace[]>(
    activities?.places ?? []
  );
  const [hubStops, setHubStops] = useState<Array<{ name: string; coords: Coords }>>([]);

  // Sync props into state and geocode any missing coordinates via Mapbox
  useEffect(() => {
    let cancelled = false;

    async function syncGeo() {
      let oCoords = transport?.origin_coords ?? null;
      if (!oCoords && trip.origin) {
        oCoords = await geocodeMapbox(trip.origin);
      }

      let dCoords =
        transport?.destination_coords ??
        activities?.city_coords ??
        hotels?.city_coords ??
        null;
      if (!dCoords && trip.destination) {
        dCoords = await geocodeMapbox(trip.destination);
      }

      if (cancelled) return;
      setResolvedOrigin(oCoords);
      setResolvedDest(dCoords);

      // Resolve intermediate hub stops for multi-leg transport
      const activeOpt =
        transport?.options?.find((o) => o.name === selectedTransportName) ??
        transport?.options?.[0];
      if (activeOpt?.legs && activeOpt.legs.length > 1) {
        const stopNames: string[] = [];
        for (let i = 0; i < activeOpt.legs.length - 1; i++) {
          const hub = activeOpt.legs[i].to;
          if (hub && !stopNames.includes(hub)) stopNames.push(hub);
        }
        const resolvedHubs = await Promise.all(
          stopNames.map(async (name) => {
            const c = await geocodeMapbox(name, dCoords ?? oCoords);
            return c ? { name, coords: c } : null;
          })
        );
        if (!cancelled) {
          setHubStops(resolvedHubs.filter(Boolean) as Array<{ name: string; coords: Coords }>);
        }
      } else {
        setHubStops([]);
      }

      // Resolve attraction coordinates if any are missing
      const rawPlaces = activities?.places ?? [];
      const updated = await Promise.all(
        rawPlaces.map(async (p) => {
          if (p.lat != null && p.lon != null) return p;
          const query = trip.destination ? `${p.name}, ${trip.destination}` : p.name;
          const c = await geocodeMapbox(query, dCoords);
          return c ? { ...p, lat: c.lat, lon: c.lon } : p;
        })
      );
      if (!cancelled) {
        setResolvedPlaces(updated);
      }
    }

    syncGeo();
    return () => {
      cancelled = true;
    };
  }, [trip.origin, trip.destination, transport, selectedTransportName, activities, hotels]);

  const activeTransportOpt = useMemo(() => {
    if (!transport?.options?.length) return null;
    return (
      transport.options.find((o) => o.name === selectedTransportName) ??
      transport.options[0]
    );
  }, [transport, selectedTransportName]);

  // Initialize Mapbox map once
  useEffect(() => {
    if (!containerRef.current || !MAPBOX_TOKEN) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const initialCenter: [number, number] = resolvedDest
      ? [resolvedDest.lon, resolvedDest.lat]
      : [77.209, 28.6139];

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: initialCenter,
      zoom: 5.5,
      attributionControl: true,
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('load', () => {
      map.addSource('trip-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'trip-route-outline',
        type: 'line',
        source: 'trip-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': 7,
          'line-opacity': 0.9,
        },
      });

      map.addLayer({
        id: 'trip-route-line',
        type: 'line',
        source: 'trip-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#D97706',
          'line-width': 4,
          'line-opacity': 0.95,
        },
      });

      setMapReady(true);
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      placeMarkersRef.current.clear();
      hotelMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  const fitCurrentBounds = () => {
    const map = mapRef.current;
    if (!map) return;

    const bounds = new mapboxgl.LngLatBounds();
    let count = 0;

    if (layerMode === 'transport') {
      if (resolvedOrigin) {
        bounds.extend([resolvedOrigin.lon, resolvedOrigin.lat]);
        count++;
      }
      hubStops.forEach((h) => {
        bounds.extend([h.coords.lon, h.coords.lat]);
        count++;
      });
      if (resolvedDest) {
        bounds.extend([resolvedDest.lon, resolvedDest.lat]);
        count++;
      }
    } else if (layerMode === 'attractions') {
      resolvedPlaces.forEach((p) => {
        if (p.lat != null && p.lon != null) {
          bounds.extend([p.lon, p.lat]);
          count++;
        }
      });
      if (count === 0 && resolvedDest) {
        bounds.extend([resolvedDest.lon, resolvedDest.lat]);
        count++;
      }
    } else if (layerMode === 'hotels') {
      (hotels?.hotels ?? []).forEach((h) => {
        if (h.lat != null && h.lon != null) {
          bounds.extend([h.lon, h.lat]);
          count++;
        }
      });
      if (count === 0 && resolvedDest) {
        bounds.extend([resolvedDest.lon, resolvedDest.lat]);
        count++;
      }
    }

    if (count >= 2) {
      map.fitBounds(bounds, { padding: 72, maxZoom: 13.5, duration: 750 });
    } else if (count === 1) {
      const center = bounds.getCenter();
      map.flyTo({ center: [center.lng, center.lat], zoom: 12, duration: 750 });
    }
  };

  // Update markers & route line whenever data or layer mode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    placeMarkersRef.current.clear();
    hotelMarkersRef.current.clear();

    // Update route GeoJSON
    const routeSource = map.getSource('trip-route') as mapboxgl.GeoJSONSource | undefined;
    if (routeSource) {
      if (layerMode === 'transport' && resolvedOrigin && resolvedDest) {
        const pts: [number, number][] = [
          [resolvedOrigin.lon, resolvedOrigin.lat],
          ...hubStops.map((h) => [h.coords.lon, h.coords.lat] as [number, number]),
          [resolvedDest.lon, resolvedDest.lat],
        ];
        const arc = buildArcCoordinates(pts);
        routeSource.setData({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: arc },
        });
        const mode = activeTransportOpt?.mode ?? '';
        const color =
          mode === 'flight'
            ? '#0284C7'
            : mode === 'train'
            ? '#D97706'
            : mode === 'bus'
            ? '#7C3AED'
            : '#0F766E';
        map.setPaintProperty('trip-route-line', 'line-color', color);
      } else {
        routeSource.setData({ type: 'FeatureCollection', features: [] });
      }
    }

    if (layerMode === 'transport') {
      if (resolvedOrigin && trip.origin) {
        const el = createPinElement(
          trip.origin,
          'origin',
          activeTransportOpt ? formatDuration(activeTransportOpt.duration_hours) : undefined
        );
        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([resolvedOrigin.lon, resolvedOrigin.lat])
          .addTo(map);
        markersRef.current.push(marker);
      }

      hubStops.forEach((hub) => {
        const el = createPinElement(hub.name, 'hub', 'Transfer hub');
        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([hub.coords.lon, hub.coords.lat])
          .addTo(map);
        markersRef.current.push(marker);
      });

      if (resolvedDest && trip.destination) {
        const el = createPinElement(
          trip.destination,
          'destination',
          transport?.distance_km ? `${transport.distance_km} km away` : undefined
        );
        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([resolvedDest.lon, resolvedDest.lat])
          .addTo(map);
        markersRef.current.push(marker);
      }
    } else if (layerMode === 'attractions') {
      resolvedPlaces.forEach((place, idx) => {
        if (place.lat == null || place.lon == null) return;
        const isActive = focusedPlaceName === place.name;
        const el = createPinElement(
          `${idx + 1}. ${place.name}`,
          'attraction',
          place.type || 'Highlight',
          isActive
        );

        const imgHtml = place.image_url
          ? `<img src="${escapeHtml(place.image_url)}" alt="${escapeHtml(place.name)}" style="width:100%;height:112px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />`
          : '';
        const whyHtml = place.why_visit
          ? `<p style="font-size:12px;color:#334155;margin:4px 0;line-height:1.4;">${escapeHtml(place.why_visit)}</p>`
          : '';
        const tipHtml = place.pro_tip
          ? `<p style="font-size:11px;color:#075985;background:#F0F9FF;padding:6px 8px;border-radius:6px;margin-top:6px;"><strong>Tip:</strong> ${escapeHtml(place.pro_tip)}</p>`
          : '';

        const popup = new mapboxgl.Popup({ offset: 28, maxWidth: '270px' }).setHTML(
          `<div style="font-family:inherit;padding:2px;">
            ${imgHtml}
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#0284C7;letter-spacing:0.05em;">${escapeHtml(place.type || 'Highlight')}</div>
            <div style="font-size:15px;font-weight:700;color:#0F2747;margin-top:2px;">${escapeHtml(place.name)}</div>
            ${whyHtml}
            ${tipHtml}
          </div>`
        );

        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([place.lon, place.lat])
          .setPopup(popup)
          .addTo(map);

        el.addEventListener('click', () => {
          onSelectPlace?.(place.name);
        });

        markersRef.current.push(marker);
        placeMarkersRef.current.set(place.name, marker);
      });
    } else if (layerMode === 'hotels') {
      const list = hotels?.hotels ?? [];
      let plotted = 0;
      list.forEach((hotel) => {
        if (hotel.lat == null || hotel.lon == null) return;
        plotted++;
        const isActive = focusedHotelName === hotel.name;
        const el = createPinElement(
          hotel.name,
          'hotel',
          `${formatINR(hotel.price_per_room_night)}/night`,
          isActive
        );
        const imgHtml = hotel.image_url
          ? `<img src="${escapeHtml(hotel.image_url)}" alt="${escapeHtml(hotel.name)}" style="width:100%;height:104px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />`
          : '';
        const ratingHtml =
          hotel.rating != null
            ? `<span style="font-weight:700;color:#0F172A;">★ ${hotel.rating.toFixed(1)}</span> · `
            : '';
        const addrHtml = hotel.address
          ? `<div style="font-size:11px;color:#64748B;margin-top:3px;">${escapeHtml(hotel.address)}</div>`
          : '';

        const popup = new mapboxgl.Popup({ offset: 28, maxWidth: '260px' }).setHTML(
          `<div style="font-family:inherit;padding:2px;">
            ${imgHtml}
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#0284C7;">${escapeHtml(hotel.category)} Tier</div>
            <div style="font-size:14px;font-weight:700;color:#0F2747;margin:2px 0;">${escapeHtml(hotel.name)}</div>
            <div style="font-size:12px;color:#334155;">${ratingHtml}${formatINR(hotel.price_per_room_night)} / night</div>
            ${addrHtml}
          </div>`
        );
        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([hotel.lon, hotel.lat])
          .setPopup(popup)
          .addTo(map);
        el.addEventListener('click', () => {
          onSelectHotel?.(hotel.name);
        });
        markersRef.current.push(marker);
        hotelMarkersRef.current.set(hotel.name, marker);
      });

      if (plotted === 0 && resolvedDest && trip.destination) {
        const el = createPinElement(`${trip.destination} Stays`, 'hotel');
        const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([resolvedDest.lon, resolvedDest.lat])
          .addTo(map);
        markersRef.current.push(marker);
      }
    }

    fitCurrentBounds();
  }, [
    mapReady,
    layerMode,
    resolvedOrigin,
    resolvedDest,
    resolvedPlaces,
    hubStops,
    hotels,
    activeTransportOpt,
    trip.origin,
    trip.destination,
  ]);

  // Fly to focused attraction and open its popup when user clicks a card on the left
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusedPlaceName || layerMode !== 'attractions') return;
    const marker = placeMarkersRef.current.get(focusedPlaceName);
    if (!marker) return;
    const lngLat = marker.getLngLat();
    map.flyTo({ center: [lngLat.lng, lngLat.lat], zoom: 13.8, duration: 700 });
    if (!marker.getPopup()?.isOpen()) {
      marker.togglePopup();
    }
  }, [focusedPlaceName, layerMode, mapReady]);

  // Fly to focused hotel and open its popup when user clicks a hotel card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusedHotelName || layerMode !== 'hotels') return;
    const marker = hotelMarkersRef.current.get(focusedHotelName);
    if (!marker) return;
    const lngLat = marker.getLngLat();
    map.flyTo({ center: [lngLat.lng, lngLat.lat], zoom: 14, duration: 700 });
    if (!marker.getPopup()?.isOpen()) {
      marker.togglePopup();
    }
  }, [focusedHotelName, layerMode, mapReady]);

  if (!MAPBOX_TOKEN) {
    return (
      <div className="w-full h-full min-h-[380px] rounded-2xl bg-[#EAF6FF] border border-[#D5E3F0] flex flex-col items-center justify-center p-6 text-center text-[#0F2747]">
        <MapPin className="w-8 h-8 text-[#0284C7] mb-2" />
        <p className="font-bold text-base">Mapbox token not configured</p>
        <p className="text-xs text-[#64748B] mt-1">
          Set VITE_MAPBOX_TOKEN in frontend/.env to enable interactive destination maps.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[380px] rounded-2xl overflow-hidden border border-[#D5E3F0] shadow-card bg-[#E5EFF8]">
      {/* Mapbox Canvas */}
      <div ref={containerRef} className="w-full h-full min-h-[380px]" />

      {/* Top-Left Layer Toggle Pills (Rome2Rio style) */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
        {transport && (
          <button
            type="button"
            onClick={() => onLayerModeChange('transport')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shadow-md border transition-all cursor-pointer ${
              layerMode === 'transport'
                ? 'bg-[#0F2747] text-white border-[#0F2747]'
                : 'bg-white/95 text-[#0F2747] border-[#D5E3F0] hover:bg-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Transport</span>
          </button>
        )}

        {activities && activities.places.length > 0 && (
          <button
            type="button"
            onClick={() => onLayerModeChange('attractions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shadow-md border transition-all cursor-pointer ${
              layerMode === 'attractions'
                ? 'bg-[#0F2747] text-white border-[#0F2747]'
                : 'bg-white/95 text-[#0F2747] border-[#D5E3F0] hover:bg-white'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>Attractions ({resolvedPlaces.filter((p) => p.lat != null).length})</span>
          </button>
        )}

        {hotels && hotels.hotels.length > 0 && (
          <button
            type="button"
            onClick={() => onLayerModeChange('hotels')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shadow-md border transition-all cursor-pointer ${
              layerMode === 'hotels'
                ? 'bg-[#0F2747] text-white border-[#0F2747]'
                : 'bg-white/95 text-[#0F2747] border-[#D5E3F0] hover:bg-white'
            }`}
          >
            <Hotel className="w-3.5 h-3.5" />
            <span>Hotels</span>
          </button>
        )}
      </div>

      {/* Recenter / Fit Bounds Button */}
      <button
        type="button"
        onClick={fitCurrentBounds}
        title="Fit all pins on map"
        className="absolute bottom-24 right-2.5 z-10 w-8 h-8 rounded-lg bg-white border border-[#D5E3F0] shadow-md flex items-center justify-center text-[#0F2747] hover:bg-[#F8FBFF] cursor-pointer"
      >
        <Maximize2 className="w-4 h-4" />
      </button>
    </div>
  );
};
