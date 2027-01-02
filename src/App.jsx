import { useCallback, useEffect, useMemo, useState , useRef } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Flag,
  Heart,
  Home,
  Layers,
  LocateFixed,
  Lock,
  Mail,
  Monitor,
  Moon,
  Plus,
  Radio,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Tv,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import { supabase } from './supabaseClient.js';
import {
  ACTIVE_STREAMING_PROVIDERS,
  fetchLiveAppData,
  formatSheets,
  formatTimeAgo,
  haversineMiles,
  uploadRinkExteriorPhoto,
} from './lib/rinkData.js';
import { CompactRinkRow, FeaturedRinkCard } from './components/RinkCard.jsx';
import { RinkDetailView } from './components/RinkDetailView.jsx';
import { SessionsCalendarView } from './components/SessionsCalendarView.jsx';
import { RinkThumbnail } from './components/RinkThumbnail.jsx';
import { BrandLogo } from './components/BrandLogo.jsx';
import { FeaturedCardDeck } from './components/FeaturedCardDeck.jsx';
import {
  AddRinkModal,
  HoursModal,
  LegalModal,
  NavPickerModal,
  ReportUpdateSheet,
} from './components/Modals.jsx';
import { AdminConsoleModal } from './components/AdminConsoleModal.jsx';
import {
  applyRinkFilters,
  countActiveFilters,
  DEFAULT_FILTERS,
  FiltersSheet,
  getActiveFilterChips,
  sameSet,
} from './components/FiltersSheet.jsx';

const STORAGE_THEME = 'mrr_v2_theme';
const STORAGE_WATCHED = 'mrr_v2_watched';
const STORAGE_VOTES = 'mrr_v2_votes';
const STORAGE_AUTODETECT = 'mrr_v2_autodetect';
const CA_PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'];
const ADMIN_PIN = import.meta.env.VITE_ADMIN_PIN || '2026';

