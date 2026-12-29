export const ACTIVE_STREAMING_PROVIDERS = [
  'LiveBarn',
  'Black Bear TV',
  'FloHockey',
  'NFHS Network',
  'Hudl TV',
];

export const REPORT_CATEGORIES = [
  {
    id: 'Ice',
    title: 'Ice & Sheet',
    subtitle: 'Cut quality, Zamboni, sheet swaps',
    options: [
      { id: 'ice_rutted', stateKey: 'ice_surface', label: 'Rutted or slushy ice', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'ice_zamboni', stateKey: 'zamboni_cut', label: 'Zamboni cut delayed', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ice_sheet_swap', stateKey: 'sheet_monitor', label: 'Multi-sheet — check monitor', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'ice_fast', stateKey: 'ice_surface', label: 'Fast, crisp ice sheet', impact: 2, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Temperature',
    title: 'Temp & Viewing',
    subtitle: 'Heaters, glass clarity, bleachers',
    options: [
      { id: 'temp_freezing', stateKey: 'arena_temp', label: 'Arena freezing / heaters off', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'temp_glass', stateKey: 'viewing_glass', label: 'Foggy or scratched viewing glass', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'temp_bleachers', stateKey: 'bleacher_crowd', label: 'Standing room / bleachers full', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'temp_warm', stateKey: 'arena_temp', label: 'Warm viewing / heaters on', impact: 2, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Pro Shop',
    title: 'Pro Shop & Gear',
    subtitle: 'Sharpening, hours, gear vending',
    options: [
      { id: 'shop_no_sharp', stateKey: 'pro_shop', label: 'No sharpening today (tape OK)', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'shop_closed_hours', stateKey: 'pro_shop', label: 'Closed during posted hours', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'shop_early_info', stateKey: 'pro_shop', label: 'Early game — shop opens later', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'shop_open', stateKey: 'pro_shop', label: 'Shop & sharpening open', impact: 2, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Streaming',
    title: 'Stream & Clock',
    subtitle: 'LiveBarn, Black Bear, scoreboard',
    options: [
      { id: 'stream_offline', stateKey: 'streaming', label: 'Live stream offline', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'stream_clock', stateKey: 'scoreboard', label: 'Scoreboard or horn issue', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'stream_ok', stateKey: 'streaming', label: 'Stream & scoreboard working', impact: 1, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Restrooms',
    title: 'Restrooms & Rooms',
    subtitle: 'Cleanliness, locker room heat',
    options: [
      { id: 'rr_out', stateKey: 'restrooms', label: 'Restroom out of order', impact: -4, type: 'issue', ttlHours: 24 },
      { id: 'rr_locker', stateKey: 'locker_rooms', label: 'Locker room dirty or cold', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'rr_clean', stateKey: 'restrooms', label: 'Clean restrooms & locker rooms', impact: 1, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Operations',
    title: 'Parking & Ops',
    subtitle: 'Lots, delays, snack bar, Wi-Fi',
    options: [
      { id: 'ops_parking', stateKey: 'parking', label: 'Parking lot full / gridlock', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ops_behind', stateKey: 'schedule', label: 'Games running 30+ min behind', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ops_overflow', stateKey: 'parking', label: 'Overflow lot open — skip main', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'ops_smooth', stateKey: 'schedule', label: 'Back on schedule', impact: 1, type: 'positive', ttlHours: 3 },
    ],
  },
  {
    id: 'Spec Check',
    title: 'Spec Discrepancy',
    subtitle: 'Flag a missing item or share a location tip',
    options: [
      { id: 'spec_missing', stateKey: 'spec_discrepancy', label: 'Confirmed missing / not here (flags for review)', impact: 0, type: 'issue', ttlHours: 48 },
      { id: 'spec_hidden', stateKey: 'spec_location_tip', label: "Couldn't find it / hidden (logs location tip)", impact: 0, type: 'info', ttlHours: 48 },
    ],
  },
];

export function getLocalTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildUpcomingDays(count = 14) {
  const base = new Date();
  const days = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    days.push({
      iso: `${y}-${m}-${day}`,
      weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      monthLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    });
  }
  return days;
}

export function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function makeShortCode(name) {
  const words = String(name || 'RK')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name || 'RK').slice(0, 2).toUpperCase();
}

function safeHours(val) {
  if (!val) return {};
  if (typeof val === 'object') return { ...val };
  try {
    const parsed = JSON.parse(val);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function normalizeRink(raw, refLat = 40.9644198, refLng = -74.2281149) {
  const lat = Number(raw.latitude);
  const lng = Number(raw.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && raw.latitude !== null && raw.longitude !== null;
  const dist = hasCoords ? Math.round(haversineMiles(refLat, refLng, lat, lng) * 10) / 10 : 999;
  const notes = String(raw.sheet_temp_notes || '').trim();
  const isOutdoorFull = raw.facility_type === 'Outdoor' && !/indoor/i.test(notes);
  const isOutdoorPartial =
    !isOutdoorFull &&
    /indoor.*outdoor|outdoor.*sheet|covered\/outdoor|three indoor,\s*one outdoor/i.test(notes);

  const tier = [0, 1, 2, 3].includes(Number(raw.pro_shop_tier)) ? Number(raw.pro_shop_tier) : 0;
  const streaming = ACTIVE_STREAMING_PROVIDERS.includes(raw.streaming_provider)
    ? raw.streaming_provider
    : 'None';

  return {
    ...raw,
    id: String(raw.id),
    short_code: makeShortCode(raw.name),
    city: String(raw.city || '').trim(),
    state: String(raw.state || '').trim().toUpperCase(),
    country: raw.country === 'CA' ? 'CA' : 'US',
    address: String(raw.address || [raw.city, raw.state].filter(Boolean).join(', ')).trim(),
    facility_type: raw.facility_type || 'Commercial',
    sheets: Math.max(1, Number(raw.sheets) || 1),
    has_mini_rink: Boolean(raw.has_mini_rink),
    is_outdoor_partial: isOutdoorPartial,
    baseline_score: Number.isFinite(Number(raw.baseline_score)) ? Number(raw.baseline_score) : 70,
    live_score: Number.isFinite(Number(raw.live_score)) ? Number(raw.live_score) : 70,
    pro_shop_tier: tier,
    pro_shop_status: String(raw.pro_shop_status || 'Unverified').trim(),
    has_hockey_vending: Boolean(raw.has_hockey_vending),
    food_options: String(raw.food_options || 'No Food Available').trim(),
    has_bar_restaurant: Boolean(raw.has_bar_restaurant),
    nearby_fallback_notes: String(raw.nearby_fallback_notes || 'Check nearby options').trim(),
    streaming_provider: streaming,
    parking_lot_size: String(raw.parking_lot_size || 'Standard Lot').trim(),
    parking_is_paid: Boolean(raw.parking_is_paid),
    skate_friendly_floors: String(raw.skate_friendly_floors || 'Not confirmed').trim(),
    locker_room_monitors: String(raw.locker_room_monitors || 'Not confirmed').trim(),
    inside_temp_rating: String(raw.inside_temp_rating || 'Standard Temp').trim(),
    viewing_comfort: String(raw.viewing_comfort || 'Standard viewing').trim(),
    glass_clarity: String(raw.glass_clarity || 'Standard glass').trim(),
    condition_tier: Math.max(1, Math.min(5, Number(raw.condition_tier) || 3)),
    condition_rating_sum: Number(raw.condition_rating_sum) || 0,
    condition_rating_count: Number(raw.condition_rating_count) || 0,
    distance_miles: dist,
    latitude: hasCoords ? lat : undefined,
    longitude: hasCoords ? lng : undefined,
    amenity_hours: safeHours(raw.amenity_hours),
  };
}

export function attachNearestShops(rinks, shops) {
  const validShops = (shops || [])
    .map((s) => ({
      name: String(s.name || '').trim(),
      address: [s.address, s.city, s.state].filter(Boolean).join(', '),
      kind: s.chain === 'Independent' ? 'Local shop' : 'Retail',
      lat: Number(s.latitude),
      lng: Number(s.longitude),
    }))
    .filter((s) => s.name && Number.isFinite(s.lat) && Number.isFinite(s.lng));

  if (validShops.length === 0) return rinks;

  return rinks.map((r) => {
    if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number') return r;
    let best = null;
    let bestDist = Infinity;
    for (const s of validShops) {
      const d = haversineMiles(r.latitude, r.longitude, s.lat, s.lng);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (!best || bestDist > 30) return r;
    const roadMiles = Math.round(bestDist * 1.2 * 10) / 10;
    const estMins = Math.max(3, Math.round(roadMiles * 2.1));
    return {
      ...r,
      nearby_shop: {
        name: best.name,
        address: best.address,
        drive_label: `~${estMins} min drive (${roadMiles.toFixed(1)} mi)`,
        kind: best.kind,
      },
    };
  });
}

function format12h(hhmmss) {
  const parts = String(hhmmss || '00:00:00').split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = String(parts[1] || '00').slice(0, 2);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
}

function inferAgeTier(text) {
  if (/\b18\+|adult|men'?s|senior\b/i.test(text)) return '18+';
  if (/\b16\+/i.test(text)) return '16+';
  if (/\b14\+|teen/i.test(text)) return '14+';
  if (/\b(youth|kids|8u|10u|12u|14u|junior)\b/i.test(text)) return 'Youth';
  if (/all\s*ages/i.test(text)) return 'All ages';
  return undefined;
}

const GENERIC_URL_PATTERNS = [
  /myrinkrankings\.vercel\.app/i,
  /^https?:\/\/(www\.)?bondsports\.co\/?(\?.*)?$/i,
  /^https?:\/\/(www\.)?bondsports\.co\/activity\/programs\/?(\?.*)?$/i,
];

function cleanHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s)) return '';
  return s;
}

function isGenericOrDeadUrl(url) {
  if (!url) return true;
  return GENERIC_URL_PATTERNS.some((re) => re.test(url));
}

function isOhcUrl(url) {
  return /openhockeycalendar\.com/i.test(String(url || ''));
}

function isDirectBookingUrl(url) {
  if (!url || isGenericOrDeadUrl(url) || isOhcUrl(url)) return false;
  return true;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toLocalIsoDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getFutureDateStr(daysAhead = 90) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return toLocalIsoDate(d);
}

export function formatLastRefreshed(sessions) {
  let latestMs = 0;
  for (const s of sessions || []) {
    if (!s.last_verified_at) continue;
    const ms = new Date(s.last_verified_at).getTime();
    if (Number.isFinite(ms) && ms > latestMs) latestMs = ms;
  }
  if (!latestMs) return '';
  return formatTimeAgo(new Date(latestMs).toISOString());
}

function escapeIcsText(val) {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildSessionIcs(session, rink) {
  const datePart = String(session.date_iso || '').replace(/-/g, '');
  if (!/^\d{8}$/.test(datePart)) return '';
  const startRaw = String(session.slot_hour || '12:00').slice(0, 5);
  const [sh, sm] = startRaw.split(':').map((x) => Number(x) || 0);
  let eh = sh + 1;
  let em = sm;
  if (session.end_hour && /^\d{2}:\d{2}/.test(session.end_hour)) {
    const parts = session.end_hour.slice(0, 5).split(':').map((x) => Number(x) || 0);
    eh = parts[0];
    em = parts[1];
  }
  const dtStart = `${datePart}T${pad2(sh)}${pad2(sm)}00`;
  const dtEnd = `${datePart}T${pad2(eh)}${pad2(em)}00`;
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const title = `${session.raw_title || session.title || session.session_type} — ${rink?.name || 'Ice Rink'}`;
  const location = rink?.address || [rink?.name, rink?.city, rink?.state].filter(Boolean).join(', ');
  const descParts = [
    session.cost_notes && session.cost_notes !== 'Check rink rate' ? `Rate: ${session.cost_notes}` : '',
    session.booking_url ? `Link: ${session.booking_url}` : '',
    'Always confirm ice times with the rink before heading out. (MyRinkRankings)',
  ].filter(Boolean);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MyRinkRankings//DropInIce//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:mrr-${session.id || datePart + startRaw}@myrinkrankings.com`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    session.booking_url ? `URL:${session.booking_url}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

export function downloadSessionIcs(session, rink) {
  const ics = buildSessionIcs(session, rink);
  if (!ics) return false;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = String(rink?.name || 'rink').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug}-${session.date_iso || 'session'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function normalizeAndDedupeSessions(rows, validRinkIds) {
  const byKey = new Map();
  for (const o of rows || []) {
    const rinkId = String(o.rink_id);
    if (validRinkIds && !validRinkIds.has(rinkId)) continue;
    const rawType = String(o.session_type || '').trim();
    const rawTitle = String(o.title || rawType || 'Drop-In Ice').trim();
    const textForType = `${rawType} ${rawTitle}`;
    const isStickPuck = /stick|puck|training|skill|shoot/i.test(textForType);
    const normType = isStickPuck ? 'Stick & Puck' : 'Open Hockey';
    const startStr = String(o.start_time || '00:00').slice(0, 5);
    const endStr = o.end_time ? String(o.end_time).slice(0, 5) : '';
    const dateIso = String(o.session_date || '');
    const key = `${rinkId}|${dateIso}|${startStr}|${endStr}|${normType}`;
    const costNotes = o.cost_notes ? String(o.cost_notes).trim() : '';

    const rawBook = cleanHttpUrl(o.booking_url);
    const rawSource = cleanHttpUrl(o.source_url);
    const bookIsDirect = isDirectBookingUrl(rawBook);
    const sourceIsClean = Boolean(rawSource) && !isGenericOrDeadUrl(rawSource);

    let bookingLabel = null;
    let finalUrl = '';
    if (o.registration_required && bookIsDirect) {
      bookingLabel = 'Book';
      finalUrl = rawBook;
    } else if (sourceIsClean && !isOhcUrl(rawSource)) {
      bookingLabel = 'Schedule';
      finalUrl = rawSource;
    } else if (bookIsDirect) {
      bookingLabel = 'Schedule';
      finalUrl = rawBook;
    } else if (sourceIsClean) {
      bookingLabel = 'Schedule';
      finalUrl = rawSource;
    }

    const isGoalie = /goalies?\s*-\s*\d+\s*max/i.test(rawTitle);
    const rank =
      (isGoalie ? 0 : 10) +
      (costNotes && !/confirm rate at rink/i.test(costNotes) ? 3 : costNotes ? 1 : 0) +
      (bookingLabel === 'Book' ? 3 : bookingLabel === 'Schedule' ? 1 : 0);

    const candidate = {
      id: String(o.id),
      rink_id: rinkId,
      session_type: normType,
      intent: isStickPuck ? 'skills' : 'game',
      date_iso: dateIso,
      slot_hour: startStr,
      end_hour: endStr,
      start_time: format12h(o.start_time),
      end_time: o.end_time ? format12h(o.end_time) : '',
      title: rawTitle,
      raw_title: rawTitle,
      cost_notes: costNotes || (o.cost ? `$${o.cost}` : 'Check rink rate'),
      sheet_label: rawTitle,
      booking_label: bookingLabel,
      booking_url: finalUrl,
      source_url: sourceIsClean ? rawSource : '',
      last_verified_at: o.last_verified_at || o.created_at || null,
      availability_status: String(o.availability_status || 'open').toLowerCase(),
      age_tier: inferAgeTier(`${rawTitle} ${o.age_restriction || ''}`),
      _rank: rank,
    };

    const existing = byKey.get(key);
    if (!existing || candidate._rank > existing._rank) {
      byKey.set(key, candidate);
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => a.date_iso.localeCompare(b.date_iso) || a.slot_hour.localeCompare(b.slot_hour))
    .map(({ _rank, ...rest }) => rest);
}

export async function fetchAllActiveRinks(supabase) {
  const pageSize = 1000;
  let from = 0;
  const all = [];
  while (true) {
    const { data, error } = await supabase
      .from('rinks')
      .select('*')
      .order('live_score', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return all.filter(
    (r) => r.is_active !== false && r.status !== 'closed' && r.status !== 'non_existent'
  );
}

export async function fetchAllUpcomingSessions(supabase, todayStr, maxDaysAhead = 90) {
  const endDateStr = getFutureDateStr(maxDaysAhead);
  const pageSize = 1000;
  const maxRows = 5000;
  let from = 0;
  const all = [];
  while (from < maxRows) {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .gte('session_date', todayStr)
      .lte('session_date', endDateStr)
      .order('session_date', { ascending: true })
      .order('start_time', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

export async function fetchLiveAppData(supabase, refLat = 40.9644198, refLng = -74.2281149) {
  const todayStr = getLocalTodayStr();
  const [rawRinks, alertsRes, shopsRes, upcomingSessions, pendingRes] = await Promise.all([
    fetchAllActiveRinks(supabase),
    supabase
      .from('rink_alerts')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('hockey_shops').select('*'),
    fetchAllUpcomingSessions(supabase, todayStr, 90),
    supabase.from('pending_rinks').select('*').order('created_at', { ascending: false }),
  ]);

  if (alertsRes.error) throw alertsRes.error;

  const normalized = rawRinks.map((r) => normalizeRink(r, refLat, refLng));
  const rinks = attachNearestShops(normalized, shopsRes.data || []);
  const validIds = new Set(rinks.map((r) => r.id));
  const sessions = normalizeAndDedupeSessions(upcomingSessions || [], validIds);

  const alerts = (alertsRes.data || []).map((a) => ({
    id: String(a.id),
    rink_id: String(a.rink_id),
    category: a.category || 'Operations',
    message: String(a.message || ''),
    score_impact: Number(a.score_impact) || 0,
    created_at: a.created_at || new Date().toISOString(),
    ttl_hours: 24,
    confirmations: 1,
  }));

  const pendingSubmissions = (pendingRes.data || []).map((p) => ({
    id: String(p.id),
    name: p.name,
    city: p.city,
    state: p.state,
    sheets: Number(p.sheets) || 1,
    submitted_at: p.created_at || new Date().toISOString(),
  }));

  return { rinks, alerts, sessions, pendingSubmissions };
}

export function compressExteriorImage(file, maxDim = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Could not compress image'));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load image file'));
    };
    img.src = url;
  });
}

export async function uploadRinkExteriorPhoto(supabase, rinkId, file) {
  const compressed = await compressExteriorImage(file, 1400, 0.82);
  const filePath = `rink-${rinkId}-${Date.now()}.jpg`;
  const { error: uploadErr } = await supabase.storage
    .from('rink-exteriors')
    .upload(filePath, compressed, { contentType: 'image/jpeg', upsert: true });
  if (uploadErr) throw uploadErr;

  const { data: pubData } = supabase.storage
    .from('rink-exteriors')
    .getPublicUrl(filePath);

  const { error: dbErr } = await supabase
    .from('rinks')
    .update({ exterior_image_url: pubData.publicUrl, updated_at: new Date().toISOString() })
    .eq('id', Number(rinkId));
  if (dbErr) throw dbErr;

  return { publicUrl: pubData.publicUrl, kb: Math.max(1, Math.round(compressed.size / 1024)) };
}

export function formatSheets(rink) {
  const base = `${rink.sheets} ${rink.sheets === 1 ? 'sheet' : 'sheets'}`;
  if (rink.has_mini_rink) return `${base} + mini`;
  if (rink.is_outdoor_partial) return `${base} (1 outdoor)`;
  return base;
}

export function formatShopShort(rink) {
  if (rink.pro_shop_tier === 3) return 'Full shop';
  if (rink.pro_shop_tier === 2) return 'Sharpening';
  if (rink.pro_shop_tier === 1) return 'Vending';
  return 'No shop';
}

export function getBlendedCondition(rink) {
  return (rink.condition_tier * 5 + rink.condition_rating_sum) / (5 + rink.condition_rating_count);
}

export function getScoreLabel(score) {
  if (score >= 85) return { tier: 'Top tier', textClass: 'text-emerald-700 dark:text-emerald-400' };
  if (score >= 70) return { tier: 'Solid', textClass: 'text-sky-700 dark:text-sky-400' };
  if (score >= 60) return { tier: 'Fair', textClass: 'text-amber-700 dark:text-amber-400' };
  return { tier: 'Rough', textClass: 'text-rose-700 dark:text-rose-400' };
}

export function formatTimeAgo(iso) {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}