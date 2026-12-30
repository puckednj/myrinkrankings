import {
  ArrowLeft,
  Clock,
  Flag,
  Globe,
  Heart,
  Layers,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Share2,
  ShoppingBag,
  Tv,
  Utensils,
} from 'lucide-react';
import {
  formatTimeAgo,
  getBlendedCondition,
  getScoreLabel,
} from '../lib/rinkData.js';
import { RinkThumbnail } from './RinkThumbnail.jsx';
import { DetailPartnerSection } from './PartnerCards.jsx';
import { computeConfirmedRinkScore } from '../utils/rinkScoring.js';

function DetailRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[var(--border-hairline)] last:border-b-0">
      <span className="text-xs text-[var(--text-muted)] shrink-0">{label}</span>
      <span className="text-sm font-medium text-[var(--text-ink)] text-right">
        {value}
      </span>
    </div>
  );
}

function getProShopTile(rink) {
  if (rink.pro_shop_tier === 3) return { value: 'Full Pro\nShop', full: 'Full pro shop' };
  if (rink.pro_shop_tier === 2) {
    return { value: 'Sharpening\n& Essentials', full: 'Sharpening & essentials' };
  }
  if (rink.pro_shop_tier === 1 || rink.has_hockey_vending) {
    return { value: 'Only\nEssentials', full: 'Only essentials (includes essential vending)' };
  }
  return { value: 'No Pro Shop\nAvailable', full: 'No pro shop available' };
}

function getFoodTile(rink) {
  const f = (rink.food_options || '').toLowerCase();
  if (/restaurant|sit-down/.test(f)) {
    return { value: 'Full\nRestaurant', full: 'Full restaurant' };
  }
  if (/elevated/.test(f)) {
    return { value: 'Elevated\nSnack Bar', full: 'Elevated snack bar' };
  }
  if (/standard|snack bar/.test(f)) {
    return { value: 'Standard\nSnack Bar', full: 'Standard rink snack bar' };
  }
  if (/vending|grab|coffee/.test(f)) {
    return { value: 'Vending\nOnly', full: 'Vending only' };
  }
  return { value: 'No Food\nAvailable', full: 'No food available' };
}

function getStreamingTile(rink) {
  const s = (rink.streaming_provider || '').toLowerCase();
  if (s.includes('livebarn')) return { value: 'LiveBarn', full: 'LiveBarn' };
  if (s.includes('black bear') || s.includes('blackbear')) {
    return { value: 'BlackBear\nTV', full: 'BlackBear TV' };
  }
  if (s.includes('flo')) return { value: 'FloHockey', full: 'Flo Hockey' };
  if (s.includes('nfhs')) return { value: 'NFHS\nNetwork', full: 'NFHS Network' };
  if (s.includes('hudl')) return { value: 'Hudl TV', full: 'Hudl TV' };
  return { value: 'No Stream\nAvailable', full: 'No streaming available' };
}

function getSheetsTile(rink) {
  const count = Number(rink.sheets) || 1;
  const unit = count === 1 ? 'Sheet' : 'Sheets';
  if (rink.has_mini_rink) {
    return {
      value: `${count} + Mini\nRink`,
      full: `${count} ${unit.toLowerCase()} + mini rink`,
      label: 'Sheets',
    };
  }
  if (rink.is_outdoor_partial) {
    return {
      value: `${count} Total\n(1 Outdoor)`,
      full: `${count} ${unit.toLowerCase()} (1 outdoor)`,
      label: 'Sheets',
    };
  }
  if (rink.facility_type === 'Outdoor') {
    return {
      value: `${count} Full\nOutdoor`,
      full: `${count} outdoor ${unit.toLowerCase()}`,
      label: unit,
    };
  }
  return {
    value: `${count} Full\nIndoor`,
    full: `${count} indoor ${unit.toLowerCase()}`,
    label: unit,
  };
}

function boolLabel(val) {
  if (val === true) return 'Yes';
  if (val === false) return 'No';
  return 'Not confirmed';
}