export default function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_THEME) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(STORAGE_THEME, dark ? 'dark' : 'light');
    } catch {}
  }, [dark]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [rinks, setRinks] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [pendingSubmissions, setPendingSubmissions] = useState([]);
  const [activeTab, setActiveTab] = useState('HOME');
  const [phonePreview, setPhonePreview] = useState(false);

  const [refCoords, setRefCoords] = useState({ lat: 40.9644198, lng: -74.2281149 });
  const [detectedRinkId, setDetectedRinkId] = useState(null);
  const [autoDetectEnabled, setAutoDetectEnabled] = useState(() => {
    try { return localStorage.getItem(STORAGE_AUTODETECT) === 'true'; } catch { return false; }
  });
  const [autoDetectNote, setAutoDetectNote] = useState(null);
  const searchInputRef = useRef(null);
  const [scanningGps, setScanningGps] = useState(false);
  const [hasGpsLock, setHasGpsLock] = useState(false);

  const [watchedIds, setWatchedIds] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_WATCHED);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  const [conditionVotes, setConditionVotes] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_VOTES);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);
  const [reportSort, setReportSort] = useState('NEWEST');

  const [selectedRinkId, setSelectedRinkId] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('rink');
      return q ? String(q) : null;
    } catch {
      return null;
    }
  });
  const [reportRink, setReportRink] = useState(null);
  const [hoursTarget, setHoursTarget] = useState(null);
  const [navTarget, setNavTarget] = useState(null);
  const [showAddRink, setShowAddRink] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadData = useCallback(async (latOverride, lngOverride) => {
    setErrorMsg('');
    const lat = latOverride ?? refCoords.lat;
    const lng = lngOverride ?? refCoords.lng;
    try {
      const [liveData, pendingRes] = await Promise.all([
        fetchLiveAppData(supabase, lat, lng),
        supabase
          .from('pending_rinks')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);
      const loadedRinks = (liveData.rinks || []).map((r) => ({ ...r, id: String(r.id) }));
      const loadedAlerts = (liveData.alerts || []).map((a) => ({
        ...a,
        id: String(a.id),
        rink_id: String(a.rink_id),
      }));
      const loadedSessions = (liveData.sessions || []).map((s) => ({
        ...s,
        id: String(s.id),
        rink_id: String(s.rink_id),
      }));

      setRinks(loadedRinks);
      setAlerts(loadedAlerts);
      setSessions(loadedSessions);
      if (!pendingRes.error && Array.isArray(pendingRes.data)) {
        setPendingSubmissions(pendingRes.data.map((p) => ({ ...p, id: String(p.id) })));
      }
      setDetectedRinkId((cur) => {
        if (cur && loadedRinks.some((r) => r.id === String(cur))) return String(cur);
        return null;
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not load live rink data.');
    } finally {
      setLoading(false);
    }
  }, [refCoords.lat, refCoords.lng]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const closureFlags = useMemo(() => {
    const rinkMap = new Map(rinks.map((r) => [r.id, r]));
    return alerts
      .filter((a) => a.category === 'Permanent Closure')
      .map((a) => {
        const target = rinkMap.get(a.rink_id);
        return {
          id: a.id,
          rink_id: a.rink_id,
          rink_name: target?.name || 'Rink',
          city: target?.city || '',
          state: target?.state || '',
          reason: a.message || 'Reported permanently closed',
          flagged_at: a.created_at,
        };
      });
  }, [alerts, rinks]);

  const visibleAlerts = useMemo(
    () => alerts.filter((a) => a.category !== 'Permanent Closure'),
    [alerts]
  );

  const detectedRink = useMemo(
    () => rinks.find((r) => r.id === String(detectedRinkId)) ?? null,
    [rinks, detectedRinkId]
  );

  const selectedRink = useMemo(
    () => rinks.find((r) => r.id === String(selectedRinkId)) ?? null,
    [rinks, selectedRinkId]
  );

  const AUTO_DETECT_RADIUS_MILES = 0.25;

  const runLiveGps = ({ detectOnSite = false, sortNearest = false, silent = false } = {}) => {
    if (!navigator.geolocation) {
      const msg = 'Location services unavailable on this device';
      if (detectOnSite && !silent) setAutoDetectNote(msg);
        if (!silent) notify(msg);
      return;
    }
    setScanningGps(true);
    if (detectOnSite) setAutoDetectNote(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const userLat = pos.coords.latitude;
        const userLng = pos.coords.longitude;
        setRefCoords({ lat: userLat, lng: userLng });
        setHasGpsLock(true);
        setRinks((prev) => {
          const recomputed = prev.map((r) => {
            if (Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude))) {
              return {
                ...r,
                distance_miles: haversineMiles(userLat, userLng, Number(r.latitude), Number(r.longitude)),
              };
            }
            return r;
          });
          const closest = [...recomputed].sort(
            (a, b) => (a.distance_miles ?? 9999) - (b.distance_miles ?? 9999)
          )[0];
          const d = closest?.distance_miles ?? 9999;
          if (detectOnSite) {
            setAutoDetectEnabled(true);
            try { localStorage.setItem(STORAGE_AUTODETECT, 'true'); } catch {}
            setAutoDetectNote(null);
          }
          if (closest && d <= AUTO_DETECT_RADIUS_MILES) {
            setDetectedRinkId(closest.id);
            if (!silent) notify(`At ${closest.name} (${d.toFixed(2)} mi)`);
          } else if (detectOnSite) {
            setDetectedRinkId(null);
            if (!silent) notify('Auto-detect enabled');
          } else if (closest && !silent) {
            notify(`Nearest rink: ${closest.name} (${d.toFixed(1)} mi)`);
          }
          return recomputed;
        });
        if (sortNearest) {
          setFilters((prev) => ({ ...prev, sort: 'NEAREST' }));
        }
        setScanningGps(false);
      },
      (err) => {
        setScanningGps(false);
        const msg =
          err?.code === 1
            ? 'Location permission denied. Allow access in browser settings.'
            : err?.code === 3
            ? 'GPS timed out. Try again outside or near a window.'
            : 'Could not get an accurate GPS fix right now.';
        if (detectOnSite) setAutoDetectNote(msg);
        notify(msg);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleAutoDetect = () => runLiveGps({ detectOnSite: true, sortNearest: false });
  const handleNearMe = () => runLiveGps({ detectOnSite: false, sortNearest: true });

  useEffect(() => {
    if (filters.sort === 'NEAREST' && !hasGpsLock && !scanningGps) {
      setFilters((prev) => ({ ...prev, sort: 'SCORE' }));
      handleNearMe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.sort, hasGpsLock]);

  useEffect(() => {
    if (autoDetectEnabled && !hasGpsLock && rinks.length > 0) {
      runLiveGps({ detectOnSite: true, sortNearest: false, silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDetectEnabled, rinks.length]);

  useEffect(() => {
    setVisibleCount(30);
  }, [filters, searchQuery, activeTab]);

  const filteredRinks = useMemo(
    () => applyRinkFilters(rinks, filters, searchQuery),
    [rinks, filters, searchQuery]
  );

  const availableStates = useMemo(() => {
    const counts = new Map();
    for (const r of rinks) {
      if (r.state) counts.set(r.state, (counts.get(r.state) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([st]) => st);
  }, [rinks]);

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const activeFilterChips = useMemo(() => getActiveFilterChips(filters), [filters]);
  const sortByNearest = filters.sort === 'NEAREST';

  const totalSheets = useMemo(
    () => rinks.reduce((acc, r) => acc + (Number(r.sheets) || 1), 0),
    [rinks]
  );

  const featuredRinks = useMemo(() => {
    const withPhotos = rinks.filter((r) => Boolean(r.exterior_image_url));
    if (withPhotos.length <= 8) return withPhotos;
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let seed = 2166136261;
    for (let i = 0; i < key.length; i++) { seed ^= key.charCodeAt(i); seed = Math.imul(seed, 16777619); }
    seed = seed >>> 0;
    const scoreId = (salt, id) => {
      let h = (seed + salt) ^ 0x9e3779b9;
      const s = String(id);
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0) / 0xffffffff;
    };
    const shuffle = (list, salt) => [...list].sort((a, b) => scoreId(salt, a.id) - scoreId(salt, b.id));
    const activeIds = new Set((sessions || []).map((s) => String(s.rink_id)));
    const picked = [];
    const used = new Set();
    const stCount = new Map();
    const tryPick = (pool, cap, maxSt) => {
      let added = 0;
      for (const r of pool) {
        if (picked.length >= 8 || added >= cap) break;
        if (used.has(r.id)) continue;
        if ((stCount.get(r.state) || 0) >= maxSt) continue;
        used.add(r.id);
        stCount.set(r.state, (stCount.get(r.state) || 0) + 1);
        picked.push(r);
        added += 1;
      }
    };
    if (Boolean(hasGpsLock)) {
      const topNearby = [...withPhotos]
        .sort((a, b) => (a.distance_miles ?? 9999) - (b.distance_miles ?? 9999))
        .slice(0, 2)
        .sort((a, b) => (b.live_score || 0) - (a.live_score || 0));
      tryPick(topNearby, 2, 2);
    }
    tryPick(shuffle(withPhotos.filter((r) => activeIds.has(String(r.id))), 17), Boolean(hasGpsLock) ? 2 : 3, 1);
    tryPick(shuffle(withPhotos.filter((r) => (r.sheets || 1) >= 2 && (r.live_score || 0) >= 68), 53), 3, 1);
    tryPick(shuffle(withPhotos.filter((r) => (r.live_score || 0) >= 70), 97), 8 - picked.length, 1);
    if (picked.length < 8) tryPick(shuffle(withPhotos, 131), 8 - picked.length, 99);
    return picked;
  }, [rinks, sessions, hasGpsLock]);

  const topFiveRinks = useMemo(
    () => [...rinks].sort((a, b) => (b.live_score || 0) - (a.live_score || 0)).slice(0, 10),
    [rinks]
  );

  const savedRinks = useMemo(
    () => rinks.filter((r) => watchedIds.includes(r.id)),
    [rinks, watchedIds]
  );

  const sortedAlerts = useMemo(() => {
    return [...visibleAlerts].sort((a, b) => {
      if (reportSort === 'WATCHED') {
        const aw = watchedIds.includes(a.rink_id) ? 1 : 0;
        const bw = watchedIds.includes(b.rink_id) ? 1 : 0;
        if (bw !== aw) return bw - aw;
      }
      if (reportSort === 'ISSUES' && (a.score_impact || 0) !== (b.score_impact || 0)) {
        return (a.score_impact || 0) - (b.score_impact || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [visibleAlerts, reportSort, watchedIds]);

  const handleToggleWatch = (rink) => {
    const id = String(rink.id);
    setWatchedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_WATCHED, JSON.stringify(next));
      } catch {}
      notify(exists ? `Removed ${rink.name}` : `Saved ${rink.name}`);
      return next;
    });
  };

  const handleShare = (rink) => {
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(`${rink.name} — ${rink.live_score}/100 on MyRinkRankings`)
        .catch(() => {});
    }
    notify(`Copied link for ${rink.name}`);
  };

  const handleSubmitReport = async (category, option) => {
    if (!reportRink) return;
    const targetRink = reportRink;
    const impact = Number(option.impact || 0);
    setReportRink(null);
    try {
      const { error: alertErr } = await supabase.from('rink_alerts').insert([
        {
          rink_id: Number(targetRink.id) || targetRink.id,
          category: category.id,
          message: option.label,
          score_impact: impact,
          status: 'active',
        },
      ]);
      if (alertErr) throw alertErr;

      if (impact !== 0) {
        const nextScore = Math.max(0, Math.min(100, Number(targetRink.live_score || 0) + impact));
        const { error: scoreErr } = await supabase
          .from('rinks')
          .update({ live_score: nextScore, updated_at: new Date().toISOString() })
          .eq('id', Number(targetRink.id) || targetRink.id);
        if (scoreErr) throw scoreErr;
      }

      notify(`Posted update for ${targetRink.name}`);
      await loadData();
    } catch (err) {
      notify(`Could not post update: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleResolveAlert = async (alertId) => {
    const target = alerts.find((a) => a.id === String(alertId));
    if (!target) return;
    const rink = rinks.find((r) => r.id === target.rink_id);
    const impact = Number(target.score_impact || 0);
    try {
      const { error: resErr } = await supabase
        .from('rink_alerts')
        .update({ status: 'resolved' })
        .eq('id', Number(alertId) || alertId);
      if (resErr) throw resErr;

      if (rink && impact !== 0) {
        const restored = Math.max(0, Math.min(100, Number(rink.live_score || 0) - impact));
        await supabase
          .from('rinks')
          .update({ live_score: restored, updated_at: new Date().toISOString() })
          .eq('id', Number(rink.id) || rink.id);
      }

      notify('Report cleared');
      await loadData();
    } catch (err) {
      notify(`Could not clear report: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleRateCondition = async (rinkId, stars) => {
    const target = rinks.find((r) => r.id === String(rinkId));
    if (!target) return;
    const prevVote = conditionVotes[rinkId];
    const nextSum = prevVote
      ? Number(target.condition_rating_sum || 0) - prevVote + stars
      : Number(target.condition_rating_sum || 0) + stars;
    const nextCount = prevVote
      ? Number(target.condition_rating_count || 0)
      : Number(target.condition_rating_count || 0) + 1;

    setRinks((prev) =>
      prev.map((r) =>
        r.id === String(rinkId)
          ? { ...r, condition_rating_sum: nextSum, condition_rating_count: nextCount }
          : r
      )
    );
    const nextVotes = { ...conditionVotes, [rinkId]: stars };
    setConditionVotes(nextVotes);
    try {
      localStorage.setItem(STORAGE_VOTES, JSON.stringify(nextVotes));
    } catch {}

    try {
      const { error } = await supabase
        .from('rinks')
        .update({
          condition_rating_sum: nextSum,
          condition_rating_count: nextCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', Number(rinkId) || rinkId);
      if (error) throw error;
      notify(`Rated upkeep ${stars}/5`);
    } catch (err) {
      notify(`Could not save rating: ${err?.message || 'Unknown error'}`);
      await loadData();
    }
  };

  const handleAddRink = async (data) => {
    const detectedCountry = CA_PROVINCES.includes(data.state) ? 'CA' : 'US';
    try {
      const { error } = await supabase.from('pending_rinks').insert([
        {
          name: data.name,
          address: `${data.city}, ${data.state}`,
          city: data.city,
          state: data.state,
          country: detectedCountry,
          sheets: Math.min(12, Math.max(1, Number(data.sheets) || 1)),
          parking_lot_size: 'Standard Lot',
          submitted_notes: '',
        },
      ]);
      if (error) throw error;
      setShowAddRink(false);
      notify(`Submitted ${data.name} for Admin review`);
      await loadData();
    } catch (err) {
      notify(`Could not submit rink: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleApproveSubmission = async (id) => {
    const sub = pendingSubmissions.find((s) => s.id === String(id));
    if (!sub) return;
    const sheetsCount = Math.min(12, Math.max(1, Number(sub.sheets) || 1));
    const country = sub.country || (CA_PROVINCES.includes(sub.state) ? 'CA' : 'US');
    try {
      const { error: insertErr } = await supabase.from('rinks').insert([
        {
          name: sub.name,
          address: sub.address || `${sub.city}, ${sub.state}`,
          city: sub.city,
          state: sub.state || 'NJ',
          country,
          sheets: sheetsCount,
          facility_type: 'Commercial',
          pro_shop_tier: 2,
          pro_shop_status: 'Sharpening & Essentials',
          food_options: 'Standard Rink Snack Bar',
          streaming_provider: 'LiveBarn',
          inside_temp_rating: 'Standard Rink Temp',
          parking_lot_size: sub.parking_lot_size || 'Standard Lot',
          verification_status: 'Verified by Hockey Parents',
          is_active: true,
          status: 'active',
          baseline_score: 75,
          live_score: 75,
          cold_penalty: 0,
          condition_tier: 3,
          condition_rating_sum: 0,
          condition_rating_count: 0,
          amenity_hours: { updated_at: 'Baseline' },
          latitude: sub.latitude ?? null,
          longitude: sub.longitude ?? null,
        },
      ]);
      if (insertErr) throw insertErr;

      await supabase.from('pending_rinks').delete().eq('id', Number(id) || id);
      notify(`Approved ${sub.name} — ready for photo`);
      await loadData();
    } catch (err) {
      notify(`Could not approve rink: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleDismissSubmission = async (id) => {
    try {
      const { error } = await supabase.from('pending_rinks').delete().eq('id', Number(id) || id);
      if (error) throw error;
      notify('Submission dismissed');
      await loadData();
    } catch (err) {
      notify(`Could not dismiss submission: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleFlagClosure = async (rink) => {
    if (closureFlags.some((f) => f.rink_id === String(rink.id))) {
      notify(`${rink.name} is already flagged for review`);
      return;
    }
    try {
      const { error } = await supabase.from('rink_alerts').insert([
        {
          rink_id: Number(rink.id) || rink.id,
          category: 'Permanent Closure',
          message: 'Reported permanently closed',
          score_impact: 0,
          status: 'active',
        },
      ]);
      if (error) throw error;
      notify(`Flagged ${rink.name} for Admin review`);
      await loadData();
    } catch (err) {
      notify(`Could not flag closure: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleReportSessionIssue = async (rink, session) => {
    try {
      const title = session.raw_title || session.title || session.session_type;
      const msg = `Drop-In issue: ${title} (${session.date_iso} ${session.start_time || ''})`.trim();
      const { error } = await supabase.from('rink_alerts').insert([
        {
          rink_id: Number(rink.id) || rink.id,
          category: 'Operations',
          message: msg,
          score_impact: 0,
          status: 'active',
        },
      ]);
      if (error) throw error;
      notify(`Flagged session issue for ${rink.name}`);
      await loadData();
    } catch (err) {
      notify(`Could not report issue: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleConfirmClosure = async (flagId, rinkId) => {
    const target = rinks.find((r) => r.id === String(rinkId));
    try {
      const { error: rErr } = await supabase
        .from('rinks')
        .update({ is_active: false, status: 'closed', updated_at: new Date().toISOString() })
        .eq('id', Number(rinkId) || rinkId);
      if (rErr) throw rErr;

      await supabase
        .from('rink_alerts')
        .update({ status: 'approved_permanent' })
        .eq('id', Number(flagId) || flagId);

      if (selectedRinkId === String(rinkId)) setSelectedRinkId(null);
      if (detectedRinkId === String(rinkId)) setDetectedRinkId(null);
      notify(target ? `Marked ${target.name} closed` : 'Rink marked closed');
      await loadData();
    } catch (err) {
      notify(`Could not close rink: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleDismissClosure = async (flagId) => {
    try {
      const { error } = await supabase
        .from('rink_alerts')
        .update({ status: 'resolved' })
        .eq('id', Number(flagId) || flagId);
      if (error) throw error;
      notify('Closure flag dismissed');
      await loadData();
    } catch (err) {
      notify(`Could not dismiss flag: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleUploadPhoto = async (rinkId, file) => {
    const result = await uploadRinkExteriorPhoto(supabase, rinkId, file);
    const publicUrl = typeof result === 'string' ? result : result?.publicUrl;
    const kbLabel = result?.kbSize ? ` (${result.kbSize} KB)` : '';
    notify(`Uploaded exterior photo${kbLabel}`);
    await loadData();
    return publicUrl;
  };

  const handleSaveRink = async (updated) => {
    const payload = {
      facility_type: updated.facility_type || 'Commercial',
      sheets: Math.min(12, Math.max(1, Number(updated.sheets) || 1)),
      has_mini_rink: Boolean(updated.has_mini_rink),
      pro_shop_tier: Number(updated.pro_shop_tier ?? 0),
      pro_shop_status: updated.pro_shop_status || 'No Pro Shop Available',
      food_options: updated.food_options || 'No Food Available',
      has_bar_restaurant: Boolean(updated.has_bar_restaurant),
      streaming_provider: updated.streaming_provider || 'None',
      inside_temp_rating: updated.inside_temp_rating || 'Standard Temp',
      address: updated.address || '',
      phone: updated.phone?.trim() || null,
      email: updated.email?.trim() || null,
      website: updated.website?.trim() || null,
      amenity_hours: updated.amenity_hours || {},
      exterior_image_url: updated.exterior_image_url?.trim() || null,
      updated_at: new Date().toISOString(),
    };
    try {
      const { error } = await supabase
        .from('rinks')
        .update(payload)
        .eq('id', Number(updated.id) || updated.id);
      if (error) throw error;
      notify(`Saved updates for ${updated.name}`);
      await loadData();
    } catch (err) {
      notify(`Save failed: ${err?.message || 'Unknown error'}`);
      throw err;
    }
  };

  const handleAdminUnlock = (pin) => {
    if (pin === ADMIN_PIN) {
      setAdminUnlocked(true);
      notify('Admin Console unlocked');
      return true;
    }
    return false;
  };

  const navItems = [
    { id: 'HOME', label: 'Home', icon: Home },
    { id: 'EXPLORE', label: 'Explore', icon: Compass },
    { id: 'SESSIONS', label: 'Drop-In', icon: CalendarDays },
    { id: 'REPORTS', label: 'Reports', icon: Radio },
    { id: 'SAVED', label: 'Saved', icon: Heart },
  ];

  const categoryTiles = [
    { id: 'ALL', label: 'All', icon: Compass },
    { id: 'SHOP', label: 'Pro Shop', icon: ShoppingBag },
    { id: 'FOOD', label: 'Food', icon: Utensils },
    { id: 'BAR', label: 'Bar', icon: Wine },
    { id: 'STREAMING', label: 'Streaming', icon: Tv },
    { id: 'MULTI', label: 'Multi', icon: Layers },
  ];

  const isTileActive = (id) => {
    if (id === 'ALL') return activeFilterCount === 0;
    if (id === 'SHOP') return sameSet(filters.proShopTiers, [2, 3]);
    if (id === 'FOOD') return sameSet(filters.foodTiers, ['STANDARD', 'ELEVATED', 'FULL']);
    if (id === 'BAR') return filters.hasBar;
    if (id === 'STREAMING') return sameSet(filters.streaming, ACTIVE_STREAMING_PROVIDERS);
    if (id === 'MULTI') return filters.sheetsMin === '2_PLUS';
    return false;
  };

  const handleToggleTile = (id) => {
    if (activeTab === 'HOME' && id !== 'ALL') {
      setActiveTab('EXPLORE');
    }
    if (id === 'ALL') {
      setFilters((prev) => ({ ...DEFAULT_FILTERS, sort: prev.sort }));
      return;
    }
    if (id === 'SHOP') {
      setFilters((prev) => ({
        ...prev,
        proShopTiers: sameSet(prev.proShopTiers, [2, 3]) ? [] : [2, 3],
      }));
      return;
    }
    if (id === 'FOOD') {
      setFilters((prev) => ({
        ...prev,
        foodTiers: sameSet(prev.foodTiers, ['STANDARD', 'ELEVATED', 'FULL'])
          ? []
          : ['STANDARD', 'ELEVATED', 'FULL'],
      }));
      return;
    }
    if (id === 'BAR') {
      setFilters((prev) => ({ ...prev, hasBar: !prev.hasBar }));
      return;
    }
    if (id === 'STREAMING') {
      setFilters((prev) => ({
        ...prev,
        streaming: sameSet(prev.streaming, ACTIVE_STREAMING_PROVIDERS)
          ? []
          : [...ACTIVE_STREAMING_PROVIDERS],
      }));
      return;
    }
    if (id === 'MULTI') {
      setFilters((prev) => ({
        ...prev,
        sheetsMin: prev.sheetsMin === '2_PLUS' ? 'ANY' : '2_PLUS',
      }));
    }
  };

  const detectedAlert = detectedRink
    ? visibleAlerts.find((a) => a.rink_id === detectedRink.id)
    : undefined;

  const isFiltering =
    activeFilterCount > 0 || searchQuery.trim().length > 0 || filters.sort !== 'SCORE';

  const homeRinks = topFiveRinks;
  const exploreRinks = filteredRinks.slice(0, visibleCount);
  const homeHasMore = false;
  const exploreHasMore = filteredRinks.length > visibleCount;

  const renderSearchAndFilters = (showNearMe = true) => (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (activeTab === 'HOME' && next.trim().length > 0) {
                  setActiveTab('EXPLORE');
                  requestAnimationFrame(() => searchInputRef.current?.focus());
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && activeTab === 'HOME') {
                  setActiveTab('EXPLORE');
                  requestAnimationFrame(() => searchInputRef.current?.focus());
                }
              }}
              placeholder="Search rinks or cities"
              className="w-full min-h-12 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] pl-11 pr-4 text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
          {showNearMe && (
          <button
            type="button"
            onClick={() => {
              if (sortByNearest) {
                setFilters((prev) => ({ ...prev, sort: 'SCORE' }));
              } else if (hasGpsLock) {
                setFilters((prev) => ({ ...prev, sort: 'NEAREST' }));
              } else {
                handleNearMe();
              }
            }}
            disabled={scanningGps}
            aria-pressed={sortByNearest}
            className={`min-h-12 px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              sortByNearest
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:text-[var(--text-ink)]'
            }`}
          >
            <LocateFixed className={`w-4 h-4 ${scanningGps ? 'animate-pulse' : ''}`} />
            <span>{scanningGps && !sortByNearest ? 'Locating...' : sortByNearest ? 'Nearest' : 'Near me'}</span>
          </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pl-4 pr-1">
          <p className="text-xs text-[var(--text-muted)] leading-none whitespace-nowrap shrink-0">
            <span className="font-mono tabular-nums font-semibold text-[var(--text-body)]">
              {rinks.length}
            </span>{' '}
            {rinks.length === 1 ? 'rink' : 'rinks'}
            <span aria-hidden="true" className="mx-1.5 opacity-60">
              ·
            </span>
            <span className="font-mono tabular-nums font-semibold text-[var(--text-body)]">
              {totalSheets}
            </span>{' '}
            {totalSheets === 1 ? 'sheet' : 'sheets'}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            {availableStates.length > 0 && (
              <div
                className={`relative h-9 ${filters.states.length === 1 ? 'px-2.5' : 'px-2.5'} rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  filters.states.length > 0
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50'
                }`}
              >
                <span className="pointer-events-none">
                  {filters.states.length === 0 ? 'All states' : filters.states.length === 1 ? filters.states[0] : `${filters.states.length} states`}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 pointer-events-none opacity-80" />
                <select
                  aria-label="Filter rinks by state"
                  value={filters.states.length === 1 ? filters.states[0] : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    setFilters((prev) => ({ ...prev, states: v ? [v] : [] }));
                    if (activeTab === 'HOME' && v) setActiveTab('EXPLORE');
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  <option value="">All states</option>
                  {availableStates.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            )}
            <button
            type="button"
            onClick={() => setShowFilters(true)}
            className={`h-9 px-2.5 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeFilterCount > 0
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-bold leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        {categoryTiles.map((tile) => {
          const active = isTileActive(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleToggleTile(tile.id)}
              aria-pressed={active}
              className={`${
                phonePreview ? 'w-[72px] h-[72px]' : 'w-[72px] h-[72px] sm:w-[82px] sm:h-[78px]'
              } shrink-0 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-colors ${
                active
                  ? 'bg-[var(--pill-active-bg)] border-[var(--pill-active-bg)] text-[var(--pill-active-text)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-line)] text-[var(--text-body)] hover:border-[var(--accent)]/50'
              }`}
            >
              <tile.icon className="w-5 h-5" />
              <span className="text-xs font-semibold leading-none whitespace-nowrap">
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>

      {showNearMe && activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeFilterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilters(chip.onRemove)}
              className="min-h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-85 transition-opacity"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="min-h-7 px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] underline underline-offset-4 transition-colors"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );

  const isPoppingRef = useRef(false);
  const topModalOpen = Boolean(
    showFilters || showAdmin || showLegal || showAddRink || navTarget || hoursTarget || reportRink
  );

  useEffect(() => {
    const onPopState = () => {
      isPoppingRef.current = true;
      if (reportRink) setReportRink(null);
      else if (hoursTarget) setHoursTarget(null);
      else if (navTarget) setNavTarget(null);
      else if (showAddRink) setShowAddRink(false);
      else if (showLegal) setShowLegal(false);
      else if (showAdmin) setShowAdmin(false);
      else if (showFilters) setShowFilters(false);
      else if (selectedRinkId) setSelectedRinkId(null);
      window.setTimeout(() => {
        isPoppingRef.current = false;
      }, 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [reportRink, hoursTarget, navTarget, showAddRink, showLegal, showAdmin, showFilters, selectedRinkId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isPoppingRef.current) return;
    const url = new URL(window.location.href);
    const curParam = url.searchParams.get('rink');
    if (selectedRinkId) {
      if (curParam !== String(selectedRinkId)) {
        url.searchParams.set('rink', String(selectedRinkId));
        window.history.pushState({ mrrModal: 'rink', rinkId: String(selectedRinkId) }, '', url.toString());
      }
    } else if (curParam) {
      if (window.history.state?.mrrModal === 'rink') {
        window.history.back();
      } else {
        url.searchParams.delete('rink');
        window.history.replaceState(null, '', url.toString());
      }
    }
  }, [selectedRinkId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isPoppingRef.current) return;
    if (topModalOpen && window.history.state?.mrrModal !== 'overlay') {
      window.history.pushState({ mrrModal: 'overlay' }, '', window.location.href);
    } else if (!topModalOpen && window.history.state?.mrrModal === 'overlay') {
      window.history.back();
    }
  }, [topModalOpen]);

  const pendingAdminCount = pendingSubmissions.length + closureFlags.length;

  const renderFooterLinks = (compact = false) => (
    <div
      className={`text-center space-y-2.5 ${
        compact ? 'pt-4 pb-2 border-t border-[var(--border-hairline)]' : ''
      }`}
    >
      <p className="text-xs font-semibold text-[var(--text-ink)]">
        MyRinkRankings — Built by Travel Hockey Parents
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
        <a
          href="mailto:myrinkrankings@gmail.com"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-text)] hover:underline"
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span>Rink Owner / Partner Contact</span>
        </a>
        <button
          type="button"
          onClick={() => setShowLegal(true)}
          className="text-[var(--text-muted)] hover:text-[var(--text-ink)] underline decoration-[var(--border-line)] underline-offset-4 transition-colors"
        >
          Affiliate Disclosure, Terms &amp; Privacy
        </button>
      </div>
      <div>
        <button
          type="button"
          onClick={() => setShowAdmin(true)}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors"
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Admin</span>
          {pendingAdminCount > 0 && (
            <span className="font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-[10px] font-bold leading-none">
              {pendingAdminCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen transition-colors duration-150 ${
        phonePreview
          ? 'bg-slate-200 dark:bg-slate-950 md:py-6 md:px-4 flex flex-col items-center'
          : 'bg-[var(--bg-canvas)] flex flex-col'
      }`}
    >
      {phonePreview && (
        <div className="hidden md:flex items-center justify-between w-full max-w-[390px] mb-3 px-1">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Mobile preview (390px)
          </span>
          <button
            type="button"
            onClick={() => setPhonePreview(false)}
            className="min-h-8 px-3 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Exit phone view</span>
          </button>
        </div>
      )}

      <div
        className={`w-full flex flex-col bg-[var(--bg-canvas)] text-[var(--text-ink)] transition-colors duration-150 ${
          phonePreview
            ? 'md:w-[390px] md:h-[820px] md:rounded-[36px] md:border md:border-slate-300 md:dark:border-slate-800 md:shadow-2xl md:overflow-hidden relative flex-none'
            : 'min-h-screen flex-1'
        }`}
      >
        <div className={`flex-1 flex flex-col ${phonePreview ? 'md:overflow-y-auto no-scrollbar' : ''}`}>
          <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-line)] bg-[var(--bg-canvas)]/92 backdrop-blur-md shrink-0">
            <div className={`max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-3 ${phonePreview ? '' : 'sm:px-6'}`}>
              <BrandLogo onClick={() => setActiveTab('HOME')} />

              {!phonePreview && (
                <nav
                  aria-label="Primary navigation"
                  className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-body)]"
                >
                  {navItems.map((item) => {
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`transition-colors whitespace-nowrap shrink-0 hover:text-[var(--text-ink)] ${
                          active
                            ? 'text-[var(--text-ink)] underline underline-offset-8 decoration-2 decoration-[var(--accent)]'
                            : ''
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              )}

              <div className="flex items-center gap-2 shrink-0">
                {!phonePreview && (
                  <button
                    type="button"
                    onClick={() => setPhonePreview(true)}
                    title="Preview mobile layout & bottom nav"
                    className="hidden md:inline-flex min-h-10 px-3 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--accent-text)] hover:border-[var(--accent)]/50 items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Phone view</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDark((d) => !d)}
                  aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                  title={dark ? 'Light mode' : 'Dark mode'}
                  className="min-h-10 min-w-10 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors"
                >
                  {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddRink(true)}
                  aria-label="Add rink"
                  title="Add rink"
                  className={
                    phonePreview
                      ? 'min-h-10 min-w-10 rounded-full bg-[var(--pill-active-bg)] text-[var(--pill-active-text)] flex items-center justify-center shrink-0 transition-opacity hover:opacity-90'
                      : 'min-h-10 min-w-10 sm:px-4 rounded-full bg-[var(--pill-active-bg)] text-[var(--pill-active-text)] text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-opacity hover:opacity-90'
                  }
                >
                  <Plus className="w-4 h-4" />
                  {!phonePreview && <span className="hidden sm:inline">Add Rink</span>}
                </button>
              </div>
            </div>
          </header>

          <main className={`flex-1 w-full max-w-6xl mx-auto px-4 pt-5 pb-32 ${phonePreview ? '' : 'sm:px-6 md:pb-12'}`}>
            {loading ? (
              <div className="py-24 text-center space-y-3">
                <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin mx-auto" />
                <p className="text-sm font-medium text-[var(--text-muted)]">Loading live rinks…</p>
              </div>
            ) : errorMsg ? (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 text-center space-y-3 max-w-md mx-auto my-12">
                <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                  Could not load live data
                </p>
                <p className="text-xs text-[var(--text-muted)]">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    loadData();
                  }}
                  className="min-h-10 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold"
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                {activeTab === 'HOME' && (
                  <div className="space-y-6">
                    <section aria-label="Welcome to MyRinkRankings" className="px-0.5 pt-1 space-y-3">
              <div className="space-y-1.5">
                <h1 className={`font-bold tracking-tight text-[var(--text-ink)] leading-tight ${phonePreview ? 'text-[26px]' : 'text-[26px] sm:text-3xl'}`}>
                  Welcome to MyRinkRankings
                </h1>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-xl">
                  Honest rink rankings, parent-verified amenities, and live drop-in ice times.
                </p>
              </div>
              {!autoDetectEnabled && !detectedRink && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={handleAutoDetect}
                    disabled={scanningGps}
                    className="min-h-11 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <LocateFixed className={`w-4 h-4 shrink-0 ${scanningGps ? 'animate-pulse' : ''}`} />
                    <span>{scanningGps ? 'Enabling...' : 'Enable Auto-Detect'}</span>
                  </button>
                  {autoDetectNote && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-2 leading-snug">
                      {autoDetectNote}
                    </p>
                  )}
                </div>
              )}
            </section>

            {detectedRink ? (
                      <section
                        aria-label="Detected current rink"
                        className="relative overflow-hidden rounded-3xl border border-[var(--border-line)] bg-slate-900 text-white"
                      >
                        <RinkThumbnail
                          rink={detectedRink}
                          size="hero"
                          className="absolute inset-0 w-full h-full opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/25" />

                        <div
                          className={`relative z-10 flex flex-col justify-between gap-5 ${
                            phonePreview
                              ? 'p-4 min-h-[214px]'
                              : 'p-4 sm:p-6 min-h-[214px] sm:min-h-[228px]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 pt-1.5">
                              <LocateFixed className="w-4 h-4 shrink-0" />
                              <span>
                                On-site ·{' '}
                                <span className="font-mono tabular-nums">
                                  {(detectedRink.distance_miles ?? 0).toFixed(1)} mi
                                </span>
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={handleAutoDetect}
                                disabled={scanningGps}
                                aria-label="Re-scan GPS location"
                                className="min-h-9 min-w-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm flex items-center justify-center transition-colors"
                              >
                                <LocateFixed
                                  className={`w-4 h-4 ${scanningGps ? 'animate-pulse text-sky-300' : ''}`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDetectedRinkId(null)}
                                aria-label="Dismiss auto-detect card"
                                className="min-h-9 min-w-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm flex items-center justify-center transition-colors"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div
                            className={`flex gap-3.5 ${
                              phonePreview
                                ? 'flex-col'
                                : 'flex-col sm:flex-row sm:items-end justify-between sm:gap-5'
                            }`}
                          >
                            <div className="flex items-end justify-between gap-3 min-w-0 flex-1">
                              <div className="space-y-1 min-w-0">
                                <h1
                                  className={`font-bold tracking-tight text-white leading-tight ${
                                    phonePreview ? 'text-2xl' : 'text-2xl sm:text-3xl'
                                  }`}
                                >
                                  {detectedRink.name}
                                </h1>
                                <p className="text-xs text-slate-200 truncate">
                                  <span>{formatSheets(detectedRink)}</span>
                                  <span aria-hidden="true" className="mx-1.5 opacity-60">
                                    ·
                                  </span>
                                  <span>
                                    {detectedRink.city}, {detectedRink.state}
                                  </span>
                                  {!phonePreview && detectedAlert && (
                                    <>
                                      <span aria-hidden="true" className="mx-1.5 opacity-60">
                                        ·
                                      </span>
                                      <span>{detectedAlert.message}</span>
                                    </>
                                  )}
                                </p>
                              </div>

                              <div className="text-right shrink-0 pb-0.5">
                                <span className="font-mono tabular-nums text-2xl font-bold text-sky-300 leading-none">
                                  {detectedRink.live_score}
                                </span>
                                <span className="font-mono tabular-nums text-xs text-slate-300">
                                  /100
                                </span>
                              </div>
                            </div>

                            <div className={`flex items-center gap-2 shrink-0 ${phonePreview ? 'w-full' : 'w-full sm:w-auto'}`}>
                              <button
                                type="button"
                                onClick={() => setReportRink(detectedRink)}
                                className={`min-h-11 px-4 rounded-full bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                                  phonePreview ? 'flex-1' : 'flex-1 sm:flex-none sm:px-5'
                                }`}
                              >
                                <Flag className="w-4 h-4" />
                                <span>Report Update</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedRinkId(detectedRink.id)}
                                className="min-h-11 px-4 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors"
                              >
                                Details
                              </button>
                            </div>
                          </div>
                        </div>
                      </section>
                    ) : null}

                    {renderSearchAndFilters(false)}

                    {!isFiltering && featuredRinks.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between">
                          <h2 className="text-lg font-bold tracking-tight text-[var(--text-ink)]">
                            Featured arenas
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('SESSIONS')}
                            className="text-xs font-semibold text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>Drop-in ice</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {phonePreview ? (
                          <FeaturedCardDeck
                            rinks={featuredRinks}
                            watchedIds={watchedIds}
                            onSelect={(r) => setSelectedRinkId(String(r.id))}
                            onToggleWatch={handleToggleWatch}
                          />
                        ) : (
                          <>
                            <div className="md:hidden">
                              <FeaturedCardDeck
                                rinks={featuredRinks}
                                watchedIds={watchedIds}
                                onSelect={(r) => setSelectedRinkId(String(r.id))}
                                onToggleWatch={handleToggleWatch}
                              />
                            </div>
                            <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {featuredRinks.map((rink) => (
                                <FeaturedRinkCard
                                  key={rink.id}
                                  rink={rink}
                                  isWatched={watchedIds.includes(rink.id)}
                                  onSelect={(r) => setSelectedRinkId(String(r.id))}
                                  onToggleWatch={handleToggleWatch}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </section>
                    )}

                    <section className="space-y-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <h2 className="text-lg font-bold tracking-tight text-[var(--text-ink)]">
                          'Top 10 rinks'
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('EXPLORE')}
                          className="text-xs font-semibold text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>See all</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {homeRinks.length === 0 ? (
                        <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-12 px-6 text-center space-y-2.5">
                          <p className="text-sm font-semibold text-[var(--text-ink)]">
                            No rinks match your search
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setFilters(DEFAULT_FILTERS);
                            }}
                            className="min-h-10 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold"
                          >
                            Reset filters
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className={`grid grid-cols-1 gap-3 ${phonePreview ? '' : 'lg:grid-cols-2'}`}>
                            {homeRinks.map((rink, idx) => (
                              <CompactRinkRow
                                key={rink.id}
                                rink={rink}
                                rank={idx + 1}
                                showDistance={sortByNearest && hasGpsLock}
                                isWatched={watchedIds.includes(rink.id)}
                                alerts={visibleAlerts.filter((a) => a.rink_id === rink.id)}
                                onSelect={(r) => setSelectedRinkId(String(r.id))}
                                onToggleWatch={handleToggleWatch}
                              />
                            ))}
                          </div>
                          {homeHasMore && (
                            <button
                              type="button"
                              onClick={() => setVisibleCount((c) => c + 30)}
                              className="w-full min-h-10 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] text-xs font-semibold text-[var(--text-body)] transition-colors"
                            >
                              Show more ({filteredRinks.length - visibleCount} remaining)
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveTab('EXPLORE')}
                        className="w-full min-h-11 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50 px-4 text-xs font-semibold text-[var(--text-ink)] inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>
                          Explore all{' '}
                          <span className="font-mono tabular-nums">{rinks.length}</span>{' '}
                          {rinks.length === 1 ? 'rink' : 'rinks'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      </button>
                    </section>

                    <div className={phonePreview ? '' : 'md:hidden'}>
                      {renderFooterLinks(true)}
                    </div>
                  </div>
                )}

                {activeTab === 'EXPLORE' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-ink)]">
                Explore Rinks
              </h1>
              <p className="text-sm text-[var(--text-muted)] mt-0.5">
                Compare rankings, amenities, and rinks by state.
              </p>
            </div>

                    {renderSearchAndFilters()}

                    <section className="space-y-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <h2 className="text-lg font-bold tracking-tight text-[var(--text-ink)]">
                          {sortByNearest ? 'Closest rinks' : isFiltering ? 'Matching rinks' : 'Top ranked rinks'}
                        </h2>
                        <span className="text-xs text-[var(--text-muted)]">
                          <span className="font-mono tabular-nums">{exploreRinks.length}</span> of{' '}
                          <span className="font-mono tabular-nums">{filteredRinks.length}</span>
                        </span>
                      </div>

                      {filteredRinks.length === 0 ? (
                        <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-12 px-6 text-center space-y-2.5">
                          <p className="text-sm font-semibold text-[var(--text-ink)]">
                            No rinks match your search
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setFilters(DEFAULT_FILTERS);
                            }}
                            className="min-h-10 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold"
                          >
                            Reset filters
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className={`grid grid-cols-1 gap-3 ${phonePreview ? '' : 'lg:grid-cols-2'}`}>
                            {exploreRinks.map((rink, idx) => (
                              <CompactRinkRow
                                key={rink.id}
                                rink={rink}
                                rank={idx + 1}
                                showDistance={sortByNearest && hasGpsLock}
                                isWatched={watchedIds.includes(rink.id)}
                                alerts={visibleAlerts.filter((a) => a.rink_id === rink.id)}
                                onSelect={(r) => setSelectedRinkId(String(r.id))}
                                onToggleWatch={handleToggleWatch}
                              />
                            ))}
                          </div>
                          {exploreHasMore && (
                            <button
                              type="button"
                              onClick={() => setVisibleCount((c) => c + 30)}
                              className="w-full min-h-11 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50 text-xs font-semibold text-[var(--text-ink)] transition-colors"
                            >
                              Show 30 more ({filteredRinks.length - visibleCount} remaining)
                            </button>
                          )}
                        </div>
                      )}
                    </section>

                    <div className={phonePreview ? '' : 'md:hidden'}>
                      {renderFooterLinks(true)}
                    </div>
                  </div>
                )}

                {activeTab === 'SESSIONS' && (
                  <div className="space-y-6">
                    <SessionsCalendarView
                    phonePreview={phonePreview}
                    scanningGps={scanningGps}
                    hasGpsLock={hasGpsLock}
                    onRequestLocation={handleNearMe}
                    rinks={rinks}
                    sessions={sessions}
                    onSelectRink={(r) => setSelectedRinkId(String(r.id))}
                    onReportSessionIssue={handleReportSessionIssue}
                      onNotify={notify}
                    />
                    <div className={phonePreview ? '' : 'md:hidden'}>
                      {renderFooterLinks(true)}
                    </div>
                  </div>
                )}

                {activeTab === 'REPORTS' && (
                  <div className="space-y-5">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-ink)]">
                        Live Reports
                      </h1>
                      <p className="text-sm text-[var(--text-muted)] mt-0.5">
                        {visibleAlerts.length} active updates · Auto-expires in 3–24h
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-line)] max-w-xs">
                      {[
                        { id: 'NEWEST', label: 'Newest' },
                        { id: 'WATCHED', label: 'Saved' },
                        { id: 'ISSUES', label: 'Issues' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setReportSort(tab.id)}
                          className={`flex-1 min-h-9 rounded-full text-xs font-semibold transition-colors ${
                            reportSort === tab.id
                              ? 'bg-[var(--pill-active-bg)] text-[var(--pill-active-text)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {sortedAlerts.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-12 text-center text-sm text-[var(--text-muted)]">
                        All arenas are reporting normal conditions.
                      </div>
                    ) : (
                      <div className={`grid grid-cols-1 gap-3 ${phonePreview ? '' : 'lg:grid-cols-2'}`}>
                        {sortedAlerts.map((al) => {
                          const target = rinks.find((r) => r.id === al.rink_id);
                          if (!target) return null;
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
                              onClick={() => setSelectedRinkId(target.id)}
                              className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] p-3.5 flex items-center gap-3.5 text-left hover:border-[var(--accent)]/50 transition-colors"
                            >
                              <RinkThumbnail
                                rink={target}
                                size="sm"
                                className="w-14 h-14 rounded-xl shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-[var(--text-ink)] truncate">
                                  {target.name}
                                </p>
                                <p className={`text-xs font-semibold mt-0.5 truncate ${tone}`}>
                                  {al.message}
                                </p>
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
                    <div className={phonePreview ? '' : 'md:hidden'}>
                      {renderFooterLinks(true)}
                    </div>
                  </div>
                )}

                {activeTab === 'SAVED' && (
                  <div className="space-y-5">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-ink)]">
                        Saved Rinks
                      </h1>
                      <p className="text-sm text-[var(--text-muted)] mt-0.5">
                        Your weekend watchlist, all in one place.
                      </p>
                    </div>

                    {savedRinks.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] py-14 px-6 text-center space-y-3">
                        <Heart className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
                        <p className="text-sm font-semibold text-[var(--text-ink)]">
                          No saved rinks yet
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Tap the heart icon on any rink to keep it here for tournament weekends.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('EXPLORE')}
                          className="min-h-10 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold"
                        >
                          Browse rinks
                        </button>
                      </div>
                    ) : (
                      <div className={`grid grid-cols-1 gap-3 ${phonePreview ? '' : 'lg:grid-cols-2'}`}>
                        {savedRinks.map((rink) => (
                          <CompactRinkRow
                            key={rink.id}
                            rink={rink}
                            isWatched
                            alerts={visibleAlerts.filter((a) => a.rink_id === rink.id)}
                            onSelect={(r) => setSelectedRinkId(String(r.id))}
                            onToggleWatch={handleToggleWatch}
                          />
                        ))}
                      </div>
                    )}
                    <div className={phonePreview ? '' : 'md:hidden'}>
                      {renderFooterLinks(true)}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>

          {!phonePreview && (
            <footer className="hidden md:block border-t border-[var(--border-line)] py-7 px-6">
              <div className="max-w-6xl mx-auto">{renderFooterLinks(false)}</div>
            </footer>
          )}
        </div>

        <nav
          aria-label="Mobile navigation"
          className={`${
            phonePreview
              ? 'absolute bottom-4 inset-x-4 flex justify-center'
              : 'md:hidden fixed bottom-nav-safe inset-x-4 flex justify-center'
          } z-30 pointer-events-none`}
        >
          <div
            style={{ backgroundColor: 'var(--nav-glass)' }}
            className="pointer-events-auto flex items-center gap-1.5 p-2 rounded-full border border-[var(--border-line)] backdrop-blur-xl shadow-lg"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-12 rounded-full inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap ${
                    active
                      ? 'bg-[var(--pill-active-bg)] text-[var(--pill-active-text)] px-4.5 shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] w-12 px-0'
                  }`}
                >
                  <item.icon
                    className={`w-[22px] h-[22px] shrink-0 ${
                      item.id === 'SAVED' && active ? 'fill-current' : ''
                    }`}
                  />
                  {active && (
                    <span className="text-[13px] font-semibold leading-none">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {selectedRink && (
          <RinkDetailView
            rink={selectedRink}
            alerts={visibleAlerts.filter((a) => a.rink_id === selectedRink.id)}
            sessions={sessions.filter((s) => s.rink_id === selectedRink.id)}
            isWatched={watchedIds.includes(selectedRink.id)}
            userConditionVote={conditionVotes[selectedRink.id]}
            contained={phonePreview}
            onClose={() => setSelectedRinkId(null)}
            onToggleWatch={handleToggleWatch}
            onShare={handleShare}
            onOpenNav={(r) => setNavTarget(r)}
            onOpenHours={(focus) => setHoursTarget({ rink: selectedRink, focus })}
            onOpenReport={() => setReportRink(selectedRink)}
            onOpenSessions={() => {
              setSelectedRinkId(null);
              setActiveTab('SESSIONS');
            }}
            onResolveAlert={handleResolveAlert}
            onRateCondition={handleRateCondition}
            onOpenDisclosure={() => setShowLegal(true)}
            onPartnerAction={(label) => notify(label)}
            onFlagClosure={handleFlagClosure}
          />
        )}

        {reportRink && (
          <ReportUpdateSheet
            rink={reportRink}
            contained={phonePreview}
            onClose={() => setReportRink(null)}
            onSubmitReport={handleSubmitReport}
          />
        )}

        {hoursTarget && (
          <HoursModal
            rink={hoursTarget.rink}
            focus={hoursTarget.focus}
            contained={phonePreview}
            onClose={() => setHoursTarget(null)}
          />
        )}

        {navTarget && (
          <NavPickerModal
            rink={navTarget}
            contained={phonePreview}
            onClose={() => setNavTarget(null)}
          />
        )}

        {showAddRink && (
          <AddRinkModal
            contained={phonePreview}
            onClose={() => setShowAddRink(false)}
            onAdd={handleAddRink}
          />
        )}

        {showLegal && (
          <LegalModal contained={phonePreview} onClose={() => setShowLegal(false)} />
        )}

        {showAdmin && (
          <AdminConsoleModal
            rinks={rinks}
            pendingSubmissions={pendingSubmissions}
            closureFlags={closureFlags}
            adminUnlocked={adminUnlocked}
            contained={phonePreview}
            onUnlock={handleAdminUnlock}
            onClose={() => setShowAdmin(false)}
            onApproveSubmission={handleApproveSubmission}
            onDismissSubmission={handleDismissSubmission}
            onConfirmClosure={handleConfirmClosure}
            onDismissClosure={handleDismissClosure}
            onSaveRink={handleSaveRink}
            onUploadPhoto={handleUploadPhoto}
          />
        )}

        {showFilters && (
          <FiltersSheet
            filters={filters}
            matchCount={filteredRinks.length}
            availableStates={availableStates}
            contained={phonePreview}
            onChange={(updater) => {
            setFilters(updater);
            if (activeTab === 'HOME') setActiveTab('EXPLORE');
          }}
            onReset={() => setFilters(DEFAULT_FILTERS)}
            onClose={() => setShowFilters(false)}
          />
        )}

        {toast && (
          <div
            role="status"
            className={`${
              phonePreview ? 'absolute top-16 max-w-[90%]' : 'fixed top-18'
            } left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold shadow-lg inline-flex items-center gap-2 whitespace-nowrap`}
          >
            <CheckCircle2 className="w-4 h-4 text-sky-400 dark:text-sky-600 shrink-0" />
            <span className="truncate">{toast}</span>
          </div>
        )}
      </div>
    </div>
  );
}