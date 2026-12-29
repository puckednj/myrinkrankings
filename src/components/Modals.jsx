import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Navigation,
  X,
} from 'lucide-react';
import { formatTimeAgo, REPORT_CATEGORIES } from '../lib/rinkData.js';

function SheetShell({ title, subtitle, contained = false, onClose, children }) {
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
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-in w-full flex flex-col border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-ink)] overflow-hidden shadow-xl ${
          contained
            ? 'max-h-[85%] rounded-t-3xl border-b-0'
            : 'max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-2xl'
        }`}
      >
        <div className={`pt-2.5 pb-1 flex justify-center shrink-0 ${contained ? '' : 'sm:hidden'}`}>
          <div className="w-10 h-1 rounded-full bg-[var(--border-line)]" />
        </div>
        <div className="px-5 pt-3 pb-3.5 border-b border-[var(--border-hairline)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg font-bold tracking-tight text-[var(--text-ink)]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-11 min-w-11 -mr-2 -mt-1 flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe">{children}</div>
      </div>
    </div>
  );
}

export function ReportUpdateSheet({ rink, contained, onClose, onSubmitReport }) {
  const [activeCategory, setActiveCategory] = useState(null);

  return (
    <SheetShell
      title={activeCategory ? activeCategory.title : 'Report live update'}
      subtitle={rink.name}
      contained={contained}
      onClose={onClose}
    >
      {!activeCategory ? (
        <div className="divide-y divide-[var(--border-hairline)]">
          {REPORT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className="w-full min-h-14 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors -mx-2 px-2 rounded-xl"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-ink)]">
                  {cat.title}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {cat.subtitle}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className="min-h-10 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>All categories</span>
          </button>

          <div className="divide-y divide-[var(--border-hairline)]">
            {activeCategory.options.map((opt) => {
              const tone =
                opt.type === 'issue'
                  ? 'text-rose-700 dark:text-rose-400'
                  : opt.type === 'positive'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-sky-700 dark:text-sky-400';

              const impactLabel =
                opt.impact === 0
                  ? 'Heads-up'
                  : opt.impact > 0
                  ? `+${opt.impact} pts`
                  : `${opt.impact} pts`;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSubmitReport(activeCategory, opt)}
                  className="w-full min-h-13 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors -mx-2 px-2 rounded-xl"
                >
                  <span className="text-sm font-medium text-[var(--text-ink)]">
                    {opt.label}
                  </span>
                  <span className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${tone}`}>
                    {impactLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[var(--text-muted)] pt-2">
            Updates automatically expire after 3–24 hours so rankings stay fresh.
          </p>
        </div>
      )}
    </SheetShell>
  );
}

