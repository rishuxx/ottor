/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  BookingLink,
  RecommendedTransport,
  TransportData,
  TransportLeg,
  TransportSchedule,
  TransportService,
} from '../types';
import { formatDuration, formatINR } from '../utils/formatters';
import {
  Train,
  Plane,
  Car,
  Bus,
  Compass,
  CheckCircle,
  Loader2,
  Clock,
  ExternalLink,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface TransportGridProps {
  transport: TransportData;
  recommendedTransport: RecommendedTransport | null;
  selectedTransportName: string | null;
  onSelectTransport: (transportName: string) => void;
  replanPendingName: string | null;
}

function getModeIcon(mode: string, name: string) {
  const m = mode.toLowerCase();
  const n = name.toLowerCase();
  if (m === 'train' || n.includes('train') || n.includes('express')) {
    return <Train className="w-5 h-5" />;
  }
  if (m === 'flight' || n.includes('flight') || n.includes('air')) {
    return <Plane className="w-5 h-5" />;
  }
  if (m === 'bus' || n.includes('bus') || n.includes('volvo')) {
    return <Bus className="w-5 h-5" />;
  }
  if (m === 'cab' || m === 'self_drive' || n.includes('cab') || n.includes('drive')) {
    return <Car className="w-5 h-5" />;
  }
  return <Compass className="w-5 h-5" />;
}

const BookingLinkPills: React.FC<{ links?: BookingLink[]; compact?: boolean }> = ({
  links,
  compact = false,
}) => {
  if (!links || links.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {links.map((link) => (
        <a
          key={`${link.partner}-${link.url}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 rounded-full font-semibold transition-colors border ${
            compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
          } ${
            link.partner === 'irctc' || link.partner === 'redbus'
              ? 'bg-[#0F2747] text-white border-[#0F2747] hover:bg-[#0284C7] hover:border-[#0284C7]'
              : 'bg-white text-[#0284C7] border-[#0284C7]/35 hover:bg-[#EAF6FF]'
          }`}
        >
          <span>{link.label}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      ))}
    </div>
  );
};

const TrainServiceRow: React.FC<{ svc: TransportService }> = ({ svc }) => {
  const classSummary =
    svc.all_classes && svc.all_classes.length > 0
      ? svc.all_classes
          .slice(0, 3)
          .map((c) => `${c.class} ${formatINR(c.price_inr)}`)
          .join(' · ')
      : `${svc.class_code || 'Fare'} ${formatINR(svc.price_inr)}`;

  return (
    <div className="rounded-xl bg-[#F4F9FE] border border-[#D5E3F0] p-2.5 space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-1.5 py-0.5 rounded bg-[#0F2747] text-white font-mono text-[11px] font-bold">
              #{svc.number}
            </span>
            <span className="font-semibold text-xs text-[#0F2747] truncate">
              {svc.name}
            </span>
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {svc.from_stn_code && svc.to_stn_code && (
              <span className="font-medium text-[#0F2747]">
                {svc.from_stn_code} → {svc.to_stn_code}
              </span>
            )}
            {svc.departure && svc.arrival && (
              <span className="tabular-nums">
                {svc.departure} – {svc.arrival}
              </span>
            )}
            {svc.duration && <span className="tabular-nums">({svc.duration})</span>}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="font-bold text-xs text-[#0F2747] tabular-nums">
            {formatINR(svc.price_inr)}
          </div>
          {svc.estimated && (
            <span className="text-[10px] text-[#64748B] block">est.</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#D5E3F0]/70">
        <span className="text-[11px] text-[#475569] tabular-nums">{classSummary}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {svc.ixigo_url && (
            <a
              href={svc.ixigo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-semibold transition-colors"
            >
              <span>ixigo</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
          <a
            href={svc.irctc_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F2747] hover:bg-[#0284C7] text-white text-[11px] font-semibold transition-colors"
          >
            <span>IRCTC</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
          <a
            href={svc.makemytrip_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white hover:bg-[#EAF6FF] text-[#0284C7] border border-[#0284C7]/35 text-[11px] font-semibold transition-colors"
          >
            <span>MakeMyTrip</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
          {svc.confirmtkt_url && (
            <a
              href={svc.confirmtkt_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white hover:bg-[#EAF6FF] text-[#0F2747] border border-[#D5E3F0] text-[11px] font-semibold transition-colors"
            >
              <span>ConfirmTkt</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

const ScheduleList: React.FC<{ schedules?: TransportSchedule[] }> = ({ schedules }) => {
  if (!schedules || schedules.length === 0) return null;
  return (
    <div className="space-y-1.5 mb-3">
      {schedules.map((sch) => (
        <div
          key={`${sch.label}-${sch.timing}`}
          className="rounded-xl bg-[#F4F9FE] border border-[#D5E3F0] px-2.5 py-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#0F2747] truncate">{sch.label}</div>
            <div className="text-[11px] text-[#64748B] truncate">{sch.operator}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] font-semibold text-[#0284C7] tabular-nums">{sch.timing}</div>
            <div className="text-[10px] text-[#64748B] tabular-nums">{sch.duration}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

const MultiLegList: React.FC<{ legs: TransportLeg[] }> = ({ legs }) => {
  return (
    <div className="space-y-2.5 mb-4">
      {legs.map((leg, idx) => (
        <div
          key={`${leg.from}-${leg.to}-${idx}`}
          className="rounded-xl border border-[#D5E3F0] bg-[#F8FBFF] p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0284C7] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2747]">
                {leg.mode === 'train' ? (
                  <Train className="w-3.5 h-3.5 text-[#0284C7]" />
                ) : (
                  <Bus className="w-3.5 h-3.5 text-[#0284C7]" />
                )}
                <span>{leg.from}</span>
                <ArrowRight className="w-3 h-3 text-[#64748B]" />
                <span>{leg.to}</span>
              </span>
            </div>
            <div className="text-xs font-semibold text-[#0F2747] tabular-nums">
              {formatDuration(leg.duration_hours)} · {formatINR(leg.price_min)} – {formatINR(leg.price_max)}
            </div>
          </div>

          {leg.services && leg.services.length > 0 ? (
            <div className="space-y-1.5">
              {leg.services.slice(0, 2).map((svc) => (
                <TrainServiceRow key={`${idx}-${svc.number}`} svc={svc} />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#64748B]">{leg.note}</p>
              <BookingLinkPills links={leg.booking_links} compact />
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export const TransportGrid: React.FC<TransportGridProps> = ({
  transport,
  recommendedTransport,
  selectedTransportName,
  onSelectTransport,
  replanPendingName,
}) => {
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [showAllOptions, setShowAllOptions] = useState(false);
  const activeSelected = selectedTransportName ?? recommendedTransport?.option_name ?? null;

  const toggleExpand = (name: string) => {
    setExpandedCards((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
            <Train className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F2747]">
              Transport Options & Live Routes
            </h3>
            <p className="text-xs text-[#64748B]">
              {transport.price_basis}
              {transport.distance_km ? ` · ${transport.distance_km} km distance` : ''}
            </p>
          </div>
        </div>

        {recommendedTransport && (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCEFFC] text-[#0284C7] text-xs font-semibold">
            <Compass className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Recommended Route: {recommendedTransport.option_name}</span>
          </div>
        )}
      </div>

      {/* Notice when no direct train exists between origin and destination */}
      {transport.direct_train_available === false && transport.train_notice && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-900">
            <span className="font-semibold">{transport.train_notice} </span>
            {transport.options.some((o) => o.legs && o.legs.length > 0) && (
              <span>Showing connecting train + bus routes via nearby rail junctions below.</span>
            )}
          </div>
        </div>
      )}

      {/* Recommended reason callout */}
      {recommendedTransport?.reason && (
        <div className="rounded-2xl bg-gradient-to-r from-[#EAF6FF] to-[#DCEFFC] p-4 border border-[#0284C7]/20 flex items-start gap-3">
          <Compass className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#0F2747] leading-relaxed">
            <span className="font-semibold text-[#0284C7]">
              Route Intelligence · Why {recommendedTransport.option_name}?{' '}
            </span>
            {recommendedTransport.reason}
          </p>
        </div>
      )}

      {/* Stacked list of transport cards (Rome2Rio split-view friendly) */}
      <div className="grid grid-cols-1 gap-3">
        {(showAllOptions ? transport.options : transport.options.slice(0, 4)).map((option) => {
          const isRecommended = recommendedTransport?.option_name === option.name;
          const isSelected = activeSelected === option.name;
          const isPending = replanPendingName === option.name;
          const hasLegs = Boolean(option.legs && option.legs.length > 0);
          const services = option.services || [];
          const isExpanded = Boolean(expandedCards[option.name]);
          const visibleServices = isExpanded ? services : services.slice(0, 2);

          return (
            <div
              key={option.name}
              className={`rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between relative bg-white shadow-card ${
                isSelected
                  ? 'ring-2 ring-[#0284C7] border-transparent shadow-lg shadow-[#0284C7]/15'
                  : isRecommended
                  ? 'border-2 border-[#38BDF8]/50 hover:border-[#0284C7]'
                  : 'border border-[#D5E3F0] hover:border-[#0284C7]/40'
              }`}
            >
              <div>
                {/* Top Row: Icon, Title & Badges */}
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2.5 rounded-xl ${
                        isSelected
                          ? 'bg-[#0284C7] text-white'
                          : isRecommended
                          ? 'bg-[#DCEFFC] text-[#0284C7]'
                          : 'bg-[#EEF7FF] text-[#64748B]'
                      }`}
                    >
                      {getModeIcon(option.mode, option.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-bold text-base text-[#0F2747] leading-tight">
                          {option.name}
                        </h4>
                        {option.is_live && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                            Live Rail
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-[#64748B] mt-0.5">
                        <Clock className="w-3 h-3 text-[#38BDF8]" />
                        <span className="tabular-nums">{formatDuration(option.duration_hours)}</span>
                      </div>
                    </div>
                  </div>

                  {isRecommended && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0284C7] text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm shrink-0">
                      <CheckCircle className="w-3 h-3 text-sky-200" />
                      <span>Recommended</span>
                    </span>
                  )}
                </div>

                {/* Note */}
                <p className="text-xs text-[#64748B] mb-3">{option.note}</p>

                {/* Bus / Flight timing & operator schedules */}
                {!hasLegs && visibleServices.length === 0 && (
                  <ScheduleList schedules={option.schedules} />
                )}

                {/* Multi-leg breakdown when no direct train exists */}
                {hasLegs && option.legs && <MultiLegList legs={option.legs} />}

                {/* Direct live trains list */}
                {!hasLegs && visibleServices.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {visibleServices.map((svc) => (
                      <TrainServiceRow key={`${option.name}-${svc.number}`} svc={svc} />
                    ))}
                    {services.length > 2 && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(option.name)}
                        className="w-full flex items-center justify-center gap-1 py-1 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Show fewer trains</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Show all {services.length} trains</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Route-level booking links for Bus / Flight (or when no individual services rendered) */}
                {!hasLegs && visibleServices.length === 0 && option.booking_links && (
                  <div className="mb-3">
                    <BookingLinkPills links={option.booking_links} />
                  </div>
                )}
              </div>

              {/* Bottom Row: Price & Select Action */}
              <div className="pt-3 border-t border-[#D5E3F0] flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] text-[#64748B] uppercase tracking-wider block">
                    {option.is_live ? 'Rail / Route Fare' : 'Estimated Fare'}
                  </span>
                  <div className="font-bold text-sm sm:text-base text-[#0F2747] tabular-nums">
                    {option.price_min === option.price_max
                      ? formatINR(option.price_min)
                      : `${formatINR(option.price_min)} – ${formatINR(option.price_max)}`}
                  </div>
                </div>

                <div>
                  {isSelected ? (
                    <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E3F1E8] text-[#2F6B4F] text-xs font-semibold">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Active Choice</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending || replanPendingName !== null}
                      onClick={() => onSelectTransport(option.name)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF6FF] hover:bg-[#0284C7] text-[#0284C7] hover:text-white text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating…</span>
                        </>
                      ) : (
                        <span>Select This</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {transport.options.length > 4 && (
        <button
          type="button"
          onClick={() => setShowAllOptions((prev) => !prev)}
          className="w-full py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0284C7] hover:bg-[#F8FBFF] text-sm font-bold text-[#0F2747] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
        >
          {showAllOptions ? (
            <>
              <ChevronUp className="w-4 h-4" />
              <span>Show fewer options</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              <span>Show {transport.options.length - 4} more options</span>
            </>
          )}
        </button>
      )}
    </section>
  );
};
