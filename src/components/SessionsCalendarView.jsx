import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  LocateFixed,
  MoreHorizontal,
  Share2,
} from 'lucide-react';
import {
  buildUpcomingDays,
  downloadSessionIcs,
  formatLastRefreshed,
  getFutureDateStr,
} from '../lib/rinkData.js';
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

function daysFromToday(dateIso) {
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(`${dateIso}T00:00:00`).getTime();
  return Math.round((target - todayMid) / 86400000);
}

export function SessionsCalendarView({
  phonePreview = false,
  rinks,
  sessions,
  scanningGps = false,
  hasGpsLock = false,
  onRequestLocation,
  onSelectRink,
  onReportSessionIssue,
  onNotify,
}) {
  const days = useMemo(() => buildUpcomingDays(30), []);
  const maxDateIso = useMemo(() => getFutureDateStr(90), []);
  const initialDayIso = useMemo(() => {
    const firstWithSessions = days.find((d) => sessions.some((s) => s.date_iso === d.iso));
    return firstWithSessions?.iso ?? days[0].iso;
  }, [days, sessions]);

  const [selectedDayIso, setSelectedDayIso] = useState(initialDayIso);
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [selectedState, setSelectedState] = useState('ALL');
  const [sortByNearest, setSortByNearest] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const scrollerRef = useRef(null);
  const dateInputRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    const handleClick = () => setOpenMenuId(null);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('click', handleClick);
    };
  }, [openMenuId]);

  const rinkMap = useMemo(() => new Map(rinks.map((r) => [String(r.id), r])), [rinks]);
  const lastUpdatedLabel = useMemo(() => formatLastRefreshed(sessions), [sessions]);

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

  const isFarOut = daysFromToday(selectedDayIso) > 30;
  const isToday = selectedDayIso === days[0].iso;

  const daySessions = useMemo(() => {
    const filtered = sessions
      .filter((s) => s.date_iso === selectedDayIso)
      .filter((s) => sessionFilter === 'ALL' || classifySession(s) === sessionFilter)
      .filter((s) => selectedState === 'ALL' || rinkMap.get(s.rink_id)?.state === selectedState);
    return filtered.sort((a, b) => {
      if (sortByNearest) {
        const ra = rinkMap.get(String(a.rink_id));
        const rb = rinkMap.get(String(b.rink_id));
        const da = Number.isFinite(ra?.distance_miles) ? ra.distance_miles : 9999;
        const db = Number.isFinite(rb?.distance_miles) ? rb.distance_miles : 9999;
        if (da !== db) return da - db;
      }
      return (a.slot_hour || '').localeCompare(b.slot_hour || '');
    });
  }, [sessions, selectedDayIso, sessionFilter, selectedState, sortByNearest, rinkMap]);

  const nextAvailableIso = useMemo(() => {
    if (daySessions.length > 0) return null;
    const future = sessions
      .filter((s) => s.date_iso > selectedDayIso)
      .filter((s) => sessionFilter === 'ALL' || classifySession(s) === sessionFilter)
      .sort((a, b) => a.date_iso.localeCompare(b.date_iso));
    return future[0]?.date_iso || null;
  }, [daySessions.length, sessions, selectedDayIso, sessionFilter]);

  const handleToggleNearest = () => {
    if (sortByNearest) {
      setSortByNearest(false);
      return;
    }
    setSortByNearest(true);
    if (!hasGpsLock && onRequestLocation) {
      onRequestLocation();
    }
  };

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

  const handleAddToCalendar = (session, rink) => {
    setOpenMenuId(null);
    const ok = downloadSessionIcs(session, rink);
    if (onNotify) {
      onNotify(ok ? `Added ${rink.name} session to calendar` : 'Could not build calendar file');
    }
  };

  const handleShareSession = async (session, rink) => {
    setOpenMenuId(null);
    const title = session.raw_title || session.title;
    const when = `${session.date_iso} · ${session.start_time}${session.end_time ? `–${session.end_time}` : ''}`;
    const text = `${rink.name}: ${title} (${when})`;
    const url = session.booking_url || window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${rink.name} — ${title}`, text, url });
        return;
      } catch {}
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
    }
    if (onNotify) onNotify('Copied session details');
  };

  const handleReportIssue = (session, rink) => {
    setOpenMenuId(null);
    if (onReportSessionIssue) {
      onReportSessionIssue(rink, session);
    }
  };

  const sessionStates = useMemo(() => {
    const st = new Set();
    for (const s of sessions) {
      const r = rinkMap.get(s.rink_id);
      if (r?.state) st.add(r.state);
    }
    return [...st].sort((a, b) => a.localeCompare(b));
  }, [sessions, rinkMap]);

  const filterTabs = [
    { id: 'ALL', label: 'All' },
    { id: 'STICK_PUCK', label: 'Stick & Puck' },
    { id: 'OPEN_HOCKEY', label: 'Open Hockey' },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-ink)] whitespace-nowrap">
              Drop-In Ice
            </h1>
            <button
              type="button"
              onClick={handleToggleNearest}
              aria-pressed={sortByNearest}
              className={`h-9 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                sortByNearest
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50'
              }`}
            >
              <LocateFixed className={`w-3.5 h-3.5 ${scanningGps ? 'animate-pulse' : ''}`} />
              <span>{sortByNearest ? 'Nearest' : 'Near me'}</span>
            </button>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Daily Stick &amp; Puck and Open Hockey
          </p>
          {lastUpdatedLabel && (
            <p className="text-xs text-[var(--text-muted)]">
              Last updated {lastUpdatedLabel}
            </p>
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
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => scrollDays(-1)}
              aria-label="Scroll to earlier dates"
              className="min-h-8 min-w-8 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-xs sm:text-base font-bold text-[var(--text-ink)] px-1 sm:px-1.5 text-center whitespace-nowrap">
              {phonePreview ? (
                <span>{activeDay.monthLabel.replace(/([A-Za-z]{3})[a-z]*/, '$1')}</span>
              ) : (
                <>
                  <span className="md:hidden">{activeDay.monthLabel.replace(/([A-Za-z]{3})[a-z]*/, '$1')}</span>
                  <span className="hidden md:inline">{activeDay.monthLabel}</span>
                </>
              )}
            </h2>
            <button
              type="button"
              onClick={() => scrollDays(1)}
              aria-label="Scroll to later dates"
              className="min-h-8 min-w-8 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isToday && (
              <button
                type="button"
                onClick={jumpToToday}
                className="min-h-8 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold whitespace-nowrap hover:opacity-90 transition-opacity"
              >
                Today
              </button>
            )}
            {sessionStates.length > 0 && (
              <div
                className={`relative h-8 ${selectedState !== 'ALL' ? 'px-2.5' : 'px-3'} rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  selectedState !== 'ALL'
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50'
                }`}
              >
                <span className="pointer-events-none">
                  {selectedState === 'ALL' ? 'All states' : selectedState}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 pointer-events-none opacity-80" />
                <select
                  aria-label="Filter drop-in sessions by state"
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  <option value="ALL">All states</option>
                  {sessionStates.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={openDatePicker}
                aria-label="Pick a date up to 90 days out"
                title="Pick date"
                className={`min-h-8 ${!isToday ? 'min-w-8 px-0' : 'px-2.5 gap-1.5'} rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--accent-text)] hover:border-[var(--accent)]/50 text-xs font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap`}
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                {isToday && <span>Pick date</span>}
              </button>
              <input
                ref={dateInputRef}
                type="date"
                min={days[0].iso}
                max={maxDateIso}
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

        {isFarOut && (
          <p className="text-xs text-[var(--text-muted)] px-1">
            Dates 30+ days out can shift—confirm with the rink before heading out.
          </p>
        )}
      </div>

      <div>
        {daySessions.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-12 px-6 text-center space-y-3">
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
              Scroll the date strip or use Pick date to browse up to 90 days ahead.
            </p>
            {nextAvailableIso && (
              <button
                type="button"
                onClick={() => setSelectedDayIso(nextAvailableIso)}
                className="min-h-9 px-4 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Jump to next available ({new Date(`${nextAvailableIso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {daySessions.map((session) => {
              const rink = rinkMap.get(String(session.rink_id));
              if (!rink) return null;
              const isDirectBook = session.booking_label === 'Book';
              const hasVerifiedLink = Boolean(session.booking_label && session.booking_url);
              const displayTitle = session.raw_title || session.title;
              const startTxt = (session.start_time || '').replace(/\s+/g, '');
              const endTxt = (session.end_time || '').replace(/\s+/g, '');
              const menuOpen = openMenuId === session.id;
              const distLabel =
                sortByNearest && hasGpsLock && Number.isFinite(rink.distance_miles)
                  ? `${rink.distance_miles.toFixed(1)} mi`
                  : '';

              return (
                <div key={session.id} className="flex items-start gap-2">
                  <div className="w-[54px] shrink-0 text-right pt-2.5 leading-tight">
                    <div className="font-mono tabular-nums text-[11px] font-semibold text-[var(--text-ink)] whitespace-nowrap">
                      {startTxt || 'TBD'}
                    </div>
                    {endTxt && (
                      <div className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] whitespace-nowrap mt-0.5">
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
                    className={`relative flex-1 min-w-0 flex items-center gap-2.5 rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 ${distLabel ? 'py-1.5' : 'py-2.5'} hover:border-[var(--accent)]/50 transition-colors cursor-pointer`}
                  >
                    <RinkThumbnail
                      rink={rink}
                      size="sm"
                      className="w-10 h-10 rounded-xl shrink-0"
                    />

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <p className="text-[13px] font-bold text-[var(--text-ink)] truncate leading-tight">
                          {rink.name}
                        </p>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            aria-label="More session actions"
                            aria-expanded={menuOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((cur) => (cur === session.id ? null : session.id));
                            }}
                            className="h-6 w-7 -mr-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-7 z-30 w-44 rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] shadow-xl p-1.5 space-y-0.5"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleAddToCalendar(session, rink)}
                                className="w-full min-h-9 px-2.5 rounded-xl text-left text-xs font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-2 transition-colors"
                              >
                                <CalendarPlus className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                                <span>Add to calendar</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleShareSession(session, rink)}
                                className="w-full min-h-9 px-2.5 rounded-xl text-left text-xs font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-2 transition-colors"
                              >
                                <Share2 className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                                <span>Share session</span>
                              </button>
                              {onReportSessionIssue && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleReportIssue(session, rink)}
                                  className="w-full min-h-9 px-2.5 rounded-xl text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-2 transition-colors"
                                >
                                  <Flag className="w-3.5 h-3.5 shrink-0" />
                                  <span>Report issue</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {distLabel && (
                        <p className="font-mono tabular-nums font-medium text-[11px] leading-none text-[var(--accent-text)]">
                          {distLabel}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <p className="text-xs text-[var(--text-muted)] truncate leading-tight min-w-0">
                          <span>{displayTitle}</span>
                          {session.age_tier && <span> · {session.age_tier}</span>}
                          {session.availability_status === 'full' && (
                            <span className="ml-1 font-semibold text-rose-600 dark:text-rose-400">
                              · Full
                            </span>
                          )}
                          {session.availability_status === 'waitlist' && (
                            <span className="ml-1 font-semibold text-amber-600 dark:text-amber-400">
                              · Waitlist
                            </span>
                          )}
                          {session.availability_status === 'check_rink' && (
                            <span className="ml-1 font-semibold text-amber-600 dark:text-amber-400">
                              · Check rink
                            </span>
                          )}
                        </p>

                        {hasVerifiedLink && (
                          <a
                            href={session.booking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={`min-h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap ${
                              isDirectBook
                                ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)]'
                                : 'bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] text-[var(--text-ink)] hover:text-[var(--accent-text)] border border-[var(--border-line)]'
                            }`}
                          >
                            <span>{session.booking_label}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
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