export function LivePulsesSheet({ alerts, rinks, watchedIds, onClose, onSelectRink }) {
  const [sortBy, setSortBy] = useState('NEWEST');
  const rinkMap = new Map(rinks.map((r) => [String(r.id), r]));

  const sorted = [...alerts].sort((a, b) => {
    if (sortBy === 'WATCHED') {
      const aw = watchedIds.includes(String(a.rink_id)) ? 1 : 0;
      const bw = watchedIds.includes(String(b.rink_id)) ? 1 : 0;
      if (bw !== aw) return bw - aw;
    }
    if (sortBy === 'ISSUES') {
      if ((a.score_impact || 0) !== (b.score_impact || 0)) {
        return (a.score_impact || 0) - (b.score_impact || 0);
      }
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <SheetShell
      title="Live reports"
      subtitle={`${alerts.length} active updates · auto-resets in 3–24h`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
          {[
            { id: 'NEWEST', label: 'Newest' },
            { id: 'WATCHED', label: 'Watched' },
            { id: 'ISSUES', label: 'Issues' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSortBy(tab.id)}
              className={`flex-1 min-h-9 rounded-lg text-xs font-semibold transition-colors ${
                sortBy === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {sorted.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-muted)]">
            No active reports right now. Every arena is at baseline.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {sorted.map((al) => {
              const target = rinkMap.get(String(al.rink_id));
              const impact = Number(al.score_impact || 0);
              const tone =
                impact < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : impact > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-sky-700 dark:text-sky-400';
              const conf = Number(al.confirmations || 1);

              return (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => target && onSelectRink(target)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors -mx-2 px-2 rounded-xl"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-ink)] truncate">
                      {target?.name || 'Rink'}
                    </p>
                    <p className={`text-xs font-medium mt-0.5 ${tone}`}>{al.message}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {al.category} · {formatTimeAgo(al.created_at)} · {conf}{' '}
                      {conf === 1 ? 'parent' : 'parents'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SheetShell>
  );
}

export function HoursModal({ rink, focus = 'all', contained, onClose }) {
  const h = rink.amenity_hours || {};
  const rows = [
    { key: 'building', label: 'Rink / Building', value: h.building },
    { key: 'pro_shop', label: 'Pro shop', value: h.pro_shop },
    { key: 'food', label: 'Food & snack bar', value: h.food },
    ...(h.restaurant
      ? [{ key: 'restaurant', label: 'Restaurant', value: h.restaurant }]
      : []),
    ...(rink.has_bar_restaurant || h.bar
      ? [{ key: 'bar', label: 'Bar / lounge', value: h.bar }]
      : []),
  ].filter((r) => focus === 'all' || r.key === focus);

  return (
    <SheetShell
      title="Facility & amenity hours"
      subtitle={rink.name}
      contained={contained}
      onClose={onClose}
    >
      <div className="divide-y divide-[var(--border-hairline)]">
        {rows.map((r) => (
          <div key={r.key} className="py-3 flex items-baseline justify-between gap-4">
            <span className="text-xs text-[var(--text-muted)] shrink-0">{r.label}</span>
            <span className="text-sm font-medium text-[var(--text-ink)] text-right">
              {r.value || 'Check rink schedule'}
            </span>
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-4">
        Hours reference: {h.updated_at || 'recently'} · Seasonal &amp; tournament hours may vary.
      </p>
      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-11 mt-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-bold transition-colors"
      >
        Done
      </button>
    </SheetShell>
  );
}

export function NavPickerModal({ rink, contained, onClose }) {
  const encoded = encodeURIComponent(`${rink.name}, ${rink.address || `${rink.city}, ${rink.state}`}`);
  const apps = [
    {
      label: 'Google Maps',
      note: 'Directions & traffic',
      href: `https://www.google.com/maps/search/?api=1&query=${encoded}`,
    },
    {
      label: 'Apple Maps',
      note: 'iOS & CarPlay turn-by-turn',
      href: `https://maps.apple.com/?q=${encoded}`,
    },
    {
      label: 'Waze',
      note: 'Live road alerts',
      href: `https://waze.com/ul?q=${encoded}&navigate=yes`,
    },
  ];

  return (
    <SheetShell
      title="Directions"
      subtitle={rink.address || `${rink.city}, ${rink.state}`}
      contained={contained}
      onClose={onClose}
    >
      <div className="divide-y divide-[var(--border-hairline)]">
        {apps.map((app) => (
          <a
            key={app.label}
            href={app.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="min-h-14 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors -mx-2 px-2 rounded-xl"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--accent)] shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text-ink)]">{app.label}</p>
                <p className="text-xs text-[var(--text-muted)]">{app.note}</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          </a>
        ))}
      </div>
    </SheetShell>
  );
}

export function AddRinkModal({ contained, onClose, onAdd }) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('NJ');
  const [sheets, setSheets] = useState(2);

  const inputClass =
    'w-full min-h-11 rounded-xl border border-[var(--border-line)] bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]';

  return (
    <SheetShell
      title="Add a missing rink"
      subtitle="Submissions appear in Admin for approval & photo upload"
      contained={contained}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !city.trim()) return;
          onAdd({
            name: name.trim(),
            city: city.trim(),
            state: state.trim().toUpperCase(),
            sheets,
          });
        }}
        className="space-y-4"
      >
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-body)]">Rink name</span>
          <input
            type="text"
            required
            placeholder="e.g., Montclair State Ice Arena"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-2 block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-body)]">City</span>
            <input
              type="text"
              required
              placeholder="Little Falls"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-body)]">State</span>
            <input
              type="text"
              maxLength={2}
              required
              value={state}
              onChange={(e) => setState(e.target.value.toUpperCase())}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-body)]">Ice sheets</span>
          <input
            type="number"
            min={1}
            max={12}
            value={sheets}
            onChange={(e) => setSheets(Math.max(1, Number(e.target.value) || 1))}
            className={inputClass}
          />
        </label>

        <button
          type="submit"
          className="w-full min-h-12 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors"
        >
          Submit rink
        </button>
      </form>
    </SheetShell>
  );
}

export function LegalModal({ contained, onClose }) {
  return (
    <SheetShell
      title="Affiliate Disclosure, Terms & Privacy"
      subtitle="MyRinkRankings"
      contained={contained}
      onClose={onClose}
    >
      <div className="space-y-3 text-sm text-[var(--text-body)] leading-relaxed">
        <p>
          Rankings and live arena updates are crowdsourced by travel hockey families.
          Hours, sharpening availability, and ice schedules can change without notice.
        </p>
        <p>
          Some partner links (such as streaming codes, backup gear, or nearby hotels) may
          earn a small commission at no extra cost to you. Partner status never changes a
          rink&apos;s score or ranking.
        </p>
        <p>
          Rink owners or partners can reach us at{' '}
          <a
            href="mailto:myrinkrankings@gmail.com"
            className="font-semibold text-[var(--accent-text)] hover:underline"
          >
            myrinkrankings@gmail.com
          </a>
          .
        </p>
      </div>
    </SheetShell>
  );
}