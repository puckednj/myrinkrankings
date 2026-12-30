import { RotateCcw, X } from 'lucide-react';
import { ACTIVE_STREAMING_PROVIDERS } from '../lib/rinkData.js';

export const DEFAULT_FILTERS = {
  sort: 'SCORE',
  proShopTiers: [],
  foodTiers: [],
  hasBar: false,
  streaming: [],
  venueTypes: [],
  states: [],
  sheetsMin: 'ANY',
  hasMiniRink: false,
  hasOutdoorSheet: false,
};

export const PRO_SHOP_TIERS = [
  { value: 3, label: 'Full Pro Shop' },
  { value: 2, label: 'Sharpening & Essentials' },
  { value: 1, label: 'Only Essentials' },
  { value: 0, label: 'No Pro Shop' },
];

export const FOOD_TIERS = [
  { value: 'FULL', label: 'Full Restaurant' },
  { value: 'ELEVATED', label: 'Elevated Snack Bar' },
  { value: 'STANDARD', label: 'Standard Snack Bar' },
  { value: 'VENDING', label: 'Vending Only' },
  { value: 'NONE', label: 'No Food' },
];

export const STREAMING_CHOICES = [
  { value: 'LiveBarn', label: 'LiveBarn' },
  { value: 'Black Bear TV', label: 'BlackBear TV' },
  { value: 'FloHockey', label: 'FloHockey' },
  { value: 'NFHS Network', label: 'NFHS Network' },
  { value: 'Hudl TV', label: 'Hudl TV' },
  { value: 'None', label: 'No Streaming' },
];

export const VENUE_CHOICES = [
  'Commercial',
  'Municipal',
  'Prep School',
  'College',
  'Private Club',
  'Outdoor',
];

export const SORT_CHOICES = [
  { value: 'SCORE', label: 'Highest Rated' },
  { value: 'SCORE_ASC', label: 'Lowest Rated' },
  { value: 'NEAREST', label: 'Nearest' },
  { value: 'SHEETS', label: 'Most Sheets' },
  { value: 'NAME', label: 'A–Z' },
];

export function getFoodTier(foodOptions) {
  const f = (foodOptions || '').toLowerCase();
  if (/restaurant|sit-down/.test(f)) return 'FULL';
  if (/elevated/.test(f)) return 'ELEVATED';
  if (/standard|snack bar/.test(f)) return 'STANDARD';
  if (/vending|grab|coffee/.test(f)) return 'VENDING';
  return 'NONE';
}

