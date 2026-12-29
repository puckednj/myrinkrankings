import { useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { buildUpcomingDays } from '../lib/rinkData.js';
import { RinkThumbnail } from './RinkThumbnail.jsx';

function classifySession(s) {
  const text = `${s.session_type || ''} ${s.raw_title || s.title || ''}`;
  if (/stick|puck|training|skill|shoot/i.test(text)) {
    return 'STICK_PUCK';
  }
  if (/open\s*hockey|shinny|rat|pickup|game|hockey/i.test(text)) {
    return 'OPEN_HOCKEY';
  }
  return s.intent === 'game' ? 'OPEN_HOCKEY' : 'STICK_PUCK';
}

export function SessionsCalendarView({ rinks, sessions, onSelectRink }) {
  const days = useMemo(() => buildUpcomingDays(14), []);
  const initialDayIso = useMemo(() => {
    const firstWithSessions = days.find((d) => sessions.some((s) => s.date_iso === d.iso));
    return firstWithSessions?.iso ?? days[0].iso;
  }, [days, sessions]);
  const [selectedDayIso, setSelectedDayIso] = useState(initialDayIso);
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const scrollerRef = useRef(null);
  const dateInputRef = useRef(null);

  const rinkMap = useMemo(() => new Map(rinks.map((r) => [String(r.id), r])), [rinks]);

  const activeDay = days.find((d) => d.iso === selectedDayIso) ?? {
    iso: selectedDayIso,
    weekday: new Date(`${selectedDayIso}T12:00:00`).toLocaleDateString('en-US', {
      weekday: 'short',
    }),
    dayNum: String(new Date(`${selectedDayIso}T12:00:00`).getDate()),
    monthLabel: new Date(`${selectedDayIso}T12:00:00`).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    }),
  };

  const daySessions = useMemo(() => {
    return sessions
      .filter((s) => s.date_iso === selectedDayIso)
      .filter((s) => sessionFilter === 'ALL' || classifySession(s) === sessionFilter)
      .sort((a, b) => (a.slot_hour || '').localeCompare(b.slot_hour || ''));
  }, [sessions, selectedDayIso, sessionFilter]);

  const scrollDays = (direction) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({
      left: direction * 260,
      behavior: 'smooth',
    });
  };

  const jumpToToday = () => {
    setSelectedDayIso(days[0].iso);
    scrollerRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  };

  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      input.showPicker();
    } else {
      input.click();
    }
  };

  const filterTabs = [
    { id: 'ALL', label: 'All' },
    { id: 'STICK_PUCK', label: 'Stick & Puck' },
    { id: 'OPEN_HOCKEY', label: 'Open Hockey' },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-ink)]">
              Drop-In Ice
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">
              Daily Stick &amp; Puck and Open Hockey schedule
            </p>
          </div>
          {selectedDayIso !== days[0].iso && (
            <button
              type="button"
              onClick={jumpToToday}
              className="min-h-9 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              Today
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter session category"
          className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-line)] w-full max-w-sm"
        >
          {filterTabs.map((tab) => {
            const active = sessionFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSessionFilter(tab.id)}
                className={`min-h-10 rounded-full text-xs font-semibold transition-colors whitespace-nowrap px-2 ${
                  active
                    ? 'bg-[var(--pill-active-bg)] text-[var(--pill-active-text)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollDays(-1)}
              aria-label="Scroll to earlier dates"
              className="min-h-9 min-w-9 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-sm sm:text-base font-bold text-[var(--text-ink)] px-2 min-w-[132px] text-center">
              {activeDay.monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => scrollDays(1)}
              aria-label="Scroll to later dates"
              className="min-h-9 min-w-9 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={openDatePicker}
              aria-label="Jump to any date"
              title="Pick a date"
              className="min-h-9 px-3 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--accent-text)] hover:border-[var(--accent)]/50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Pick date</span>
            </button>
            <input
              ref={dateInputRef}
              type="date"
              value={selectedDayIso}
              onChange={(e) => {
                if (e.target.value) setSelectedDayIso(e.target.value);
              }}
              aria-hidden="true"
              tabIndex={-1}
              className="sr-only"
            />
          </div>
        </div>

        <div
          ref={scrollerRef}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 scroll-smooth -mx-1 px-1"
        >
          {days.map((day) => {
            const isSelected = day.iso === selectedDayIso;
            return (
              <button
                key={day.iso}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedDayIso(day.iso)}
                className={`w-[50px] h-[64px] shrink-0 rounded-full flex flex-col items-center justify-center gap-0.5 border transition-colors ${
                  isSelected
                    ? 'bg-[var(--pill-active-bg)] border-[var(--pill-active-bg)] text-[var(--pill-active-text)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-ink)] hover:border-[var(--accent)]/50'
                }`}
              >
                <span className="font-mono tabular-nums text-sm font-bold leading-none">
                  {day.dayNum}
                </span>
                <span
                  className={`text-[11px] font-medium leading-none mt-0.5 ${
                    isSelected ? 'opacity-80' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {day.weekday}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        {daySessions.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-12 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--text-ink)]">
              No{' '}
              {sessionFilter === 'ALL'
                ? 'drop-in sessions'
                : sessionFilter === 'STICK_PUCK'
                ? 'Stick & Puck'
                : 'Open Hockey'}{' '}
              listed for {activeDay.weekday} {activeDay.dayNum}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Scroll the date strip above or pick another day within the next 14 days.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {daySessions.map((session) => {
              const rink = rinkMap.get(String(session.rink_id));
              if (!rink) return null;
              const isDirectBook = session.booking_label === 'Book';
              const displayTitle = session.raw_title || session.title;
              const startTxt = (session.start_time || '').replace(/\s+/g, '');
              const endTxt = (session.end_time || '').replace(/\s+/g, '');

              return (
                <div key={session.id} className="flex items-start gap-2.5">
                  <div className="w-[62px] shrink-0 text-right pt-2 leading-tight">
                    <div className="font-mono tabular-nums text-[12px] font-semibold text-[var(--text-ink)] whitespace-nowrap">
                      {startTxt || 'TBD'}
                    </div>
                    {endTxt && (
                      <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] whitespace-nowrap mt-0.5">
                        {endTxt}
                      </div>
                    )}
                  </div>

                  <div
                    onClick={() => onSelectRink(rink)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRink(rink);
                      }
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 py-2.5 hover:border-[var(--accent)]/50 transition-colors cursor-pointer active:scale-[0.99]"
                  >
                    <RinkThumbnail
                      rink={rink}
                      size="sm"
                      className="w-10 h-10 rounded-xl shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-ink)] truncate leading-snug">
                        {rink.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate leading-snug mt-0.5">
                        <span>{displayTitle}</span>
                        {session.age_tier && <span> · {session.age_tier}</span>}
                        {session.availability_status === 'full' && (
                          <span className="ml-1.5 font-semibold text-rose-600 dark:text-rose-400">
                            · Full
                          </span>
                        )}
                        {session.availability_status === 'waitlist' && (
                          <span className="ml-1.5 font-semibold text-amber-600 dark:text-amber-400">
                            · Waitlist
                          </span>
                        )}
                        {session.availability_status === 'check_rink' && (
                          <span className="ml-1.5 font-semibold text-amber-600 dark:text-amber-400">
                            · Check rink
                          </span>
                        )}
                      </p>
                    </div>

                    {session.booking_url && (
                      <a
                        href={session.booking_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={`min-h-8 px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap ${
                          isDirectBook
                            ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)]'
                            : 'bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] text-[var(--text-ink)] hover:text-[var(--accent-text)] border border-[var(--border-line)]'
                        }`}
                      >
                        <span>{session.booking_label || 'Calendar'}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}