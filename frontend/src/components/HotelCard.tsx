/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { HotelItem, HotelsData } from '../types';
import { formatINR } from '../utils/formatters';
import {
  Hotel as HotelIcon,
  Star,
  BedDouble,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  MapPin,
} from 'lucide-react';

interface HotelCardProps {
  chosenHotel: HotelItem | null;
  hotelsData: HotelsData | null;
  focusedHotelName?: string | null;
  onFocusHotel?: (name: string) => void;
}

function renderStars(category: string, rating?: number) {
  if (rating != null) {
    return (
      <div className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A]">
        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
        <span>{rating.toFixed(1)}</span>
      </div>
    );
  }
  const c = category.toLowerCase();
  let count = 3;
  if (c.includes('luxury') || c.includes('5')) count = 5;
  else if (c.includes('4')) count = 4;
  else if (c.includes('budget') || c.includes('2')) count = 2;

  return (
    <div className="flex items-center gap-0.5 text-amber-400">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
      ))}
      <span className="ml-1 text-xs text-[#64748B] capitalize">({category})</span>
    </div>
  );
}

const HotelVisualCard: React.FC<{
  hotel: HotelItem;
  nights: number;
  isSelected: boolean;
  isFocused: boolean;
  onFocus?: () => void;
}> = ({ hotel, nights, isSelected, isFocused, onFocus }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(hotel.image_url) && !imgFailed;

  return (
    <article
      onClick={onFocus}
      className={`rounded-2xl bg-white border shadow-card hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col cursor-pointer group ${
        isFocused
          ? 'border-[#0284C7] ring-2 ring-[#0284C7]/25'
          : isSelected
          ? 'border-[#0284C7]'
          : 'border-[#E2E8F0] hover:border-[#0284C7]/50'
      }`}
    >
      <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-[#0F2747] via-[#075985] to-[#0284C7] overflow-hidden">
        {showImage ? (
          <img
            src={hotel.image_url!}
            alt={hotel.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1.5 px-4 text-center">
            <HotelIcon className="w-7 h-7 text-[#7DD3FC]" />
            <span className="text-xs text-white/80 line-clamp-1">{hotel.name}</span>
          </div>
        )}

        {hotel.rating != null && (
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-[11px] font-bold text-[#0F172A] flex items-center gap-1 shadow-sm">
            <Star className="w-3 h-3 fill-[#0F172A] text-[#0F172A]" />
            <span>{hotel.rating.toFixed(1)}</span>
            {hotel.reviews_count != null && (
              <span className="text-[#64748B] font-normal">({hotel.reviews_count.toLocaleString()})</span>
            )}
          </div>
        )}

        {isSelected && (
          <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white text-[10px] font-bold uppercase tracking-wider">
            Handpicked
          </span>
        )}

        {hotel.lat != null && hotel.lon != null && (
          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 text-[#0F172A] text-[10px] font-bold flex items-center gap-1 shadow-sm">
            <MapPin className="w-3 h-3 text-[#0284C7]" />
            Map
          </span>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
        <div>
          <h4 className="font-bold text-base text-[#0F172A] group-hover:text-[#0284C7] transition-colors line-clamp-1">
            {hotel.name}
          </h4>
          {hotel.address && (
            <p className="text-xs text-[#64748B] line-clamp-2 mt-1">{hotel.address}</p>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
          <span className="text-[#64748B] capitalize">{hotel.category} · {nights}N</span>
          <div className="text-right">
            <span className="font-bold text-sm text-[#0F172A] tabular-nums">
              {formatINR(hotel.price_per_room_night)}
            </span>
            <span className="text-[#64748B]"> / night</span>
          </div>
        </div>
      </div>
    </article>
  );
};

export const HotelCard: React.FC<HotelCardProps> = ({
  chosenHotel,
  hotelsData,
  focusedHotelName,
  onFocusHotel,
}) => {
  const [showAllHotels, setShowAllHotels] = useState(false);

  const activeHotel = chosenHotel ?? hotelsData?.hotels?.[0] ?? null;
  const allHotels = hotelsData?.hotels ?? [];

  if (!activeHotel && !hotelsData) return null;

  const visibleHotels = showAllHotels ? allHotels : allHotels.slice(0, 3);
  const hasMore = allHotels.length > 3;

  return (
    <section className="rounded-2xl bg-white border border-[#E2E8F0] shadow-card p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#EFF6FF] text-[#0284C7]">
            <HotelIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F172A]">
              Hotels in {hotelsData?.city || 'Destination'}
            </h3>
            <p className="text-xs text-[#64748B]">
              {hotelsData?.nights ?? 1} Nights · {hotelsData?.source || 'Google Places'} · Click any hotel to locate on map
            </p>
          </div>
        </div>
      </div>

      {/* Featured Handpicked Summary */}
      {activeHotel && (
        <div
          onClick={() => onFocusHotel?.(activeHotel.name)}
          className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 hover:border-[#0284C7]/50 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer card-print"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0284C7] text-[11px] font-semibold flex items-center gap-1 border border-[#BFDBFE]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Handpicked Stay
              </span>
              {renderStars(activeHotel.category, activeHotel.rating)}
              {activeHotel.reviews_count != null && (
                <span className="text-xs text-[#64748B]">
                  ({activeHotel.reviews_count.toLocaleString()} reviews)
                </span>
              )}
            </div>

            <h4 className="font-bold text-lg sm:text-xl text-[#0F172A]">{activeHotel.name}</h4>
            {activeHotel.address && (
              <p className="text-xs text-[#64748B] flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                <span className="line-clamp-1">{activeHotel.address}</span>
              </p>
            )}

            <div className="flex items-center gap-3 text-xs text-[#64748B] pt-0.5">
              <span className="flex items-center gap-1">
                <BedDouble className="w-4 h-4 text-[#0284C7]" />
                {activeHotel.rooms} Room{activeHotel.rooms > 1 ? 's' : ''}
              </span>
              <span>·</span>
              <span>
                {formatINR(activeHotel.price_per_room_night)} / night
              </span>
            </div>
          </div>

          <div className="flex flex-row md:flex-col items-center md:items-end justify-between pt-3 md:pt-0 border-t md:border-t-0 border-[#E2E8F0] shrink-0">
            <span className="text-[11px] text-[#64748B] uppercase tracking-wider">
              Total ({hotelsData?.nights ?? 1} nights)
            </span>
            <span className="font-display text-2xl text-[#0F172A] tabular-nums">
              {formatINR(activeHotel.total_price)}
            </span>
          </div>
        </div>
      )}

      {/* Hotel Cards Grid (Screenshot 2 style) */}
      {visibleHotels.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleHotels.map((h, i) => (
            <HotelVisualCard
              key={`${h.name}-${i}`}
              hotel={h}
              nights={hotelsData?.nights ?? 1}
              isSelected={h.name === activeHotel?.name}
              isFocused={focusedHotelName === h.name}
              onFocus={() => onFocusHotel?.(h.name)}
            />
          ))}
        </div>
      )}

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAllHotels((v) => !v)}
          className="w-full py-2.5 rounded-xl border border-[#CBD5E1] hover:border-[#0284C7] hover:bg-[#F8FAFC] text-sm font-bold text-[#0F172A] flex items-center justify-center gap-1.5 transition-colors cursor-pointer no-print"
        >
          <span>{showAllHotels ? 'Show fewer hotels' : `View more (${allHotels.length - 3} more hotels)`}</span>
          {showAllHotels ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      )}
    </section>
  );
};
