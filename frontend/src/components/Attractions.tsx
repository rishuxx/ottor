/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ActivitiesData, ActivityPlace } from '../types';
import { MapPin, Landmark, Lightbulb, Sparkles, Send, ChevronDown, ChevronUp } from 'lucide-react';

interface AttractionsProps {
  activities: ActivitiesData;
  onRefineQuery?: (answer: string) => void;
  isRefining?: boolean;
  focusedPlaceName?: string | null;
  onFocusPlace?: (placeName: string) => void;
}

const AttractionCard: React.FC<{
  place: ActivityPlace;
  index: number;
  isFocused: boolean;
  onFocus?: () => void;
}> = ({ place, index, isFocused, onFocus }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(place.image_url) && !imgFailed;

  return (
    <article
      onClick={onFocus}
      className={`rounded-2xl bg-white border shadow-card hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col group cursor-pointer ${
        isFocused
          ? 'border-[#0284C7] ring-2 ring-[#0284C7]/25'
          : 'border-[#D5E3F0] hover:border-[#0284C7]/50'
      }`}
    >
      {/* Visual Header */}
      <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-[#0F2747] via-[#075985] to-[#0284C7] overflow-hidden">
        {showImage ? (
          <img
            src={place.image_url!}
            alt={place.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-1.5 px-4 text-center">
            <MapPin className="w-7 h-7 text-[#7DD3FC]" />
            <span className="text-xs font-medium text-white/75 line-clamp-1">{place.name}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F2747]/70 via-transparent to-transparent pointer-events-none" />
        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#0F2747]/80 backdrop-blur-md border border-white/20 text-[10px] font-semibold text-[#BAE6FD] uppercase tracking-wider">
          {index + 1}. {place.type || 'Highlight'}
        </span>
        <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 text-[#0F2747] text-[10px] font-bold flex items-center gap-1 shadow-sm opacity-90 group-hover:opacity-100">
          <MapPin className="w-3 h-3 text-[#0284C7]" />
          Pin
        </span>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <h4 className="font-bold text-base leading-snug text-[#0F2747] group-hover:text-[#0284C7] transition-colors">
            {place.name}
          </h4>
          {place.why_visit && (
            <p className="text-xs sm:text-sm text-[#334155] leading-relaxed line-clamp-3">
              {place.why_visit}
            </p>
          )}
        </div>

        {place.pro_tip && (
          <div className="mt-auto pt-2.5 border-t border-[#EAF2FA] flex items-start gap-2 text-xs text-[#075985] bg-[#F4F9FE] -mx-1 px-2.5 py-2 rounded-xl">
            <Lightbulb className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
            <p className="leading-snug line-clamp-3">
              <span className="font-bold uppercase tracking-wider text-[10px] mr-1 text-[#0284C7]">
                Pro Tip:
              </span>
              {place.pro_tip}
            </p>
          </div>
        )}
      </div>
    </article>
  );
};

export const Attractions: React.FC<AttractionsProps> = ({
  activities,
  onRefineQuery,
  isRefining = false,
  focusedPlaceName,
  onFocusPlace,
}) => {
  const [refineText, setRefineText] = useState('');
  const [showAll, setShowAll] = useState(false);

  if (!activities || !activities.places || activities.places.length === 0) return null;

  const visiblePlaces = showAll ? activities.places : activities.places.slice(0, 3);
  const hasMore = activities.places.length > 3;

  const handleRefineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineText.trim() || !onRefineQuery || isRefining) return;
    onRefineQuery(refineText.trim());
    setRefineText('');
  };

  return (
    <section className="rounded-2xl bg-white border border-[#D5E3F0] shadow-card p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F2747]">
              Things to do in {activities.city || 'Destination'}
            </h3>
            <p className="text-xs text-[#64748B]">
              Visual Destination Guide · Click any card to locate on map
            </p>
          </div>
        </div>
      </div>

      {activities.overview && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#EAF6FF] to-[#F8FBFF] border border-[#D5E3F0] flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
          <p className="text-sm text-[#0F2747] leading-relaxed">
            {activities.overview}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {visiblePlaces.map((place, idx) => (
          <AttractionCard
            key={`${place.name}-${idx}`}
            place={place}
            index={idx}
            isFocused={focusedPlaceName === place.name}
            onFocus={() => onFocusPlace?.(place.name)}
          />
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="w-full py-2.5 rounded-xl border border-[#CBD5E1] hover:border-[#0284C7] hover:bg-[#F8FBFF] text-sm font-bold text-[#0F2747] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>{showAll ? 'Show less' : `View more (${activities.places.length - 3} more highlights)`}</span>
          {showAll ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      )}

      {activities.follow_up_questions && activities.follow_up_questions.length > 0 && (
        <div className="p-4 rounded-xl bg-[#F8FBFF] border border-[#D5E3F0] space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2747]">
            <Sparkles className="w-4 h-4 text-[#0284C7]" />
            <span>Want to tailor this guide further?</span>
          </div>
          <ul className="space-y-1 text-xs sm:text-sm text-[#334155] list-disc list-inside">
            {activities.follow_up_questions.map((q, idx) => (
              <li key={idx}>{q}</li>
            ))}
          </ul>
          {onRefineQuery && (
            <form onSubmit={handleRefineSubmit} className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={refineText}
                onChange={(e) => setRefineText(e.target.value)}
                placeholder="Share preferences (e.g. sunrise views, local food, relaxed pace)..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#D5E3F0] focus:border-[#0284C7] focus:outline-none text-sm text-[#0F2747]"
                disabled={isRefining}
              />
              <button
                type="submit"
                disabled={!refineText.trim() || isRefining}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#075985] text-white font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isRefining ? 'Updating...' : 'Refine Trip'}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
};