export function RinkDetailView({
  rink,
  alerts,
  sessions,
  isWatched,
  userConditionVote,
  contained = false,
  onClose,
  onToggleWatch,
  onShare,
  onOpenNav,
  onOpenHours,
  onOpenReport,
  onOpenSessions,
  onResolveAlert,
  onRateCondition,
  onOpenDisclosure,
  onPartnerAction,
  onFlagClosure,
}) {
  const liveScore = Number(rink.live_score ?? rink.baseline_score ?? 0);
  const scoreInfo = getScoreLabel(liveScore);
  const scoreBreakdown = computeConfirmedRinkScore(rink);
  const blended = getBlendedCondition(rink);
  const shop = getProShopTile(rink);
  const food = getFoodTile(rink);
  const stream = getStreamingTile(rink);
  const sheets = getSheetsTile(rink);

  return (
    <div
      onClick={onClose}
      className={`${
        contained
          ? 'absolute inset-0 items-end p-0'
          : 'fixed inset-0 items-end sm:items-center sm:p-4'
      } z-40 bg-slate-950/65 backdrop-blur-xs flex justify-center`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={rink.name}
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-in w-full flex flex-col border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-ink)] overflow-hidden shadow-2xl ${
          contained
            ? 'h-full rounded-none border-0'
            : 'max-w-xl max-h-[94vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl'
        }`}
      >
        <div className="flex-1 overflow-y-auto">
          <div className={`relative w-full shrink-0 ${contained ? 'h-56' : 'h-56 sm:h-64'}`}>
            <RinkThumbnail rink={rink} size="hero" className="w-full h-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-slate-950/30 pointer-events-none" />

            <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="min-h-11 min-w-11 rounded-full bg-slate-950/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-slate-950/75 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onShare(rink)}
                  aria-label="Share rink"
                  className="min-h-11 min-w-11 rounded-full bg-slate-950/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-slate-950/75 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWatch(rink)}
                  aria-label={isWatched ? 'Remove from saved' : 'Save rink'}
                  className="min-h-11 min-w-11 rounded-full bg-slate-950/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-slate-950/75 transition-colors"
                >
                  <Heart
                    className={`w-4 h-4 ${isWatched ? 'fill-sky-400 text-sky-400' : ''}`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="px-5 py-5 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className={`${contained ? 'text-xl' : 'text-xl sm:text-2xl'} font-bold tracking-tight text-[var(--text-ink)] leading-tight`}>
                  {rink.name}
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenNav(rink)}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors text-left"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{rink.address || `${rink.city}, ${rink.state}`}</span>
                </button>
              </div>

              <div className="text-right shrink-0">
                <div className="flex items-baseline justify-end gap-0.5 leading-none">
                  <span className={`font-mono tabular-nums ${contained ? 'text-2xl' : 'text-2xl sm:text-3xl'} font-bold ${scoreInfo.textClass}`}>
                    {liveScore}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    /100
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {scoreInfo.tier}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-start gap-5 -mt-1">
              {rink.phone && (
                <a
                  href={`tel:${rink.phone.replace(/[^+\d]/g, '')}`}
                  aria-label="Call rink"
                  className="flex flex-col items-center gap-1 text-[var(--text-body)] hover:text-[var(--text-ink)] transition-colors"
                >
                  <span className="h-11 w-11 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] flex items-center justify-center transition-colors">
                    <Phone className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium">Call</span>
                </a>
              )}

              {rink.email && (
                <a
                  href={`mailto:${rink.email}`}
                  aria-label="Email rink"
                  className="flex flex-col items-center gap-1 text-[var(--text-body)] hover:text-[var(--text-ink)] transition-colors"
                >
                  <span className="h-11 w-11 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-line)] hover:border-[var(--accent)] text-[var(--accent-text)] flex items-center justify-center transition-colors">
                    <Mail className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium">Email</span>
                </a>
              )}

              {rink.website && (
                <a
                  href={rink.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Visit rink website"
                  className="flex flex-col items-center gap-1 text-[var(--text-body)] hover:text-[var(--text-ink)] transition-colors"
                >
                  <span className="h-11 w-11 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-line)] hover:border-[var(--accent)] text-[var(--accent-text)] flex items-center justify-center transition-colors">
                    <Globe className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium">Web</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => onOpenHours('all')}
                aria-label="View facility and amenity hours"
                className="flex flex-col items-center gap-1 text-[var(--text-body)] hover:text-[var(--text-ink)] transition-colors"
              >
                <span className="h-11 w-11 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-line)] hover:border-[var(--accent)] text-[var(--accent-text)] flex items-center justify-center transition-colors">
                  <Clock className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium">Hours</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { icon: ShoppingBag, value: shop.value, full: shop.full, label: 'Pro Shop' },
                { icon: Utensils, value: food.value, full: food.full, label: 'Food' },
                { icon: Tv, value: stream.value, full: stream.full, label: 'Streaming' },
                { icon: Layers, value: sheets.value, full: sheets.full, label: sheets.label },
              ].map((spec) => (
                <div
                  key={spec.label}
                  title={spec.full}
                  aria-label={`${spec.label}: ${spec.full}`}
                  className="h-[74px] rounded-xl bg-[var(--bg-subtle)] px-1 py-1.5 flex flex-col items-center justify-center gap-1 text-center"
                >
                  <spec.icon className="w-[15px] h-[15px] shrink-0 text-[var(--accent-text)]" />
                  <p className="text-[11px] leading-[1.12] font-bold text-[var(--text-ink)] whitespace-pre-line flex items-center justify-center min-h-[24px]">
                    {spec.value}
                  </p>
                  <p className="text-[11px] leading-none text-[var(--text-muted)]">
                    {spec.label}
                  </p>
                </div>
              ))}
            </div>

            {alerts.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-[var(--text-ink)]">
                  Live reports ({alerts.length})
                </h3>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {alerts.map((al) => {
                    const impact = Number(al.score_impact || 0);
                    const tone =
                      impact < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : impact > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-sky-700 dark:text-sky-400';
                    const conf = Number(al.confirmations || 1);
                    return (
                      <div key={al.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`text-sm font-medium ${tone}`}>{al.message}</p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {al.category} · {formatTimeAgo(al.created_at)} · {conf}{' '}
                            {conf === 1 ? 'parent' : 'parents'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onResolveAlert(al.id)}
                          className="shrink-0 min-h-9 px-3 rounded-lg border border-[var(--border-line)] text-xs font-medium text-[var(--text-body)] hover:bg-[var(--bg-subtle)]"
                        >
                          Clear
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {sessions.length > 0 ? (
              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-bold text-[var(--text-ink)]">
                    Upcoming open ice ({sessions.length})
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenSessions}
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Open calendar
                  </button>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {sessions.slice(0, 2).map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-ink)] truncate">
                          {s.session_type} · {s.start_time}{s.end_time ? ` – ${s.end_time}` : ''}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {s.raw_title || s.title}{s.cost_notes ? ` · ${s.cost_notes}` : ''}
                        </p>
                      </div>
                      {s.booking_url && s.booking_label && (
                        <a
                          href={s.booking_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-9 px-3 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] text-xs font-semibold text-[var(--text-ink)] inline-flex items-center shrink-0"
                        >
                          {s.booking_label}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : rink.website ? (
              <section className="py-2.5 border-y border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--text-ink)]">Drop-In &amp; open ice</h3>
                  <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                    No parsed schedule listed yet
                  </p>
                </div>
                <a
                  href={rink.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] border border-[var(--border-line)] text-xs font-semibold text-[var(--text-ink)] inline-flex items-center shrink-0 whitespace-nowrap"
                >
                  View rink schedule
                </a>
              </section>
            ) : null}

            <section>
              <h3 className="text-sm font-bold text-[var(--text-ink)] pb-1">
                Pro shop &amp; food
              </h3>
              <div className="py-2.5 border-b border-[var(--border-hairline)] space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs text-[var(--text-muted)] shrink-0">
                    On-site pro shop
                  </span>
                  <span className="text-sm font-medium text-[var(--text-ink)] text-right">
                    {rink.pro_shop_status || 'Not confirmed'}
                  </span>
                </div>

                {rink.pro_shop_tier < 3 && rink.nearby_shop && (
                  <div className="flex justify-end">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                        `${rink.nearby_shop.name}, ${rink.nearby_shop.address}`
                      )}&travelmode=driving`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-9 px-3.5 rounded-full bg-[var(--accent-soft)] hover:bg-[var(--accent)]/20 border border-[var(--accent)]/35 text-xs font-semibold text-[var(--accent-text)] inline-flex items-center gap-1.5 transition-colors max-w-full"
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {rink.nearby_shop.name} · {rink.nearby_shop.drive_label}
                      </span>
                    </a>
                  </div>
                )}
              </div>
              <DetailRow label="24/7 gear vending" value={rink.has_hockey_vending ? 'Yes' : 'No'} />
              <DetailRow label="Food & dining" value={rink.food_options || 'Not confirmed'} />
              <DetailRow label="Bar / lounge" value={rink.has_bar_restaurant ? 'On-site' : 'No'} />
              <DetailRow label="Surrounding area" value={rink.nearby_fallback_notes || 'Not confirmed'} />
            </section>

            <section>
              <h3 className="text-sm font-bold text-[var(--text-ink)] pb-1">
                Viewing &amp; facility
              </h3>
              <DetailRow label="Venue type" value={rink.facility_type || 'Commercial'} />
              <DetailRow label="Inside temp" value={rink.inside_temp_rating || 'Standard Temp'} />
              <DetailRow label="Viewing" value={rink.viewing_comfort || 'Not confirmed'} />
              <DetailRow label="Overhead heaters" value={boolLabel(rink.overhead_bleacher_heaters)} />
              <DetailRow label="Live stream" value={rink.streaming_provider || 'None'} />
              <DetailRow label="Parking" value={`${rink.parking_is_paid ? 'Paid' : 'Free'} · ${rink.parking_lot_size || 'Standard'}`} />
              <DetailRow label="Bag drop" value={rink.parking_bag_drop || 'Not confirmed'} />
              <DetailRow
                label="Water bottle fillers"
                value={
                  rink.water_bottle_fillers === false
                    ? 'No'
                    : rink.water_bottle_fillers === true
                    ? Number(rink.condition_rating_count || 0) > 0 || rink.water_bottle_fillers_verified
                      ? 'Yes (confirmed)'
                      : 'Likely \u00b7 needs check'
                    : 'Not confirmed'
                }
              />
              <DetailRow label="Rubber walkways" value={rink.skate_friendly_floors || 'Not confirmed'} />
              <DetailRow label="Locker room monitors" value={rink.locker_room_monitors || 'Not confirmed'} />
              <DetailRow label="Glass clarity" value={rink.glass_clarity || 'Not confirmed'} />
              <DetailRow label="Cleanliness / air" value={rink.cleanliness_smell || 'Not confirmed'} />
              <DetailRow label="Corner padded mats" value={boolLabel(rink.corner_padded_mats)} />
              <DetailRow label="Corner scoreboard" value={rink.corner_scoreboard || 'Not confirmed'} />
              <DetailRow label="Wi-Fi / Outlets" value={`${boolLabel(rink.has_wifi)} \u00b7 ${boolLabel(rink.has_power_outlets)}`} />
              <DetailRow label="ADA access" value={boolLabel(rink.wheelchair_accessible)} />
              {scoreBreakdown.facility_pts !== undefined && (
                <DetailRow
                  label="Score breakdown"
                  value={`Facility ${scoreBreakdown.facility_pts}/45 \u00b7 Shop/Food ${scoreBreakdown.shop_food_pts}/25 \u00b7 Viewing ${scoreBreakdown.viewing_work_pts}/30`}
                />
              )}
              <DetailRow
                label="Data verified"
                value={
                  Number(rink.condition_rating_count || 0) > 0
                    ? `${rink.condition_rating_count} parent ${Number(rink.condition_rating_count) === 1 ? 'rating' : 'ratings'} \u00b7 ${scoreBreakdown.verified_pct}% checks`
                    : 'Baseline profile \u00b7 Needs parent check'
                }
              />
            </section>

            <DetailPartnerSection
              rink={rink}
              onOpenDisclosure={onOpenDisclosure}
              onAction={onPartnerAction}
            />

            <section className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-ink)]">
                    Rate facility upkeep
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {rink.condition_rating_count || 0} parent ratings
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-[var(--text-ink)]">
                  {blended.toFixed(1)} / 5.0
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[
                  { n: 1, label: 'Dated' },
                  { n: 2, label: 'Below' },
                  { n: 3, label: 'Solid' },
                  { n: 4, label: 'Clean' },
                  { n: 5, label: 'Modern' },
                ].map((item) => {
                  const active = userConditionVote === item.n;
                  return (
                    <button
                      key={item.n}
                      type="button"
                      onClick={() => onRateCondition(rink.id, item.n)}
                      className={`min-h-12 rounded-xl text-center transition-colors ${
                        active
                          ? 'bg-[var(--pill-active-bg)] text-[var(--pill-active-text)] font-semibold'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-body)] hover:bg-[var(--accent-soft)]'
                      }`}
                    >
                      <div className="font-mono tabular-nums text-sm font-bold">{item.n}</div>
                      <div className="text-xs opacity-80">{item.label}</div>
                    </button>
                  );
                })}
              </div>
            </section>
</div>
        </div>

        <div className="px-5 py-3.5 pb-safe border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
          <button
            type="button"
            onClick={onOpenReport}
            className="w-full min-h-12 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <Flag className="w-4 h-4" />
            <span>Report Live Update</span>
          </button>
        </div>
      </div>
    </div>
  );
}