export function applyRinkFilters(rinks, filters, query) {
  const q = (query || '').trim().toLowerCase();
  return rinks
    .filter((r) => {
      if (filters.proShopTiers.length > 0 && !filters.proShopTiers.includes(r.pro_shop_tier)) {
        return false;
      }
      if (filters.foodTiers.length > 0 && !filters.foodTiers.includes(getFoodTier(r.food_options))) {
        return false;
      }
      if (filters.hasBar && !r.has_bar_restaurant) return false;
      if (filters.streaming.length > 0 && !filters.streaming.includes(r.streaming_provider)) {
        return false;
      }
      if (filters.venueTypes.length > 0 && !filters.venueTypes.includes(r.facility_type)) {
        return false;
      }
      if (filters.states.length > 0 && !filters.states.includes(r.state)) {
        return false;
      }
      if (filters.sheetsMin === '2_PLUS' && (r.sheets || 0) < 2) return false;
      if (filters.sheetsMin === '3_PLUS' && (r.sheets || 0) < 3) return false;
      if (filters.hasMiniRink && !r.has_mini_rink) return false;
      if (
        filters.hasOutdoorSheet &&
        !r.is_outdoor_partial &&
        r.facility_type !== 'Outdoor'
      ) {
        return false;
      }
      if (q) {
        return (
          (r.name || '').toLowerCase().includes(q) ||
          (r.city || '').toLowerCase().includes(q) ||
          (r.state || '').toLowerCase().includes(q) ||
          (Array.isArray(r.aliases)
            ? r.aliases.some((a) => String(a || '').toLowerCase().includes(q))
            : String(r.aliases || '').toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === 'NEAREST') {
        return (a.distance_miles ?? 9999) - (b.distance_miles ?? 9999);
      }
      if (filters.sort === 'SHEETS') {
        return (b.sheets || 0) - (a.sheets || 0) || (b.live_score || 0) - (a.live_score || 0);
      }
      if (filters.sort === 'NAME') return (a.name || '').localeCompare(b.name || '');
      if (filters.sort === 'SCORE_ASC') return (a.live_score || 0) - (b.live_score || 0);
      return (b.live_score || 0) - (a.live_score || 0);
    });
}

export function countActiveFilters(filters) {
  let count = 0;
  if (filters.proShopTiers.length > 0) count += 1;
  if (filters.foodTiers.length > 0) count += 1;
  if (filters.hasBar) count += 1;
  if (filters.streaming.length > 0) count += 1;
  if (filters.venueTypes.length > 0) count += 1;
  if (filters.states.length > 0) count += 1;
  if (filters.sheetsMin !== 'ANY') count += 1;
  if (filters.hasMiniRink) count += 1;
  if (filters.hasOutdoorSheet) count += 1;
  return count;
}

export function sameSet(a, b) {
  if (a.length !== b.length) return false;
  return b.every((item) => a.includes(item));
}

export function getActiveFilterChips(filters) {
  const chips = [];

  if (filters.sort !== 'SCORE') {
    const label = SORT_CHOICES.find((s) => s.value === filters.sort)?.label ?? filters.sort;
    chips.push({
      key: 'sort',
      label: `Sort: ${label}`,
      onRemove: (prev) => ({ ...prev, sort: 'SCORE' }),
    });
  }

  if (sameSet(filters.proShopTiers, [2, 3])) {
    chips.push({
      key: 'shop-quick',
      label: 'Sharpening+',
      onRemove: (prev) => ({ ...prev, proShopTiers: [] }),
    });
  } else {
    filters.proShopTiers.forEach((tier) => {
      const label = PRO_SHOP_TIERS.find((t) => t.value === tier)?.label ?? '';
      chips.push({
        key: `shop-${tier}`,
        label,
        onRemove: (prev) => ({
          ...prev,
          proShopTiers: prev.proShopTiers.filter((v) => v !== tier),
        }),
      });
    });
  }

  if (sameSet(filters.foodTiers, ['STANDARD', 'ELEVATED', 'FULL'])) {
    chips.push({
      key: 'food-quick',
      label: 'Snack Bar+',
      onRemove: (prev) => ({ ...prev, foodTiers: [] }),
    });
  } else {
    filters.foodTiers.forEach((tier) => {
      const label = FOOD_TIERS.find((t) => t.value === tier)?.label ?? '';
      chips.push({
        key: `food-${tier}`,
        label,
        onRemove: (prev) => ({
          ...prev,
          foodTiers: prev.foodTiers.filter((v) => v !== tier),
        }),
      });
    });
  }

  if (filters.hasBar) {
    chips.push({
      key: 'bar',
      label: 'Serves Alcohol / Bar',
      onRemove: (prev) => ({ ...prev, hasBar: false }),
    });
  }

  if (sameSet(filters.streaming, ACTIVE_STREAMING_PROVIDERS)) {
    chips.push({
      key: 'stream-quick',
      label: 'Any Streaming',
      onRemove: (prev) => ({ ...prev, streaming: [] }),
    });
  } else {
    filters.streaming.forEach((s) => {
      const label = STREAMING_CHOICES.find((c) => c.value === s)?.label ?? s;
      chips.push({
        key: `stream-${s}`,
        label,
        onRemove: (prev) => ({
          ...prev,
          streaming: prev.streaming.filter((v) => v !== s),
        }),
      });
    });
  }

  filters.venueTypes.forEach((vt) => {
    chips.push({
      key: `venue-${vt}`,
      label: vt,
      onRemove: (prev) => ({
        ...prev,
        venueTypes: prev.venueTypes.filter((v) => v !== vt),
      }),
    });
  });

  filters.states.forEach((st) => {
    chips.push({
      key: `state-${st}`,
      label: st,
      onRemove: (prev) => ({
        ...prev,
        states: prev.states.filter((v) => v !== st),
      }),
    });
  });

  if (filters.sheetsMin === '2_PLUS') {
    chips.push({
      key: 'sheets-2',
      label: '2+ Sheets',
      onRemove: (prev) => ({ ...prev, sheetsMin: 'ANY' }),
    });
  } else if (filters.sheetsMin === '3_PLUS') {
    chips.push({
      key: 'sheets-3',
      label: '3+ Sheets',
      onRemove: (prev) => ({ ...prev, sheetsMin: 'ANY' }),
    });
  }

  if (filters.hasMiniRink) {
    chips.push({
      key: 'mini',
      label: 'Mini Rink',
      onRemove: (prev) => ({ ...prev, hasMiniRink: false }),
    });
  }

  if (filters.hasOutdoorSheet) {
    chips.push({
      key: 'outdoor',
      label: 'Outdoor Sheet',
      onRemove: (prev) => ({ ...prev, hasOutdoorSheet: false }),
    });
  }

  return chips;
}

function toggleInArray(list, item) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function FiltersSheet({
  filters,
  matchCount,
  availableStates,
  contained = false,
  onChange,
  onReset,
  onClose,
}) {
  const chipClass = (active) =>
    `min-h-9 px-3 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap ${
      active
        ? 'bg-[var(--pill-active-bg)] border-[var(--pill-active-bg)] text-[var(--pill-active-text)]'
        : 'bg-[var(--bg-subtle)] border-[var(--border-line)] text-[var(--text-body)] hover:border-[var(--accent)]/50 hover:text-[var(--text-ink)]'
    }`;

  return (
    <div
      onClick={onClose}
      className={`${
        contained
          ? 'absolute inset-0 items-end p-0'
          : 'fixed inset-0 items-end sm:items-center sm:p-4'
      } z-50 bg-slate-950/60 backdrop-blur-xs flex justify-center`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filters & sort"
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-in w-full flex flex-col border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-ink)] overflow-hidden shadow-xl ${
          contained
            ? 'max-h-[88%] rounded-t-3xl border-b-0'
            : 'max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-2xl'
        }`}
      >
        <div className={`pt-2.5 pb-1 flex justify-center shrink-0 ${contained ? '' : 'sm:hidden'}`}>
          <div className="w-10 h-1 rounded-full bg-[var(--border-line)]" />
        </div>

        <div className="px-5 pt-3 pb-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <h3 className="text-lg font-bold tracking-tight text-[var(--text-ink)]">
            Filters &amp; sort
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="min-h-10 min-w-10 -mr-2 flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Sort by
            </h4>
            <div className="flex flex-wrap gap-2">
              {SORT_CHOICES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={filters.sort === opt.value}
                  onClick={() => onChange((prev) => ({ ...prev, sort: opt.value }))}
                  className={chipClass(filters.sort === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Pro Shop
            </h4>
            <div className="flex flex-wrap gap-2">
              {PRO_SHOP_TIERS.map((opt) => {
                const active = filters.proShopTiers.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        proShopTiers: toggleInArray(prev.proShopTiers, opt.value),
                      }))
                    }
                    className={chipClass(active)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Food &amp; Drinks
            </h4>
            <div className="flex flex-wrap gap-2">
              {FOOD_TIERS.map((opt) => {
                const active = filters.foodTiers.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        foodTiers: toggleInArray(prev.foodTiers, opt.value),
                      }))
                    }
                    className={chipClass(active)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-line)] bg-[var(--bg-subtle)] px-3.5 py-2.5 cursor-pointer">
              <div>
                <span className="text-xs font-semibold text-[var(--text-ink)] block">
                  Serves alcohol / bar on-site
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Can combine with any food option above
                </span>
              </div>
              <input
                type="checkbox"
                checked={filters.hasBar}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, hasBar: e.target.checked }))
                }
                className="w-4 h-4 accent-[var(--accent)] shrink-0"
              />
            </label>
          </section>

          <section className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Streaming
            </h4>
            <div className="flex flex-wrap gap-2">
              {STREAMING_CHOICES.map((opt) => {
                const active = filters.streaming.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        streaming: toggleInArray(prev.streaming, opt.value),
                      }))
                    }
                    className={chipClass(active)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Venue Type
            </h4>
            <div className="flex flex-wrap gap-2">
              {VENUE_CHOICES.map((vt) => {
                const active = filters.venueTypes.includes(vt);
                return (
                  <button
                    key={vt}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        venueTypes: toggleInArray(prev.venueTypes, vt),
                      }))
                    }
                    className={chipClass(active)}
                  >
                    {vt}
                  </button>
                );
              })}
            </div>
          </section>

          {availableStates.length > 0 && (
            <section className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                State
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {availableStates.map((st) => {
                  const active = filters.states.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          states: toggleInArray(prev.states, st),
                        }))
                      }
                      className={chipClass(active)}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Sheets
            </h4>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'ANY', label: 'Any' },
                { value: '2_PLUS', label: '2+ Sheets' },
                { value: '3_PLUS', label: '3+ Sheets' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={filters.sheetsMin === opt.value}
                  onClick={() => onChange((prev) => ({ ...prev, sheetsMin: opt.value }))}
                  className={chipClass(filters.sheetsMin === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={filters.hasMiniRink}
                onClick={() =>
                  onChange((prev) => ({ ...prev, hasMiniRink: !prev.hasMiniRink }))
                }
                className={chipClass(filters.hasMiniRink)}
              >
                Has Mini Rink
              </button>
              <button
                type="button"
                aria-pressed={filters.hasOutdoorSheet}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    hasOutdoorSheet: !prev.hasOutdoorSheet,
                  }))
                }
                className={chipClass(filters.hasOutdoorSheet)}
              >
                Outdoor Sheet
              </button>
            </div>
          </section>
        </div>

        <div className="px-5 py-3.5 pb-safe border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 px-4 rounded-full border border-[var(--border-line)] text-xs font-semibold text-[var(--text-body)] hover:text-[var(--text-ink)] inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-11 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-bold transition-colors"
          >
            Show <span className="font-mono tabular-nums">{matchCount}</span>{' '}
            {matchCount === 1 ? 'rink' : 'rinks'}
          </button>
        </div>
      </div>
    </div>
  );
}