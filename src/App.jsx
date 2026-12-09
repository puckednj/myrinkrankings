import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  supabase } from './supabaseClient';
import RinkAlertsAndStatusPanel from './components/RinkAlertsAndStatusPanel';
import {
  Search,
  Snowflake,
  ShoppingBag,
  Plus,
  X,
  Flame,
  ShieldCheck,
  Eye,
  Footprints,
  ExternalLink,
  Sparkles,
  Mail,
  MapPin,
  Navigation,
  RefreshCw,
  CheckCircle2,
  Radio,
  Layers,
  Thermometer,
  ThermometerSnowflake,
  ChevronRight,
  Clock,
  Star,
  Info,
  Ban,
  Lock,
  ChevronLeft,
  Users,
  Tv,
  Car,
  Sun,
  Moon,
  Building2,
  LocateFixed,
  Store,
  Phone,
  Globe,
  Trophy,
  Utensils,
  Dumbbell,
  Wrench,
  Ticket,
  GraduationCap,
  Accessibility,
} from 'lucide-react';

// ============================================================================
// PINS & AFFILIATE CONFIGURATION
// ============================================================================
const FOUNDER_ADMIN_PIN = '2026'; // Change this to your private 4-digit Admin PIN
const RINK_STAFF_PIN = '7777';    // Default 4-digit PIN given to claimed Rink Managers

const AFFILIATE_LINKS = {
  heatedJacket: 'https://www.amazon.com/s?k=mens+womens+heated+jacket+battery+pack',
  handWarmers: 'https://www.amazon.com/s?k=rechargeable+hand+warmers+2+pack',
  pureHockeyTapeLaces: 'https://www.purehockey.com/c/hockey-tape-laces-accessories',
  pureHockeySticksGear: 'https://www.purehockey.com/c/hockey-sticks',
  hockeyMonkeySharpening: 'https://www.hockeymonkey.com/accessories/skate-accessories/skate-sharpeners.html',
  skateGuards: 'https://www.purehockey.com/c/skate-guards-soakers',
  powerBank: 'https://www.amazon.com/s?k=portable+charger+power+bank+fast+charging',
};

const PARKING_SIZE_OPTIONS = [
  'Small Lot',
  'Standard Lot',
  'Large Lot',
  'Huge Lot + Overflow',
];

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

const CA_PROVINCES = [
  'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT',
];

const SHOP_CHAINS = [
  'Pure Hockey',
  'MonkeySports',
  'Pro Hockey Life',
  'Source For Sports',
  'Independent',
];

const SHOP_TIER_POINTS = { 0: 0, 1: 1, 2: 3, 3: 6 };
const SHOP_TIER_STATUS_TEXT = {
  0: 'No Pro Shop / No Sharpening',
  1: 'Hockey Gear Vending (Tape, Laces & Essentials)',
  2: 'Sharpening & Essentials (No Full Gear)',
  3: 'Full Pro Shop (Gear, Sticks & Sharpening)',
};

// ============================================================================
// WAZE-STYLE 6 CATEGORIES + STATE-FLIPPING OPTIONS (3h / 24h Auto-Reset)
// ============================================================================
const WAZE_CATEGORIES = [
  {
    id: 'Ice',
    title: 'Ice & Sheet',
    subtitle: 'Cut quality, Zamboni, sheet swaps',
    icon: Snowflake,
    accentDark: 'text-cyan-300 border-cyan-400/25 bg-cyan-400/10',
    accentLight: 'text-cyan-700 border-cyan-500/30 bg-cyan-50',
    options: [
      { id: 'ice_rutted', stateKey: 'ice_surface', label: 'Rutted / Slushy / Wet Ice', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'ice_zamboni', stateKey: 'zamboni_cut', label: 'Zamboni / Ice Cut Delayed', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ice_sheet_swap', stateKey: 'sheet_monitor', label: 'Multi-Sheet — Check Monitor for Sheet', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'ice_fast', stateKey: 'ice_surface', label: 'Fast, Crisp Ice Sheet', impact: 2, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Temperature',
    title: 'Temp & Viewing',
    subtitle: 'Heaters, foggy glass, corner mats',
    icon: ThermometerSnowflake,
    accentDark: 'text-sky-300 border-sky-400/25 bg-sky-400/10',
    accentLight: 'text-sky-700 border-sky-500/30 bg-sky-50',
    options: [
      { id: 'temp_freezing', stateKey: 'arena_temp', label: 'Arena Freezing / Heaters Off', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'temp_glass', stateKey: 'viewing_glass', label: 'Foggy / Scratched Viewing Glass', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'temp_bleachers', stateKey: 'bleacher_crowd', label: 'Standing Room / Bleachers Full', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'temp_warm', stateKey: 'arena_temp', label: 'Warm Viewing / Heaters On', impact: 2, type: 'positive', ttlHours: 24 },
      { id: 'fact_corner_mats_yes', label: 'Padded Mats in Spectator Corners (Excl. Zamboni)', impact: 0, type: 'facility_fact', matDelta: 1 },
      { id: 'fact_corner_mats_no', label: 'Bare Concrete in Corners (Walkways Only)', impact: 0, type: 'facility_fact', matDelta: -1 },
    ],
  },
  {
    id: 'Restrooms',
    title: 'Restrooms & Rooms',
    subtitle: 'Outages, locker room heat/cleanliness',
    icon: Users,
    accentDark: 'text-violet-300 border-violet-400/25 bg-violet-400/10',
    accentLight: 'text-violet-700 border-violet-500/30 bg-violet-50',
    options: [
      { id: 'rr_out', stateKey: 'restrooms', label: 'Restroom Out of Order / Flooded', impact: -4, type: 'issue', ttlHours: 24 },
      { id: 'rr_locker', stateKey: 'locker_rooms', label: 'Locker Room Dirty / No Heat', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'rr_clean', stateKey: 'restrooms', label: 'Spotless Restrooms & Locker Rooms', impact: 1, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Pro Shop',
    title: 'Pro Shop & Gear',
    subtitle: 'Sharpening, tape/laces, vending',
    icon: ShoppingBag,
    accentDark: 'text-emerald-300 border-emerald-400/25 bg-emerald-400/10',
    accentLight: 'text-emerald-700 border-emerald-500/30 bg-emerald-50',
    showPostedHoursNote: true,
    options: [
      { id: 'shop_no_sharp', stateKey: 'pro_shop', label: 'No Skate Sharpening (Tape & Laces OK)', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'shop_closed_hours', stateKey: 'pro_shop', label: 'Pro Shop Closed (During Posted Hours)', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'shop_vending_down', stateKey: 'vending', label: '24/7 Gear Vending Empty / Jammed', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'shop_early_info', stateKey: 'pro_shop', label: 'Early Game — Shop Not Open Yet', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'shop_open', stateKey: 'pro_shop', label: 'Sharpening & Pro Shop Open', impact: 2, type: 'positive', ttlHours: 24 },
      { id: 'fact_shop_essentials', label: 'Shop Scaled Down — Sharpening & Essentials Only', impact: 0, type: 'shop_tier_fact' },
      { id: 'perm_pro_shop', label: 'Pro Shop Permanently Closed', impact: -3, type: 'permanent', permKind: 'pro_shop' },
    ],
  },
  {
    id: 'Streaming',
    title: 'Stream & Clock',
    subtitle: 'LiveBarn, Black Bear, scoreboard',
    icon: Tv,
    accentDark: 'text-amber-300 border-amber-400/25 bg-amber-400/10',
    accentLight: 'text-amber-700 border-amber-500/30 bg-amber-50',
    options: [
      { id: 'stream_offline', stateKey: 'streaming', label: 'LiveBarn / Stream Offline', impact: -3, type: 'issue', ttlHours: 24 },
      { id: 'stream_clock', stateKey: 'scoreboard', label: 'Scoreboard / Horn Malfunction', impact: -2, type: 'issue', ttlHours: 24 },
      { id: 'stream_ok', stateKey: 'streaming', label: 'Stream & Scoreboard Working', impact: 1, type: 'positive', ttlHours: 24 },
    ],
  },
  {
    id: 'Operations',
    title: 'Parking, Food & Ops',
    subtitle: 'Lots, delays, snack bar, bar/gym',
    icon: Car,
    accentDark: 'text-rose-300 border-rose-400/25 bg-rose-400/10',
    accentLight: 'text-rose-700 border-rose-500/30 bg-rose-50',
    options: [
      { id: 'ops_parking', stateKey: 'parking', label: 'Parking Lot Gridlock / Full', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ops_behind', stateKey: 'schedule', label: 'Games Running 30+ Min Behind', impact: -2, type: 'issue', ttlHours: 3 },
      { id: 'ops_overflow_info', stateKey: 'parking', label: 'Overflow Lot Active — Skip Main Lot', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'ops_snack_info', stateKey: 'snack_bar', label: 'Snack Bar Closed — Vending / Coffee Only', impact: 0, type: 'info', ttlHours: 3 },
      { id: 'ops_smooth', stateKey: 'schedule', label: 'Back on Schedule / Smooth Ops', impact: 1, type: 'positive', ttlHours: 3 },
      { id: 'perm_bar', label: 'Bar / Lounge Permanently Closed', impact: -3, type: 'permanent', permKind: 'bar' },
      { id: 'perm_food', label: 'Food Counter / Restaurant Permanently Closed', impact: -3, type: 'permanent', permKind: 'food' },
      { id: 'perm_gym', label: 'Off-Ice Gym / Amenity Permanently Closed', impact: -3, type: 'permanent', permKind: 'gym' },
    ],
  },
];

const LABEL_TO_STATE_KEY = (() => {
  const map = {};
  WAZE_CATEGORIES.forEach((cat) => {
    cat.options.forEach((opt) => {
      if (opt.stateKey) {
        map[opt.label.toLowerCase()] = opt.stateKey;
      }
    });
  });
  return map;
})();

const CONDITION_LABELS = {
  1: 'Dated / Needs TLC',
  2: 'Below Average Upkeep',
  3: 'Solid Standard Rink',
  4: 'Clean & Well-Kept',
  5: 'Modern & Spotless',
};

const CORNER_MATS_THRESHOLD = 3;
const SHOP_ESSENTIALS_THRESHOLD = 3;
const AT_RINK_RADIUS_MILES = 0.35;
const BIG_BOX_FALLBACK_RADIUS_MILES = 15.0; // 15 miles (US) / ~25 km (Canada)
const COOLDOWN_MS = 2 * 60 * 60 * 1000;
const COOLDOWN_STORAGE_KEY = 'mrr_waze_cooldowns_v2';
const CONDITION_VOTE_STORAGE_KEY = 'mrr_condition_votes_v1';
const WATCHED_STORAGE_KEY = 'mrr_watched_rinks_v1';
const THEME_STORAGE_KEY = 'mrr_theme_mode_v1';

// Haversine distance in miles between two lat/lng pairs
function calculateDistanceMiles(lat1, lon1, lat2, lon2) {
  if (
    lat1 === null || lat1 === undefined ||
    lon1 === null || lon1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lon2 === null || lon2 === undefined
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Formats miles for US rinks and kilometers for Canadian rinks
function formatDistance(miles, country = 'US') {
  if (miles === null || miles === undefined || Number.isNaN(miles)) return null;
  if (miles < 0.2) return 'On-site';
  if (country === 'CA') {
    const km = miles * 1.60934;
    return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  }
  return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
}

// Resize & compress large phone photos in-browser before uploading to Supabase
function compressExteriorImage(file, maxWidth = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let targetWidth = img.width;
      let targetHeight = img.height;

      if (targetWidth > maxWidth) {
        const scale = maxWidth / targetWidth;
        targetWidth = Math.round(targetWidth * scale);
        targetHeight = Math.round(targetHeight * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize image compressor.'));
        return;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image compression failed.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unsupported image format. Please use JPG, PNG, or WebP.'));
    };

    img.src = objectUrl;
  });
}

// Classify 4-Tier Hockey Services (0 = None, 1 = Vending, 2 = Sharpening & Essentials, 3 = Full Pro Shop)
function getHockeyServiceTier(rink) {
  if (rink?.pro_shop_tier !== null && rink?.pro_shop_tier !== undefined) {
    return Number(rink.pro_shop_tier);
  }
  const status = (rink?.pro_shop_status || '').toLowerCase();
  if (status.includes('full pro shop') || (status.includes('gear') && status.includes('sharpening') && !status.includes('no full gear'))) {
    return 3;
  }
  if (
    status.includes('sharpening & essentials') ||
    (status.includes('sharpening') && !status.includes('no sharpening'))
  ) {
    return 2;
  }
  if (rink?.has_hockey_vending || status.includes('vending') || status.includes('essentials only')) {
    return 1;
  }
  return 0;
}

// Signal #4: Determine whether a Tier 3 Full Pro Shop has been audited/confirmed vs. website-seeded
const NE_PACK_RE = /(ice house|bridgewater|danbury|sono|nexus|lemieux|ice line|harborcenter|rochester ice|tim hortons|adelard|exeter|new england sports center|northtown|cornerstone cfcu|woodbridge|boston sports institute|kraft fieldhouse|palm beach ice works|panthers iceden|baptist health|mount prospect|mt prospect|elk grove|rosemont|rockets|wolfpack|mid fairfield|jr\.? eagles|bk selects|jr\.? sabres|jr\.? comets|jr\.? flyers|penguins elite|mount st|spartans|florida surf|saints hockey)/i;
const DEV_LEAGUE_RE = /(ice house|bridgewater|danbury|sono|nexus|lemieux|ice line|harborcenter|rochester ice|adelard|exeter|usa hockey|belfor|patterson|farmington|shattuck|henderson|fifth third|romeoville|ohiohealth|centene|legacy20|ford ice|starcenter|south suburban|edge ice|ice den|great park|toyota sports|avalanche|rockets|wolfpack|mid fairfield|bk selects|jr\.? sabres|jr\.? comets|jr\.? flyers|penguins elite|mount st|spartans|compuware|little caesars|fox motors|honeybaked|culver|mission|reapers|blue jackets|aaa blues|capitols|jr\.? predators|stars elite|thunderbirds|okanagan|jr\.? coyotes|jr\.? ducks|jr\.? kings)/i;
const getRinkText = (r) => [r?.name, ...(r?.aliases || [])].join(' ');
const isNePackRink = (r) => NE_PACK_RE.test(getRinkText(r));
const isDevLeagueRink = (r) => DEV_LEAGUE_RE.test(getRinkText(r));

const hasDedicatedOffIce = (r) => Boolean(r?.off_ice_training) && !/^(none|indoor warm-up area|basic warm-up area|lobby warm-up area|concourse warm-up|warm-up area|large concourse warm-up)/i.test(r.off_ice_training.trim());
function isProShopVerified(rink) {
  return Boolean(rink?.pro_shop_verified_at);
}

// Progressive Blended Facility Condition Rating (1.0 - 5.0)
function getBlendedConditionRating(rink) {
  const seed = Number(rink?.condition_tier) || 3;
  const sum = Number(rink?.condition_rating_sum) || 0;
  const count = Number(rink?.condition_rating_count) || 0;
  return (seed * 5 + sum) / (5 + count);
}

// Report regulation sheets (including Olympic) separately from mini/studio rinks consistently across feed & detail views
// Extract individual regulation & mini sheet names for the detail pill, defaulting to Rink 1, Rink 2, etc.
function formatDetailSheetNames(rink) {
  const regCount = Math.max(1, Number(rink?.sheets) || 1);
  const rawNotes = String(rink?.sheet_temp_notes || '');
  const lowNotes = rawNotes.toLowerCase();
  const hasMini =
    Boolean(rink?.has_mini_rink) ||
    /\b(mini|studio|pond|gaudreau|puddle)\b/.test(lowNotes);

  const parenMatches = [...rawNotes.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
  const extractedNames = [];

  for (const group of parenMatches) {
    const lowGroup = group.toLowerCase();
    if (/mites|skills|standard|temps?/.test(lowGroup) && !/rink|sheet|pond|gaudreau|puddle|studio/.test(lowGroup)) {
      continue;
    }
    const parts = group
      .split(/\s*(?:&|,|\+|\band\b)\s*/i)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      if (!extractedNames.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
        extractedNames.push(part);
      }
    }
  }

  // Check for standalone named mini rink like "Gaudreau mini rink" or "Hatfield Ice Mini Rink"
  const standaloneMiniMatch = rawNotes.match(
    /\b([A-Z][A-Za-z0-9'’\-]+(?:\s+[A-Z][A-Za-z0-9'’\-]+){0,3}\s+(?:Mini\s+Rink|Pond|Puddle|Studio))\b/
  );
  if (standaloneMiniMatch) {
    const candidate = standaloneMiniMatch[1].trim();
    if (!extractedNames.some((existing) => existing.toLowerCase() === candidate.toLowerCase())) {
      extractedNames.push(candidate);
    }
  }

  if (extractedNames.length > 0) {
    return extractedNames.join(' · ');
  }

  const defaultRinks = Array.from({ length: regCount }, (_, idx) => `Rink ${idx + 1}`);
  if (hasMini) {
    const miniMatch = lowNotes.match(
      /(?:\+|incl\.?|plus|and)?\s*(\d+)\s*(?:studio\/|mini\/|training\/)*(?:mini|studio|pond|puddle)/
    );
    const miniCount = miniMatch ? Math.max(1, Number(miniMatch[1])) : 1;
    const miniLabels =
      miniCount === 1
        ? ['Mini Rink']
        : Array.from({ length: miniCount }, (_, idx) => `Mini Rink ${idx + 1}`);
    return [...defaultRinks, ...miniLabels].join(' · ');
  }

  return defaultRinks.join(' · ');
}

// Tailored, non-duplicative rink overview + practical orientation under the sheet-names pill
function formatRinkOverviewNote(rink) {
  const name = String(rink?.name || 'This rink').trim();
  const facilityType = String(rink?.facility_type || '').trim();
  const sheets = Math.max(1, Number(rink?.sheets) || 1);
  const notes = String(rink?.sheet_temp_notes || '');
  const notesLow = notes.toLowerCase();
  const offIceLow = String(rink?.off_ice_training || '').toLowerCase();
  const hasMini = Boolean(rink?.has_mini_rink) || /\b(mini|studio|pond|gaudreau|puddle)\b/.test(notesLow);
  const hasRoller = /roller\s+hockey/.test(`${notesLow} ${offIceLow}`) && /hollydell\s+north/i.test(name);

  let setting = '';
  if (/hollydell\s+north/i.test(name)) {
    setting = 'Separate Hollydell North building across from the main complex';
  } else if (/hollydell\s+ice\s+arena/i.test(name)) {
    setting = 'Main Hollydell ice complex';
  } else if (/club\s+at\s+woodbridge/i.test(name)) {
    setting = 'Health-club ice rink in Woodbridge';
  } else if (/woodbridge\s+community\s+center/i.test(name)) {
    setting = 'Municipal community-center ice rink in Woodbridge';
  } else if (facilityType && facilityType.toLowerCase() !== 'commercial') {
    setting = `${facilityType} ice rink`;
  } else if (sheets >= 3) {
    setting = `${sheets}-sheet ice complex`;
  } else if (sheets === 2) {
    setting = 'Two-sheet ice facility';
  } else {
    setting = 'Single-sheet ice facility';
  }

  const extras = [];
  if (hasRoller) extras.push('houses an indoor roller hockey rink with boards and glass');
  if (hasMini) extras.push('pairs full ice with dedicated smaller/training ice');

  const lead = extras.length > 0
    ? `${setting} that ${extras.join(' and ')}.`
    : `${setting}.`;

  const tip = hasMini || sheets > 1
    ? ''
    : '';

  return `${lead} ${tip}`;
}

function formatMainCardSheets(rink) {
  const regCount = Math.max(1, Number(rink?.sheets) || 1);
  const notes = (rink?.sheet_temp_notes || '').toLowerCase();
  const hasMiniSignal =
    Boolean(rink?.has_mini_rink) ||
    /\b(mini|studio|pond|gaudreau|puddle)\b/.test(notes);

  const regLabel = `${regCount} ${regCount === 1 ? 'Sheet' : 'Sheets'}`;
  if (!hasMiniSignal) {
    return regLabel;
  }

  const miniMatch = notes.match(
    /(?:\+|incl\.?|plus|and)?\s*(\d+)\s*(?:studio\/|mini\/|training\/)*(?:mini|studio|pond|puddle)/
  );
  const miniCount = miniMatch ? Math.max(1, Number(miniMatch[1])) : 1;
  const miniLabel = miniCount === 1 ? 'Mini' : 'Minis';
  return `${regLabel} · ${miniCount} ${miniLabel}`;
}

function normalizeFoodTierLabel(rink) {
  const raw = (rink?.food_options || '').trim();
  if (!raw) return 'Not Verified';
  const low = raw.toLowerCase();
  if (/sit[-\s]?down|full\s+restaurant|server/i.test(low)) return 'Full Sit-Down Restaurant';
  if (/elevated|full\s+menu|counter.*full|ice\s+vault/i.test(low)) return 'Elevated Food Counter';
  if (/grab\s*&\s*go|barebones|candy|chips|coffee\s+stand/i.test(low)) return 'Grab & Go / Coffee Stand';
  if (/vending\s*(machines?)?\s*only|no\s+on-?site\s+food/i.test(low) && !/snack|concession/i.test(low)) {
    return 'Snack & Drink Vending Only';
  }
  if (/snack\s*bar|concession|standard\s+rink/i.test(low)) return 'Standard Rink Snack Bar';
  return raw;
}

function hasStaffedFood(rink) {
  const label = normalizeFoodTierLabel(rink);
  return !['Not Verified', 'Vending Machines Only', 'None', 'No'].includes(label);
}

function hasOnSiteBar(rink) {
  const h = rink?.amenity_hours || {};
  return Boolean(
    rink?.has_bar_restaurant ||
    (typeof h.bar === 'string' && h.bar.trim().length > 0) ||
    (typeof h.bar_restaurant === 'string' &&
      h.bar_restaurant.trim().length > 0 &&
      !/^(none|no|n\/a)/i.test(h.bar_restaurant.trim()))
  );
}

function hasAnyHours(rink) {
  const h = rink?.amenity_hours;
  if (!h || typeof h !== 'object') return false;
  const hasStr = (v) =>
    typeof v === 'string' &&
    v.trim().length > 0 &&
    !/^(none|no|n\/a)\b/i.test(v.trim());
  return Boolean(
    hasStr(h.building) ||
    hasStr(h.pro_shop) ||
    hasStr(h.restaurant) ||
    hasStr(h.food) ||
    hasStr(h.bar) ||
    hasStr(h.snack_bar) ||
    hasStr(h.bar_restaurant)
  );
}

function encodeAlertMessage(cleanLabel, ttlTag, confirmations = 1) {
  return `${cleanLabel} [${ttlTag}] · ${confirmations} ${confirmations === 1 ? 'parent' : 'parents'}`;
}

function parseAlertMeta(alertRow) {
  const raw = alertRow?.message || '';
  const match = raw.match(/^(.*?)\s*\[(3h|4h|24h|48h|PERM)\](?:\s*·\s*(\d+)\s*parents?)?$/i);
  if (match) {
    const ttlTag = match[2].toUpperCase();
    const cleanLabel = match[1].trim();
    return {
      cleanLabel,
      stateKey: LABEL_TO_STATE_KEY[cleanLabel.toLowerCase()] || null,
      ttlTag,
      isPermanent: ttlTag === 'PERM' || alertRow.category === 'Permanent Closure',
      ttlHours:
        ttlTag === '3H' ? 3 : ttlTag === '4H' ? 4 : ttlTag === '24H' ? 24 : ttlTag === '48H' ? 48 : null,
      confirmations: Number(match[3]) || 1,
    };
  }
  const isPerm = alertRow.category === 'Permanent Closure';
  return {
    cleanLabel: raw,
    stateKey: LABEL_TO_STATE_KEY[raw.toLowerCase()] || null,
    ttlTag: isPerm ? 'PERM' : '24H',
    isPermanent: isPerm,
    ttlHours: isPerm ? null : 24,
    confirmations: 1,
  };
}

function formatTimeAgo(isoString) {
  if (!isoString) return 'Just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

class DetailSheetErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[RinkDetailErrorBoundary]', {
      rinkId: this.props.rinkId,
      rinkName: this.props.rinkName,
      error,
      componentStack: info?.componentStack,
    });
  }

  componentDidUpdate(prevProps) {
    if (prevProps.rinkId !== this.props.rinkId && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          onClick={this.props.onClose}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-400/40 bg-zinc-950 text-zinc-100 p-5 space-y-3 shadow-2xl"
          >
            <div className="text-sm font-extrabold text-rose-300">
              Rink Detail Render Error — {this.props.rinkName || 'Unknown Rink'} (ID: {this.props.rinkId ?? 'n/a'})
            </div>
            <p className="text-xs text-zinc-300 break-words font-mono bg-black/50 p-2.5 rounded-lg border border-white/10">
              {String(this.state.error?.message || this.state.error)}
            </p>
            <button
              type="button"
              onClick={this.props.onClose}
              className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function normalizeCommaString(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\s*,\s*/g, ", ")
    .replace(/(?:,\s*){2,}/g, ", ")
    .replace(/^(?:,\s*)+|(?:\s*,)+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function formatRinkDisplayAddress(rink) {
  if (!rink) return "";
  const rawAddr = normalizeCommaString(rink.address || "");
  const city = normalizeCommaString(rink.city || "");
  const state = (rink.state || "").trim().toUpperCase();
  if (!rawAddr) {
    return normalizeCommaString([city, state].filter(Boolean).join(", "));
  }
  const hasCity = city && rawAddr.toLowerCase().includes(city.toLowerCase());
  const hasState = state && new RegExp(`\\b${state}\\b`, "i").test(rawAddr);
  const parts = [rawAddr];
  if (!hasCity && city) parts.push(city);
  if (!hasState && state) parts.push(state);
  return normalizeCommaString(parts.join(", "));
}

export default function App() {
  const [rinks, setRinks] = useState([]);
  const [hockeyShops, setHockeyShops] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [expandRinkSessions, setExpandRinkSessions] = useState(false);
  const [sessionDayFilter, setSessionDayFilter] = useState('ALL');
  const [sessionTypeFilter, setSessionTypeFilter] = useState('ALL');
  const [flaggedSessionIds, setFlaggedSessionIds] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [pendingRinks, setPendingRinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // GPS Location State
  const [userCoords, setUserCoords] = useState(null); // { lat, lng }
  const [locatingGps, setLocatingGps] = useState(false);
  const [sortByDistance, setSortByDistance] = useState(false);
  const [facilityTypeFilter, setFacilityTypeFilter] = useState('ALL');
  const [dismissedAtRinkBannerId, setDismissedAtRinkBannerId] = useState(null);

  // Per-device Theme Mode (defaults to 'dark' Obsidian Mode)
  const [isLight, setIsLight] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'light';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isLight ? 'light' : 'dark');
    } catch {}
    const bgHex = isLight ? '#F3F5F8' : '#0B0C0E';
    document.body.style.backgroundColor = bgHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bgHex);
  }, [isLight]);

  const [cooldowns, setCooldowns] = useState(() => {
    try {
      const saved = localStorage.getItem(COOLDOWN_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [conditionVotes, setConditionVotes] = useState(() => {
    try {
      const saved = localStorage.getItem(CONDITION_VOTE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [watchedIds, setWatchedIds] = useState(() => {
    try {
      const saved = localStorage.getItem(WATCHED_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Filters (Dynamic across all 50 US states + Canadian provinces)
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL'); // 'ALL' | 'US' | 'CA'
  const [stateFilter, setStateFilter] = useState('ALL');
  const [openFilterMenu, setOpenFilterMenu] = useState(null);
  const [filterMenuLeft, setFilterMenuLeft] = useState(0);
  const filterRailRef = React.useRef(null);
  const [quickFilter, setQuickFilter] = useState('ALL');

  // Modals & Waze Submenu State
  const [selectedRink, setSelectedRink] = useState(null);
  const [navTarget, setNavTarget] = useState(null);
  const [preferredNavApp, setPreferredNavApp] = useState(() => {
    try {
      return localStorage.getItem('mrr_preferred_nav') || '';
    } catch {
      return '';
    }
  });
  const [rememberNavChoice, setRememberNavChoice] = useState(false);

  const getNavAppUrl = (appId, rinkObj) => {
    const destQuery = rinkObj.address
      ? `${rinkObj.name}, ${rinkObj.address}`
      : `${rinkObj.name}, ${rinkObj.city}, ${rinkObj.state}`;
    const encoded = encodeURIComponent(destQuery);
    if (appId === 'waze') return `https://waze.com/ul?q=${encoded}&navigate=yes`;
    if (appId === 'apple') return `https://maps.apple.com/?q=${encoded}`;
    return `https://www.google.com/maps/search/?api=1&query=${encoded}`;
  };

  const openRinkNavigation = (rinkObj, forcePicker = false) => {
    if (!forcePicker && preferredNavApp) {
      window.open(getNavAppUrl(preferredNavApp, rinkObj), '_blank', 'noopener,noreferrer');
      return;
    }
    setRememberNavChoice(Boolean(preferredNavApp));
    setNavTarget(rinkObj);
    pushModalHistory('nav');
  };

  const openBackupDestinationNav = (destObj) => {
    if (!destObj) return;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isAndroid = /Android/i.test(ua);
    const isApple = /iPhone|iPad|iPod|Macintosh/i.test(ua);

    let chosenApp = preferredNavApp;
    if (isAndroid && chosenApp === 'apple') {
      chosenApp = 'google';
    } else if (!chosenApp) {
      chosenApp = isApple ? 'apple' : 'google';
    }

    const destLat = destObj.latitude;
    const destLng = destObj.longitude;
    const hasLatLng =
      destLat !== null &&
      destLat !== undefined &&
      destLng !== null &&
      destLng !== undefined &&
      Number.isFinite(Number(destLat)) &&
      Number.isFinite(Number(destLng));

    const queryText = hasLatLng
      ? `${destLat},${destLng}`
      : destObj.address
      ? `${destObj.name}, ${destObj.address}`
      : `${destObj.name}, ${destObj.city || ''} ${destObj.state || ''}`.trim();

    const encoded = encodeURIComponent(queryText);
    let url = `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
    if (chosenApp === 'waze') {
      url = hasLatLng
        ? `https://waze.com/ul?ll=${encodeURIComponent(`${destLat},${destLng}`)}&navigate=yes`
        : `https://waze.com/ul?q=${encoded}&navigate=yes`;
    } else if (chosenApp === 'apple' && !isAndroid) {
      url = hasLatLng
        ? `https://maps.apple.com/?daddr=${encodeURIComponent(`${destLat},${destLng}`)}&dirflg=d`
        : `https://maps.apple.com/?daddr=${encoded}&dirflg=d`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const [showHoursModal, setShowHoursModal] = useState(false);
  const [hoursFocus, setHoursFocus] = useState('all');
  const [activeCategory, setActiveCategory] = useState(null);
  const [expandRinkAlerts, setExpandRinkAlerts] = useState(false);

  // Live Reports Modal State
  const [showLiveReportsModal, setShowLiveReportsModal] = useState(false);
  const [liveReportSort, setLiveReportSort] = useState('WATCHED');
  const [liveReportCategory, setLiveReportCategory] = useState('ALL');

  const [showAddRink, setShowAddRink] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);

  // Mobile Gesture & History Back-Button State
  const rinkSheetRef = useRef(null);
  const touchStartRef = useRef({ x: 0, y: 0, scrollTop: 0, time: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const historyDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);

  // Founder Admin Modal State
  const [showAdminPinModal, setShowAdminPinModal] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminPhotoRinkId, setAdminPhotoRinkId] = useState('');
  const [uploadingExterior, setUploadingExterior] = useState(false);

  // Founder Admin Sheet, Parking, Pro Shop Tier & Facility Notes Editor State
  const [adminNotesRinkId, setAdminNotesRinkId] = useState('');
  const [adminSheetsCount, setAdminSheetsCount] = useState(1);
  const [adminSheetNotesText, setAdminSheetNotesText] = useState('');
  const [adminParkingSize, setAdminParkingSize] = useState('Standard Lot');
  const [adminProShopTier, setAdminProShopTier] = useState(3);
  const [savingSheetNotes, setSavingSheetNotes] = useState(false);

  // Founder Admin Amenity Hours Editor State
  const [adminHoursRinkId, setAdminHoursRinkId] = useState('');
  const [adminHoursForm, setAdminHoursForm] = useState({
    building: '',
    pro_shop: '',
    restaurant: '',
    food: '',
    bar: '',
  });
  const [savingHours, setSavingHours] = useState(false);
  const [adminOpenSections, setAdminOpenSections] = useState({
    editRinkInfo: false,
    uploadPhoto: false,
    addShop: false,
  });
  const [savingRinkInfo, setSavingRinkInfo] = useState(false);

  const toggleAdminSection = (key) => {
    setAdminOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Founder Admin Add Standalone Hockey Shop State (US + Canada)
  const [newShop, setNewShop] = useState({
    name: '',
    chain: '',
    address: '',
    city: '',
    state: '',
    country: 'US',
    latitude: '',
    longitude: '',
    notes: '',
  });
  const [savingShop, setSavingShop] = useState(false);
  const [geocodingShop, setGeocodingShop] = useState(false);

  // Add Rink Form State (US + Canada)
  const [newRink, setNewRink] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    country: 'US',
    sheets: 1,
    parkingSize: 'Standard Lot',
    notes: '',
  });
  const [submittingRink, setSubmittingRink] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  }, []);

  // Request user GPS coordinates
  const requestUserLocation = useCallback(
    ({ enableMainDistanceSort = false, enableLivePulseDistanceSort = false, silent = false } = {}) => {
      if (!navigator.geolocation) {
        if (!silent) showToast('GPS location is not supported on this device/browser.');
        return;
      }

      setLocatingGps(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setUserCoords(coords);
          setLocatingGps(false);

          if (enableMainDistanceSort) {
            setSortByDistance(true);
            setCountryFilter('ALL');
            setStateFilter('ALL');
            if (!silent) showToast('📍 Sorted rinks closest to your location');
          }
          if (enableLivePulseDistanceSort) {
            setLiveReportSort('NEAREST');
            if (!silent) showToast('📍 Sorted live reports closest to you');
          }
        },
        (err) => {
          setLocatingGps(false);
          if (!silent) {
            if (err.code === 1) {
              showToast('Location permission denied — enable location in browser settings.');
            } else {
              showToast('Could not detect GPS location right now.');
            }
          }
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    },
    [showToast]
  );

  useEffect(() => {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            requestUserLocation({ silent: true });
          }
        })
        .catch(() => {});
    }
  }, [requestUserLocation]);

  const handleNearMePillClick = () => {
    if (sortByDistance) {
      setSortByDistance(false);
      showToast('Sorted by 100-pt Rink Score');
      return;
    }

    if (userCoords) {
      setSortByDistance(true);
      setCountryFilter('ALL');
      setStateFilter('ALL');
      showToast('📍 Sorted rinks closest to your location');
    } else {
      requestUserLocation({ enableMainDistanceSort: true });
    }
  };

  const handleLivePulseNearestClick = () => {
    if (userCoords) {
      setLiveReportSort('NEAREST');
    } else {
      requestUserLocation({ enableLivePulseDistanceSort: true });
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }

      if (historyDepthRef.current > 0) {
        historyDepthRef.current -= 1;
      }

      if (navTarget) {
        setNavTarget(null);
        return;
      }
      if (showHoursModal) {
        setShowHoursModal(false);
        return;
      }
      if (selectedRink) {
        setSelectedRink(null);
        setActiveCategory(null);
        setExpandRinkAlerts(false);
        setExpandRinkSessions(false);
        setDragOffset({ x: 0, y: 0 });
        return;
      }
      if (showLiveReportsModal) {
        setShowLiveReportsModal(false);
        return;
      }
      if (showAddRink) {
        setShowAddRink(false);
        return;
      }
      if (showLegalModal) {
        setShowLegalModal(false);
        return;
      }
      if (showAdminPinModal) {
        setShowAdminPinModal(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    navTarget,
    showHoursModal,
    selectedRink,
    showLiveReportsModal,
    showAddRink,
    showLegalModal,
    showAdminPinModal,
  ]);

  const pushModalHistory = (name) => {
    try {
      window.history.pushState({ mrrModal: name }, '');
      historyDepthRef.current += 1;
    } catch {}
  };

  const popModalHistory = () => {
    if (historyDepthRef.current > 0) {
      historyDepthRef.current -= 1;
      ignoringPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = false;
      }
    }
  };

  const toggleWatchRink = (e, rink) => {
    if (e) e.stopPropagation();
    setWatchedIds((prev) => {
      const exists = prev.includes(rink.id);
      const next = exists ? prev.filter((id) => id !== rink.id) : [...prev, rink.id];
      try {
        localStorage.setItem(WATCHED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      showToast(
        exists
          ? `Removed ${rink.name} from Weekend Watchlist`
          : `⭐ Watching ${rink.name} for weekend updates`
      );
      return next;
    });
  };

  const getRemainingCooldownMins = (rinkId, optionId) => {
    const key = `${rinkId}_${optionId}`;
    const lastTs = cooldowns[key];
    if (!lastTs) return 0;
    const remaining = COOLDOWN_MS - (Date.now() - lastTs);
    return remaining > 0 ? Math.ceil(remaining / 60000) : 0;
  };

  const recordCooldown = (rinkId, optionId) => {
    const key = `${rinkId}_${optionId}`;
    const updated = { ...cooldowns, [key]: Date.now() };
    setCooldowns(updated);
    try {
      localStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const getLocalTodayStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const formatSessionTime12h = (timeStr) => {
    if (!timeStr) return '';
    const [hStr, mStr] = String(timeStr).split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${ampm}`;
  };

  const formatSessionFreshness = (isoStr) => {
    if (!isoStr) return 'Live 14-Day Feed';
    const diffMs = Date.now() - new Date(isoStr).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return 'Verified just now';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `Verified ${Math.max(1, mins)}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Verified ${hrs}h ago`;
    return `Verified ${Math.floor(hrs / 24)}d ago`;
  };

  const handleFlagSessionChange = async (e, rink, session) => {
    e.stopPropagation();
    const key = String(session.id || session.unique_fingerprint);
    if (flaggedSessionIds[key]) return;
    setFlaggedSessionIds((prev) => ({ ...prev, [key]: 'saving' }));
    try {
      const dayLabel = formatSessionDayLabel(session.session_date);
      const timeLabel = formatSessionTime12h(session.start_time);
      const message = `Schedule Change Reported: ${session.title} (${dayLabel} at ${timeLabel}) may be changed or canceled.`;
      const { error } = await supabase.from('rink_alerts').insert([
        { rink_id: rink.id, category: 'schedule', message, score_impact: 0, status: 'active' },
      ]);
      if (error) throw error;
      setFlaggedSessionIds((prev) => ({ ...prev, [key]: 'done' }));
      fetchData();
    } catch (err) {
      console.error('Failed to report schedule change:', err);
      setFlaggedSessionIds((prev) => ({ ...prev, [key]: 'error' }));
    }
  };

  const formatSessionDayLabel = (dateStr) => {
    if (!dateStr) return '';
    const today = getLocalTodayStr();
    const tomDate = new Date();
    tomDate.setDate(tomDate.getDate() + 1);
    const tomorrow = `${tomDate.getFullYear()}-${String(tomDate.getMonth() + 1).padStart(2, '0')}-${String(tomDate.getDate()).padStart(2, '0')}`;
    if (dateStr === today) return 'Today';
    if (dateStr === tomorrow) return 'Tomorrow';
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // Load rinks + hockey_shops + alerts
  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const todayStr = getLocalTodayStr();
      const [rinksRes, alertsRes, shopsRes, sessionsRes] = await Promise.all([
        supabase.from('rinks').select('*').order('live_score', { ascending: false }),
        supabase
          .from('rink_alerts')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('hockey_shops').select('*'),
        supabase
          .from('sessions')
          .select('*')
          .gte('session_date', todayStr)
          .order('session_date', { ascending: true })
          .order('start_time', { ascending: true })
          .limit(500),
      ]);

      if (rinksRes.error) throw rinksRes.error;
      if (alertsRes.error) throw alertsRes.error;
      if (!shopsRes.error && shopsRes.data) {
        setHockeyShops(shopsRes.data);
      }
      if (!sessionsRes.error && sessionsRes.data) {
        setSessions(sessionsRes.data);
      }

      const now = Date.now();
      const validAlerts = [];
      const expiredAlerts = [];

      (alertsRes.data || []).forEach((al) => {
        const meta = parseAlertMeta(al);
        if (!meta.isPermanent && meta.ttlHours && al.created_at) {
          const ageMs = now - new Date(al.created_at).getTime();
          if (ageMs > meta.ttlHours * 60 * 60 * 1000) {
            expiredAlerts.push(al);
            return;
          }
        }
        validAlerts.push(al);
      });

      let workingRinks = (rinksRes.data || []).map((r) => {
        const rawRating = String(r.inside_temp_rating || '');
        const cleanedRating = rawRating
          .replace(/^[\s🥶❄️🧊]+/, '')
          .replace(/\s*\([+-]?\d+\s*pts?\)/gi, '')
          .trim();
        const isProperBarn = /proper\s*barn/i.test(cleanedRating);
        const prevPenalty = Number(r.cold_penalty || 0);
        if (isProperBarn && prevPenalty < 0) {
          const restorePts = Math.abs(prevPenalty);
          return {
            ...r,
            inside_temp_rating: cleanedRating || 'Proper Barn',
            cold_penalty: 0,
            base_score: typeof r.base_score === 'number' ? Math.min(100, r.base_score + restorePts) : r.base_score,
            live_score: typeof r.live_score === 'number' ? Math.min(100, r.live_score + restorePts) : r.live_score,
          };
        }
        return cleanedRating && cleanedRating !== rawRating
          ? { ...r, inside_temp_rating: cleanedRating }
          : r;
      });

      if (expiredAlerts.length > 0) {
        const expiredIds = expiredAlerts.map((a) => a.id);
        await supabase.from('rink_alerts').update({ status: 'expired' }).in('id', expiredIds);

        const scoreAdjustments = {};
        expiredAlerts.forEach((a) => {
          if (a.score_impact) {
            scoreAdjustments[a.rink_id] = (scoreAdjustments[a.rink_id] || 0) - a.score_impact;
          }
        });

        for (const [rinkId, deltaBack] of Object.entries(scoreAdjustments)) {
          if (deltaBack !== 0) {
            const target = workingRinks.find((r) => String(r.id) === String(rinkId));
            if (target) {
              const restored = Math.max(0, Math.min(100, target.live_score + deltaBack));
              await supabase
                .from('rinks')
                .update({ live_score: restored, updated_at: new Date().toISOString() })
                .eq('id', target.id);
              target.live_score = restored;
            }
          }
        }
      }

      setRinks(workingRinks);
      setAlerts(validAlerts);

      if (selectedRink) {
        const refreshed = workingRinks.find((r) => r.id === selectedRink.id);
        if (refreshed) setSelectedRink(refreshed);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not load rinks from Supabase.');
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingRinks = async () => {
    try {
      const { data } = await supabase
        .from('pending_rinks')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(25);
      setPendingRinks(data || []);
    } catch {}
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Dynamically discover active countries and US States / Canadian Provinces in the DB
  const hasCanadianRinks = useMemo(
    () => rinks.some((r) => (r.country || 'US') === 'CA'),
    [rinks]
  );

  const availableRegions = useMemo(() => {
    const uniqueRegions = Array.from(
      new Set(
        rinks
          .filter((r) => countryFilter === 'ALL' || (r.country || 'US') === countryFilter)
          .map((r) => (r.state || '').trim().toUpperCase())
          .filter((code) => code.length === 2)
      )
    ).sort();
    return ['ALL', ...uniqueRegions];
  }, [rinks, countryFilter]);

  const rinksWithDistance = useMemo(() => {
    return rinks.map((r) => ({
      ...r,
      distanceMiles: userCoords
        ? calculateDistanceMiles(userCoords.lat, userCoords.lng, r.latitude, r.longitude)
        : null,
    }));
  }, [rinks, userCoords]);

  const atCurrentRink = useMemo(() => {
    if (!userCoords || rinksWithDistance.length === 0) return null;
    let closest = null;
    for (const r of rinksWithDistance) {
      if (r.distanceMiles !== null && r.distanceMiles <= AT_RINK_RADIUS_MILES) {
        if (!closest || r.distanceMiles < closest.distanceMiles) {
          closest = r;
        }
      }
    }
    if (closest && closest.id === dismissedAtRinkBannerId) return null;
    return closest;
  }, [userCoords, rinksWithDistance, dismissedAtRinkBannerId]);

  const sessionsByRinkId = useMemo(() => {
    const map = new Map();
    const todayStr = getLocalTodayStr();
    const tomDate = new Date();
    tomDate.setDate(tomDate.getDate() + 1);
    const tomorrowStr = `${tomDate.getFullYear()}-${String(tomDate.getMonth() + 1).padStart(2, '0')}-${String(tomDate.getDate()).padStart(2, '0')}`;
    const nowHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}:00`;
    for (const s of sessions) {
      if (s.session_date === todayStr && (s.end_time || s.start_time) && (s.end_time || s.start_time) < nowHHMM) continue;
      if (quickFilter === 'STICK_PUCK') {
        if (sessionDayFilter === 'TODAY' && s.session_date !== todayStr) continue;
        if (sessionDayFilter === 'TOMORROW' && s.session_date !== tomorrowStr) continue;
        if (sessionTypeFilter === 'STICK_PUCK' && s.session_type !== 'Stick & Puck') continue;
        if (sessionTypeFilter === 'OPEN_HOCKEY' && s.session_type !== 'Open Hockey') continue;
      }
      const key = String(s.rink_id);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(s);
    }
    return map;
  }, [sessions, quickFilter, sessionDayFilter, sessionTypeFilter]);

  const stickPuckRinkCount = useMemo(() => {
    let count = 0;
    for (const r of rinksWithDistance) {
      if (countryFilter !== 'ALL' && (r.country || 'US') !== countryFilter) continue;
      if (stateFilter !== 'ALL' && r.state !== stateFilter) continue;
      if (facilityTypeFilter !== 'ALL') {
        const ft = String(r.facility_type || 'Commercial').trim();
        if (facilityTypeFilter === 'Outdoor') {
          const notesBlob = [
            r.facility_type,
            r.inside_temp_rating,
            r.sheet_temp_notes,
            r.viewing_comfort,
            r.parking_bag_drop,
            r.nearby_fallback_notes,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          const explicitIndoor = /\b(fully\s+)?indoor\b|\benclosed\b|\bheated\s+indoor\b/.test(notesBlob) && !/outdoor/.test(notesBlob);
          const isOutdoor =
            /^outdoor$/i.test(ft) ||
            /\boutdoor\b|\bopen[ -]air\b|\bno roof\b|\bopen wall|\bmissing wall|\bwall missing\b|\bexposed to wind\b/.test(notesBlob);
          if (explicitIndoor || !isOutdoor) continue;
        } else if (ft !== facilityTypeFilter) {
          continue;
        }
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
          r.name.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q) ||
          r.state.toLowerCase().includes(q) ||
          (Array.isArray(r.aliases) && r.aliases.some((a) => String(a).toLowerCase().includes(q)));
        if (!matchesSearch) continue;
      }
      const rinkSessions = sessionsByRinkId.get(String(r.id)) || [];
      if (rinkSessions.some((s) => s.session_type === 'Stick & Puck')) {
        count += 1;
      }
    }
    return count;
  }, [rinksWithDistance, countryFilter, stateFilter, facilityTypeFilter, searchQuery, sessionsByRinkId]);

  const filteredRinks = useMemo(() => {
    return rinksWithDistance
      .filter((r) => {
        if (countryFilter !== 'ALL' && (r.country || 'US') !== countryFilter) return false;
        if (stateFilter !== 'ALL' && r.state !== stateFilter) return false;
        if (facilityTypeFilter !== 'ALL') {
          const ft = String(r.facility_type || 'Commercial').trim();
          if (facilityTypeFilter === 'Outdoor') {
            const notesBlob = [
              r.facility_type,
              r.inside_temp_rating,
              r.sheet_temp_notes,
              r.viewing_comfort,
              r.parking_bag_drop,
              r.nearby_fallback_notes,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            const explicitIndoor = /\b(fully\s+)?indoor\b|\benclosed\b|\bheated\s+indoor\b/.test(notesBlob) && !/outdoor/.test(notesBlob);
            const isOutdoor =
              /^outdoor$/i.test(ft) ||
              /\boutdoor\b|\bopen[ -]air\b|\bno roof\b|\bopen wall|\bmissing wall|\bwall missing\b|\bexposed to wind\b/.test(notesBlob);
            if (explicitIndoor || !isOutdoor) return false;
          } else if (ft !== facilityTypeFilter) {
            return false;
          }
        }
        if (quickFilter === 'WATCHED' && !watchedIds.includes(r.id)) return false;
        if (quickFilter === 'SHOP' && getHockeyServiceTier(r) < 2) return false;
        if (quickFilter === 'COLD') {
          const tempBlob = `${r.inside_temp_rating || ''} ${r.sheet_temp_notes || ''}`.toLowerCase();
          const hasColdSignal =
            Number(r.cold_penalty || 0) < 0 ||
            /\bcold\b|\bicebox\b|\bfreezing\b|\bfrigid\b|\bexposed to wind\b/.test(tempBlob);
          if (!hasColdSignal) return false;
        }
        if (quickFilter === 'BAR' && !r.has_bar_restaurant) return false;
        if (quickFilter === 'OFF_ICE' && !hasDedicatedOffIce(r)) return false;
        if (quickFilter === 'VERIFIED' && !Boolean(r.amenity_hours?.updated_at)) return false;
        if (quickFilter === 'LIVEBARN' && !/livebarn/i.test(String(r.streaming_provider || ''))) return false;
        if (quickFilter === 'BLACKBEAR' && !/black\s*bear/i.test(String(r.streaming_provider || ''))) return false;
        if (quickFilter === 'FLOHOCKEY' && !/flohockey/i.test(String(r.streaming_provider || ''))) return false;
        if (quickFilter === 'MULTISHEET' && (Number(r.sheets) || 1) < 2) return false;
        if (quickFilter === 'SHOWCASE' && !isNePackRink(r) && !isDevLeagueRink(r)) return false;
        if (quickFilter === 'STICK_PUCK' && !(sessionsByRinkId.get(String(r.id))?.length > 0)) return false;
        if (searchQuery.trim() !== '') {
          const q = searchQuery.toLowerCase();
          return (
            r.name.toLowerCase().includes(q) ||
            r.city.toLowerCase().includes(q) ||
            r.state.toLowerCase().includes(q) ||
            (Array.isArray(r.aliases) && r.aliases.some((a) => String(a).toLowerCase().includes(q)))
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortByDistance && userCoords) {
          const distA = a.distanceMiles !== null ? a.distanceMiles : Number.POSITIVE_INFINITY;
          const distB = b.distanceMiles !== null ? b.distanceMiles : Number.POSITIVE_INFINITY;
          if (distA !== distB) return distA - distB;
        }
        return b.live_score - a.live_score;
      });
  }, [rinksWithDistance, countryFilter, stateFilter, facilityTypeFilter, quickFilter, searchQuery, watchedIds, sortByDistance, userCoords, sessionsByRinkId]);

  const sortedLiveReports = useMemo(() => {
    const rinkMap = new Map(rinksWithDistance.map((r) => [r.id, r]));

    return alerts
      .filter((al) => {
        if (liveReportCategory === 'ALL') return true;
        return al.category === liveReportCategory;
      })
      .sort((a, b) => {
        const timeA = new Date(a.created_at || 0).getTime();
        const timeB = new Date(b.created_at || 0).getTime();

        if (liveReportSort === 'NEAREST' && userCoords) {
          const rinkA = rinkMap.get(a.rink_id);
          const rinkB = rinkMap.get(b.rink_id);
          const distA =
            rinkA && rinkA.distanceMiles !== null ? rinkA.distanceMiles : Number.POSITIVE_INFINITY;
          const distB =
            rinkB && rinkB.distanceMiles !== null ? rinkB.distanceMiles : Number.POSITIVE_INFINITY;
          if (distA !== distB) return distA - distB;
          return timeB - timeA;
        }
        if (liveReportSort === 'WATCHED') {
          const aWatched = watchedIds.includes(a.rink_id) ? 1 : 0;
          const bWatched = watchedIds.includes(b.rink_id) ? 1 : 0;
          if (bWatched !== aWatched) return bWatched - aWatched;
          return timeB - timeA;
        }
        if (liveReportSort === 'IMPACT') {
          const aImpact = a.score_impact || 0;
          const bImpact = b.score_impact || 0;
          if (aImpact !== bImpact) return aImpact - bImpact;
          return timeB - timeA;
        }
        return timeB - timeA;
      });
  }, [alerts, liveReportCategory, liveReportSort, watchedIds, rinksWithDistance, userCoords]);

  // ============================================================================
  // NORTH AMERICA PRO SHOP / SHARPENING RESCUE (US + Canada)
  // Shown for Tier 0/1/2 rinks AND Unverified Tier 3 rinks (Signal #4 protection)
  // ============================================================================
function formatDriveTimeAndMiles(miles, country = 'US') {
  if (miles === null || miles === undefined || !Number.isFinite(miles)) return '';
  const estimatedMinutes = Math.max(1, Math.round((miles / 30) * 60));
  const exactDistance =
    country === 'CA'
      ? `${(miles * 1.609344).toFixed(1)} km`
      : `${miles.toFixed(1)} mi`;
  return `~${estimatedMinutes} min drive (${exactDistance})`;
}

  const nearbyGearSupport = useMemo(() => {
    if (!selectedRink) return null;
    const tier = getHockeyServiceTier(selectedRink);
    const verified = isProShopVerified(selectedRink);
    if (tier === 3 && verified) return null;

    const hasFullGearShop = tier === 3 && verified;
    if (hasFullGearShop) return null;

    const rinkCountry = selectedRink.country || 'US';
    // 30-minute maximum drive window (~15 miles at ~30 mph average driving speed)
    const maxThirtyMinDriveMiles = BIG_BOX_FALLBACK_RADIUS_MILES;
    const hasCoords =
      selectedRink.latitude !== null &&
      selectedRink.latitude !== undefined &&
      selectedRink.longitude !== null &&
      selectedRink.longitude !== undefined;

    let closestRetailShop = null;
    let closestVerifiedRinkShop = null;

    if (hasCoords) {
      for (const shop of hockeyShops) {
        const d = calculateDistanceMiles(
          selectedRink.latitude,
          selectedRink.longitude,
          shop.latitude,
          shop.longitude
        );
        const sameShopState =
          !selectedRink.state ||
          !shop.state ||
          String(selectedRink.state).trim().toUpperCase() === String(shop.state).trim().toUpperCase();
        if (
          d !== null &&
          sameShopState &&
          d <= maxThirtyMinDriveMiles &&
          (!closestRetailShop || d < closestRetailShop.milesAway)
        ) {
          closestRetailShop = { ...shop, milesAway: d };
        }
      }

      if (!closestRetailShop) {
        for (const candidate of rinksWithDistance) {
          if (candidate.id === selectedRink.id) continue;
          if (!isProShopVerified(candidate)) continue;
          if (getHockeyServiceTier(candidate) < 2) continue;
          const d = calculateDistanceMiles(
            selectedRink.latitude,
            selectedRink.longitude,
            candidate.latitude,
            candidate.longitude
          );
          const sameCandidateState =
            !selectedRink.state ||
            !candidate.state ||
            String(selectedRink.state).trim().toUpperCase() === String(candidate.state).trim().toUpperCase();
          if (
            d !== null &&
            sameCandidateState &&
            d <= maxThirtyMinDriveMiles &&
            (!closestVerifiedRinkShop || d < closestVerifiedRinkShop.milesAway)
          ) {
            closestVerifiedRinkShop = { ...candidate, milesAway: d };
          }
        }
      }
    }

    const hasThirtyMinShopOption = Boolean(closestRetailShop || closestVerifiedRinkShop);

    return {
      rinkCountry,
      closestRetailShop,
      closestVerifiedRinkShop,
      hasThirtyMinShopOption,
      retailChainSearchQuery:
        rinkCountry === 'CA'
          ? `Pro Hockey Life or Source For Sports or local hockey shop near ${selectedRink.city} ${selectedRink.state}`
          : `Pure Hockey or MonkeySports or XHockeyProducts or local hockey shop near ${selectedRink.city} ${selectedRink.state}`,
    };
  }, [selectedRink, hockeyShops, rinksWithDistance]);

  const handleRateCondition = async (rink, stars) => {
    if (busyAction) return;

    const prevVote = conditionVotes[rink.id];
    const seed = Number(rink.condition_tier) || 3;
    const oldSum = Number(rink.condition_rating_sum) || 0;
    const oldCount = Number(rink.condition_rating_count) || 0;

    const newSum = prevVote ? oldSum - prevVote + stars : oldSum + stars;
    const newCount = prevVote ? oldCount : oldCount + 1;

    const oldBlended = (seed * 5 + oldSum) / (5 + oldCount);
    const newBlended = (seed * 5 + newSum) / (5 + newCount);

    const oldPts = Math.round(oldBlended * 3.5);
    const newPts = Math.round(newBlended * 3.5);
    const ptsDelta = newPts - oldPts;

    const nextBaseline = Math.max(0, Math.min(100, rink.baseline_score + ptsDelta));
    const nextLive = Math.max(0, Math.min(100, rink.live_score + ptsDelta));

    setBusyAction(true);
    try {
      const { error } = await supabase
        .from('rinks')
        .update({
          condition_rating_sum: newSum,
          condition_rating_count: newCount,
          baseline_score: nextBaseline,
          live_score: nextLive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', rink.id);

      if (error) throw error;

      const updatedVotes = { ...conditionVotes, [rink.id]: stars };
      setConditionVotes(updatedVotes);
      try {
        localStorage.setItem(CONDITION_VOTE_STORAGE_KEY, JSON.stringify(updatedVotes));
      } catch {}

      showToast(`Facility condition rated ${stars}/5 (${CONDITION_LABELS[stars]})`);
      await fetchData();
    } catch (err) {
      showToast('Could not save condition rating: ' + err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleWazeOptionTap = async (rink, categoryObj, option) => {
    if (busyAction) return;

    const minsLeft = getRemainingCooldownMins(rink.id, option.id);
    if (minsLeft > 0) {
      showToast(`Already logged — available again in ${minsLeft}m.`);
      return;
    }

    if (option.type === 'facility_fact') {
      setBusyAction(true);
      try {
        const currentConfirms = Number(rink.corner_mats_confirmations) || 0;
        const nextConfirms = Math.max(0, currentConfirms + (option.matDelta || 0));
        const isNowVerified = nextConfirms >= CORNER_MATS_THRESHOLD;

        const { error: factErr } = await supabase
          .from('rinks')
          .update({
            corner_mats_confirmations: nextConfirms,
            corner_padded_mats: isNowVerified,
            updated_at: new Date().toISOString(),
          })
          .eq('id', rink.id);

        if (factErr) throw factErr;

        recordCooldown(rink.id, option.id);
        setActiveCategory(null);

        if (option.matDelta > 0) {
          showToast(
            isNowVerified
              ? `✓ Corner Mats verified (${nextConfirms}/${CORNER_MATS_THRESHOLD} parents)! Badge live on card.`
              : `Logged! (${nextConfirms}/${CORNER_MATS_THRESHOLD} confirmations needed to verify Corner Mats badge)`
          );
        } else {
          showToast(
            isNowVerified
              ? `Logged bare concrete report (${nextConfirms} confirmations remaining).`
              : `Logged bare concrete corners (${nextConfirms}/${CORNER_MATS_THRESHOLD} confirmations).`
          );
        }

        await fetchData();
      } catch (err) {
        showToast('Error updating facility info: ' + err.message);
      } finally {
        setBusyAction(false);
      }
      return;
    }

    if (option.type === 'shop_tier_fact') {
      const currentTier = getHockeyServiceTier(rink);
      if (currentTier <= 2) {
        showToast('This rink is already listed as Sharpening & Essentials Only (no full gear).');
        setActiveCategory(null);
        return;
      }

      setBusyAction(true);
      try {
        const nextConfirms = (Number(rink.shop_essentials_confirmations) || 0) + 1;
        const shouldDowngrade = nextConfirms >= SHOP_ESSENTIALS_THRESHOLD;
        const nowIso = new Date().toISOString();

        const updates = {
          shop_essentials_confirmations: nextConfirms,
          updated_at: nowIso,
        };

        if (shouldDowngrade) {
          updates.pro_shop_tier = 2;
          updates.pro_shop_status = SHOP_TIER_STATUS_TEXT[2];
          updates.pro_shop_verified_at = nowIso;
          updates.baseline_score = Math.max(0, rink.baseline_score - 3);
          updates.live_score = Math.max(0, rink.live_score - 3);
        }

        const { error: shopFactErr } = await supabase
          .from('rinks')
          .update(updates)
          .eq('id', rink.id);

        if (shopFactErr) throw shopFactErr;

        recordCooldown(rink.id, option.id);
        setActiveCategory(null);

        showToast(
          shouldDowngrade
            ? `✓ Confirmed (${nextConfirms}/${SHOP_ESSENTIALS_THRESHOLD}): Updated to Sharpening & Essentials Only (-3 pts).`
            : `Logged! (${nextConfirms}/${SHOP_ESSENTIALS_THRESHOLD} parent confirmations needed to downgrade Full Pro Shop)`
        );

        await fetchData();
      } catch (err) {
        showToast('Error updating pro shop tier: ' + err.message);
      } finally {
        setBusyAction(false);
      }
      return;
    }

    const rinkActiveAlerts = alerts.filter((al) => al.rink_id === rink.id);
    const exactMatch = rinkActiveAlerts.find(
      (al) => parseAlertMeta(al).cleanLabel.toLowerCase() === option.label.toLowerCase()
    );

    setBusyAction(true);
    try {
      if (exactMatch) {
        const meta = parseAlertMeta(exactMatch);
        const nextCount = meta.confirmations + 1;
        const updatedMsg = encodeAlertMessage(meta.cleanLabel, meta.ttlTag, nextCount);

        const { error: confErr } = await supabase
          .from('rink_alerts')
          .update({ message: updatedMsg })
          .eq('id', exactMatch.id);

        if (confErr) throw confErr;

        recordCooldown(rink.id, option.id);
        setActiveCategory(null);
        showToast(`Status confirmed (${nextCount} parents).`);
        await fetchData();
        return;
      }

      const conflictingAlerts = option.stateKey
        ? rinkActiveAlerts.filter((al) => parseAlertMeta(al).stateKey === option.stateKey)
        : [];

      let netScoreDelta = option.impact || 0;

      if (conflictingAlerts.length > 0) {
        const conflictIds = conflictingAlerts.map((c) => c.id);
        const refundedPts = conflictingAlerts.reduce(
          (sum, c) => sum - (c.score_impact || 0),
          0
        );
        netScoreDelta += refundedPts;

        const { error: supersedeErr } = await supabase
          .from('rink_alerts')
          .update({ status: 'superseded' })
          .in('id', conflictIds);

        if (supersedeErr) throw supersedeErr;
      }

      const isPerm = option.type === 'permanent';
      const ttlTag = isPerm ? 'PERM' : `${option.ttlHours || 24}h`;
      const dbCategory = isPerm ? 'Permanent Closure' : categoryObj.id;
      const encodedMsg = encodeAlertMessage(option.label, ttlTag, 1);

      const { error: alertErr } = await supabase.from('rink_alerts').insert([
        {
          rink_id: rink.id,
          category: dbCategory,
          message: encodedMsg,
          score_impact: option.impact,
          status: 'active',
        },
      ]);
      if (alertErr) throw alertErr;

      if (netScoreDelta !== 0) {
        const updatedScore = Math.max(0, Math.min(100, rink.live_score + netScoreDelta));
        const { error: updateErr } = await supabase
          .from('rinks')
          .update({ live_score: updatedScore, updated_at: new Date().toISOString() })
          .eq('id', rink.id);
        if (updateErr) throw updateErr;
      }

      recordCooldown(rink.id, option.id);
      setActiveCategory(null);

      if (isPerm) {
        showToast(`Permanent closure flagged for Admin review (-3 pt hold applied).`);
      } else if (conflictingAlerts.length > 0) {
        showToast(`Status updated to "${option.label}" (${netScoreDelta > 0 ? `+${netScoreDelta}` : netScoreDelta} pts).`);
      } else if (option.impact === 0) {
        showToast(`Heads-up info tag posted (0 pts).`);
      } else {
        showToast(
          `Status updated (${option.impact > 0 ? `+${option.impact}` : option.impact} pts) for ${rink.name}`
        );
      }

      await fetchData();
    } catch (err) {
      showToast('Error saving update: ' + err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleResolveAlert = async (rink, alertItem, byStaff = false) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const { error: resolveErr } = await supabase
        .from('rink_alerts')
        .update({ status: byStaff ? 'resolved_by_staff' : 'resolved' })
        .eq('id', alertItem.id);

      if (resolveErr) throw resolveErr;

      const restoredScore = Math.max(
        0,
        Math.min(100, rink.live_score - (alertItem.score_impact || 0))
      );

      const { error: scoreErr } = await supabase
        .from('rinks')
        .update({ live_score: restoredScore, updated_at: new Date().toISOString() })
        .eq('id', rink.id);

      if (scoreErr) throw scoreErr;

      const deltaBack = -(alertItem.score_impact || 0);

      showToast(
        deltaBack !== 0
          ? `Status cleared (${deltaBack > 0 ? `+${deltaBack}` : deltaBack} pts restored)`
          : `Status cleared`
      );
      await fetchData();
    } catch (err) {
      showToast('Could not clear status: ' + err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAdminApproveClosure = async (alertItem) => {
    const targetRink = rinks.find((r) => r.id === alertItem.rink_id);
    if (!targetRink || busyAction) return;

    const meta = parseAlertMeta(alertItem);
    const labelLower = meta.cleanLabel.toLowerCase();
    const nowIso = new Date().toISOString();
    const rinkUpdates = { updated_at: nowIso };

    if (labelLower.includes('pro shop')) {
      rinkUpdates.pro_shop_verified_at = nowIso;
      if (targetRink.has_hockey_vending) {
        rinkUpdates.pro_shop_tier = 1;
        rinkUpdates.pro_shop_status = SHOP_TIER_STATUS_TEXT[1];
      } else {
        rinkUpdates.pro_shop_tier = 0;
        rinkUpdates.pro_shop_status = SHOP_TIER_STATUS_TEXT[0];
      }
    } else if (labelLower.includes('bar') && !labelLower.includes('food')) {
      rinkUpdates.has_bar_restaurant = false;
    } else if (labelLower.includes('food') || labelLower.includes('restaurant') || labelLower.includes('snack')) {
      rinkUpdates.hospitality_tier = 0;
      rinkUpdates.food_options = 'Vending Machines Only';
    } else if (labelLower.includes('gym') || labelLower.includes('off-ice')) {
      rinkUpdates.has_off_ice = false;
      rinkUpdates.off_ice_training = 'None (Closed)';
    }

    setBusyAction(true);
    try {
      const { error: aErr } = await supabase
        .from('rink_alerts')
        .update({ status: 'approved_permanent' })
        .eq('id', alertItem.id);
      if (aErr) throw aErr;

      const { error: rErr } = await supabase
        .from('rinks')
        .update(rinkUpdates)
        .eq('id', targetRink.id);
      if (rErr) throw rErr;

      showToast(`Approved permanent change & recalculated ${targetRink.name} automatically.`);
      await fetchData();
    } catch (err) {
      showToast('Admin update failed: ' + err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAdminPublishPendingRink = async (pendingItem) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const sheetsCount = Math.max(1, Number(pendingItem.sheets) || 1);
      const lotSize = pendingItem.parking_lot_size || 'Standard Lot';
      const detectedCountry =
        pendingItem.country || (CA_PROVINCES.includes(pendingItem.state) ? 'CA' : 'US');

      const { error: insertErr } = await supabase.from('rinks').insert([
        {
          name: pendingItem.name,
          city: pendingItem.city,
          state: pendingItem.state || 'NJ',
          country: detectedCountry,
          sheets: Math.min(12, Math.max(1, sheetsCount)),
          has_mini_rink: /\b(mini|studio|pond|gaudreau)\b/i.test(pendingItem.submitted_notes || ''),
          phone: pendingItem.phone || null,
          email: pendingItem.email || null,
          website: pendingItem.website || null,
          corner_padded_mats: false,
          corner_mats_confirmations: 0,
          condition_tier: 3,
          pro_shop_tier: 2,
          hospitality_tier: 0,
          viewing_tier: 1,
          has_off_ice: false,
          sheet_temp_notes:
            pendingItem.submitted_notes || `${sheetsCount} Regulation Sheet(s)`,
          pro_shop_status: SHOP_TIER_STATUS_TEXT[2],
          food_options: 'Standard Rink Snack Bar',
          viewing_comfort: 'Standard Heated Lobby Viewing',
          off_ice_training: 'None',
          inside_temp_rating: 'Standard Rink Temp',
          glass_clarity: 'Clear Standard Glass',
          corner_scoreboard: 'Standard Scoreboard',
          streaming_provider: 'LiveBarn',
          streaming_status: 'Active',
          locker_room_monitors: 'Lobby Monitor',
          skate_friendly_floors: 'Rubber Matting',
          cleanliness_smell: 'Standard Arena Cleanliness',
          parking_lot_size: lotSize,
          parking_bag_drop: `${lotSize} · On-Site Parking`,
          nearby_fallback_notes: '',
          verification_status: 'Verified by Hockey Parents',
          cold_penalty: 0,
          latitude:
            pendingItem.latitude ||
            (
              await geocodeRinkLocation(
                pendingItem.name,
                pendingItem.city,
                pendingItem.state,
                pendingItem.country || 'US'
              )
            )?.lat ||
            null,
          longitude:
            pendingItem.longitude ||
            (
              await geocodeRinkLocation(
                pendingItem.name,
                pendingItem.city,
                pendingItem.state,
                pendingItem.country || 'US'
              )
            )?.lng ||
            null,
          amenity_hours: {
            building: 'Opens ~30–45 min before first ice · Closes ~10:30 PM',
            pro_shop: 'Weekdays ~4p–8p · Weekends ~8a–5p (Varies by schedule)',
            restaurant: '',
            food: 'Open weekends & tournament hours',
            bar: '',
            updated_at: 'Baseline',
          },
        },
      ]);
      if (insertErr) throw insertErr;

      await supabase.from('pending_rinks').delete().eq('id', pendingItem.id);

      showToast(`Published ${pendingItem.name} (${pendingItem.state}) to live leaderboard!`);
      await Promise.all([fetchData(), fetchPendingRinks()]);
    } catch (err) {
      showToast('Could not publish rink: ' + err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAdminUploadExterior = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !adminPhotoRinkId) return;

    setUploadingExterior(true);
    try {
      const compressedBlob = await compressExteriorImage(file, 1400, 0.82);
      const filePath = `rink-${adminPhotoRinkId}-${Date.now()}.jpg`;

      const { error: uploadErr } = await supabase.storage
        .from('rink-exteriors')
        .upload(filePath, compressedBlob, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      if (uploadErr) throw uploadErr;

      const { data: pubData } = supabase.storage
        .from('rink-exteriors')
        .getPublicUrl(filePath);

      const { error: dbErr } = await supabase
        .from('rinks')
        .update({
          exterior_image_url: pubData.publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', adminPhotoRinkId);
      if (dbErr) throw dbErr;

      const kbSize = Math.max(1, Math.round(compressedBlob.size / 1024));
      showToast(`Optimized (${kbSize} KB) & published exterior photo!`);
      await fetchData();
    } catch (err) {
      showToast('Photo upload failed: ' + err.message);
    } finally {
      setUploadingExterior(false);
      e.target.value = '';
    }
  };

  const handleSelectAdminNotesRink = (rinkId) => {
    setAdminNotesRinkId(rinkId);
    const target = rinks.find((r) => String(r.id) === String(rinkId));
    setAdminSheetsCount(target?.sheets || 1);
    setAdminSheetNotesText(target?.sheet_temp_notes || '');
    setAdminParkingSize(target?.parking_lot_size || 'Standard Lot');
    setAdminProShopTier(getHockeyServiceTier(target));
  };

  const handleAdminSaveSheetNotes = async (e) => {
    e.preventDefault();
    if (!adminNotesRinkId || savingSheetNotes) return;

    setSavingSheetNotes(true);
    try {
      const targetRink = rinks.find((r) => String(r.id) === String(adminNotesRinkId));
      const oldTier = getHockeyServiceTier(targetRink);
      const newTier = Number(adminProShopTier);
      const tierPtDelta = (SHOP_TIER_POINTS[newTier] ?? 0) - (SHOP_TIER_POINTS[oldTier] ?? 0);
      const nowIso = new Date().toISOString();

      const normalizedSheets = Math.min(12, Math.max(1, Number(adminSheetsCount) || 1));
      const trimmedNotes = adminSheetNotesText.trim();
      const updatePayload = {
        sheets: normalizedSheets,
        sheet_temp_notes: trimmedNotes,
        parking_lot_size: adminParkingSize,
        pro_shop_verified_at: nowIso,
        updated_at: nowIso,
      };

      if (/\b(mini|studio|pond|gaudreau)\b/i.test(trimmedNotes) && normalizedSheets > 1) {
        updatePayload.has_mini_rink = true;
      }

      if (targetRink && oldTier !== newTier) {
        updatePayload.pro_shop_tier = newTier;
        updatePayload.pro_shop_status = SHOP_TIER_STATUS_TEXT[newTier];
        updatePayload.has_hockey_vending = newTier === 1 ? true : targetRink.has_hockey_vending;
        updatePayload.baseline_score = Math.max(0, Math.min(100, targetRink.baseline_score + tierPtDelta));
        updatePayload.live_score = Math.max(0, Math.min(100, targetRink.live_score + tierPtDelta));
      }

      const { error } = await supabase
        .from('rinks')
        .update(updatePayload)
        .eq('id', adminNotesRinkId);

      if (error) throw error;

      showToast(
        tierPtDelta !== 0
          ? `Saved! Pro shop updated (${tierPtDelta > 0 ? `+${tierPtDelta}` : tierPtDelta} pts) & marked verified.`
          : 'Saved facility specs & marked pro shop verified!'
      );
      await fetchData();
    } catch (err) {
      showToast('Could not update facility settings: ' + err.message);
    } finally {
      setSavingSheetNotes(false);
    }
  };

  const handleSelectAdminHoursRink = (rinkId) => {
    setAdminHoursRinkId(rinkId);
    const target = rinks.find((r) => String(r.id) === String(rinkId));
    const existing = target?.amenity_hours || {};
    setAdminHoursForm({
      building: existing.building || '',
      pro_shop: existing.pro_shop || '',
      restaurant: existing.restaurant || '',
      food: existing.food || existing.snack_bar || '',
      bar: existing.bar || existing.bar_restaurant || '',
    });
  };

  const handleAdminSaveHours = async (e) => {
    e.preventDefault();
    if (!adminHoursRinkId || savingHours) return;

    setSavingHours(true);
    try {
      const monthYear = new Date().toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      });

      const payload = {
        building: adminHoursForm.building.trim(),
        pro_shop: adminHoursForm.pro_shop.trim(),
        restaurant: adminHoursForm.restaurant.trim(),
        food: adminHoursForm.food.trim(),
        bar: adminHoursForm.bar.trim(),
        updated_at: monthYear,
      };

      const { error } = await supabase
        .from('rinks')
        .update({
          amenity_hours: payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', adminHoursRinkId);

      if (error) throw error;

      showToast('Amenity & rink hours saved!');
      await fetchData();
    } catch (err) {
      showToast('Could not save hours: ' + err.message);
    } finally {
      setSavingHours(false);
    }
  };

  const handleSelectAdminRinkInfo = (rinkId) => {
    setAdminNotesRinkId(rinkId);
    setAdminHoursRinkId(rinkId);
    const target = rinks.find((r) => String(r.id) === String(rinkId));
    setAdminSheetsCount(target?.sheets || 1);
    setAdminSheetNotesText(target?.sheet_temp_notes || "");
    setAdminParkingSize(target?.parking_lot_size || "Standard Lot");
    setAdminProShopTier(getHockeyServiceTier(target));
    const existing = target?.amenity_hours || {};
    setAdminHoursForm({
      building: existing.building || "",
      pro_shop: existing.pro_shop || "",
      restaurant: existing.restaurant || "",
      food: existing.food || existing.snack_bar || "",
      bar: existing.bar || existing.bar_restaurant || "",
    });
  };

  const handleAdminSaveRinkInfo = async (e) => {
    e.preventDefault();
    const targetRinkId = adminNotesRinkId || adminHoursRinkId;
    if (!targetRinkId || savingRinkInfo) return;

    setSavingRinkInfo(true);
    try {
      const targetRink = rinks.find((r) => String(r.id) === String(targetRinkId));
      const oldTier = getHockeyServiceTier(targetRink);
      const newTier = Number(adminProShopTier);
      const tierPtDelta = (SHOP_TIER_POINTS[newTier] ?? 0) - (SHOP_TIER_POINTS[oldTier] ?? 0);
      const nowIso = new Date().toISOString();
      const monthYear = new Date().toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });

      const normalizedSheets = Math.min(12, Math.max(1, Number(adminSheetsCount) || 1));
      const trimmedNotes = adminSheetNotesText.trim();
      const hoursPayload = {
        building: adminHoursForm.building.trim(),
        pro_shop: adminHoursForm.pro_shop.trim(),
        restaurant: adminHoursForm.restaurant.trim(),
        food: adminHoursForm.food.trim(),
        bar: adminHoursForm.bar.trim(),
        updated_at: monthYear,
      };

      const updatePayload = {
        sheets: normalizedSheets,
        sheet_temp_notes: trimmedNotes,
        parking_lot_size: adminParkingSize,
        amenity_hours: hoursPayload,
        pro_shop_verified_at: nowIso,
        updated_at: nowIso,
      };

      if (/\b(mini|studio|pond|gaudreau)\b/i.test(trimmedNotes) && normalizedSheets > 1) {
        updatePayload.has_mini_rink = true;
      }

      if (targetRink && oldTier !== newTier) {
        updatePayload.pro_shop_tier = newTier;
        updatePayload.pro_shop_status = SHOP_TIER_STATUS_TEXT[newTier];
        updatePayload.has_hockey_vending = newTier === 1 ? true : targetRink.has_hockey_vending;
        updatePayload.baseline_score = Math.max(0, Math.min(100, targetRink.baseline_score + tierPtDelta));
        updatePayload.live_score = Math.max(0, Math.min(100, targetRink.live_score + tierPtDelta));
      }

      const { error } = await supabase
        .from("rinks")
        .update(updatePayload)
        .eq("id", targetRinkId);

      if (error) throw error;

      showToast(
        tierPtDelta !== 0
          ? `Saved rink info! Pro shop updated (${tierPtDelta > 0 ? `+${tierPtDelta}` : tierPtDelta} pts) & marked verified.`
          : "Saved rink info, specs & amenity hours!"
      );
      await fetchData();
    } catch (err) {
      showToast("Could not save rink info: " + err.message);
    } finally {
      setSavingRinkInfo(false);
    }
  };

  const lookupShopCoordinates = async (shopData = newShop) => {
    if (!shopData.city.trim() || !shopData.state) return null;
    const countryName = shopData.country === 'CA' ? 'Canada' : 'USA';
    const fullQuery = [shopData.address, shopData.city, shopData.state, countryName]
      .filter(Boolean)
      .join(', ');
    let res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(fullQuery)}`
    );
    let data = await res.json();
    if ((!data || data.length === 0) && shopData.address) {
      const cityQuery = [shopData.city, shopData.state, countryName].filter(Boolean).join(', ');
      res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(cityQuery)}`
      );
      data = await res.json();
    }
    if (data && data.length > 0) {
      return {
        latitude: Number(Number(data[0].lat).toFixed(5)),
        longitude: Number(Number(data[0].lon).toFixed(5)),
      };
    }
    return null;
  };

  // Auto-fills Latitude & Longitude from Address + City + State/Province + Country
  const handleAutoGeocodeShop = async () => {
    if (!newShop.city.trim() || !newShop.state) {
      showToast('Enter City and State/Province first.');
      return;
    }
    setGeocodingShop(true);
    try {
      const coords = await lookupShopCoordinates(newShop);
      if (coords) {
        setNewShop((prev) => ({
          ...prev,
          latitude: String(coords.latitude),
          longitude: String(coords.longitude),
        }));
        showToast('Coordinates pinned!');
      } else {
        showToast('Address not matched — try City + State/Province.');
      }
    } catch {
      showToast('Could not auto-detect coordinates.');
    } finally {
      setGeocodingShop(false);
    }
  };

  const handleAdminAddHockeyShop = async (e) => {
    e.preventDefault();
    if (!newShop.name.trim() || !newShop.city.trim() || !newShop.state) {
      showToast('Name, city, and state/province are required.');
      return;
    }
    setSavingShop(true);
    try {
      let latVal = newShop.latitude !== '' ? Number(newShop.latitude) : null;
      let lngVal = newShop.longitude !== '' ? Number(newShop.longitude) : null;

      if (latVal === null || lngVal === null || Number.isNaN(latVal) || Number.isNaN(lngVal)) {
        const coords = await lookupShopCoordinates(newShop);
        if (coords) {
          latVal = coords.latitude;
          lngVal = coords.longitude;
        } else {
          latVal = null;
          lngVal = null;
        }
      }

      const { error } = await supabase.from('hockey_shops').insert([
        {
          name: newShop.name.trim(),
          chain: newShop.chain || null,
          address: normalizeCommaString(newShop.address) || null,
          city: normalizeCommaString(newShop.city),
          state: newShop.state,
          country: newShop.country,
          latitude: latVal,
          longitude: lngVal,
          has_sharpening: true,
          has_full_gear: true,
          notes: newShop.notes.trim(),
        },
      ]);
      if (error) throw error;

      showToast(`Added ${newShop.name} (${newShop.city}, ${newShop.state})!`);
      setNewShop({
        name: '',
        chain: '',
        address: '',
        city: '',
        state: '',
        country: 'US',
        latitude: '',
        longitude: '',
        notes: '',
      });
      await fetchData();
    } catch (err) {
      showToast('Could not add hockey shop: ' + err.message);
    } finally {
      setSavingShop(false);
    }
  };

  const handleVerifyRink = async (rink) => {
    try {
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('rinks')
        .update({
          verification_status: 'Verified by Hockey Parents',
          pro_shop_verified_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', rink.id);
      if (error) throw error;
      showToast(`${rink.name} marked Parent Verified!`);
      fetchData();
    } catch (err) {
      showToast('Error verifying rink: ' + err.message);
    }
  };

  const geocodeRinkLocation = async (name, city, state, country = 'US') => {
    const queries = [
      `${name}, ${city}, ${state}, ${country}`,
      `${city}, ${state}, ${country}`,
    ];
    for (const q of queries) {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
          return {
            lat: Number(parseFloat(data[0].lat).toFixed(5)),
            lng: Number(parseFloat(data[0].lon).toFixed(5)),
          };
        }
      } catch {}
    }
    return null;
  };

  const handleAddRinkSubmit = async (e) => {
    e.preventDefault();
    if (!newRink.name.trim() || !newRink.city.trim() || !newRink.state) return;
    setSubmittingRink(true);
    try {
      const detectedCountry = CA_PROVINCES.includes(newRink.state) ? 'CA' : 'US';
      const geocoded = await geocodeRinkLocation(
        newRink.name.trim(),
        newRink.city.trim(),
        newRink.state,
        detectedCountry
      );
      const { error } = await supabase.from('pending_rinks').insert([
        {
          name: newRink.name.trim(),
          address: formatRinkDisplayAddress({ address: newRink.address, city: newRink.city, state: newRink.state }),
          city: normalizeCommaString(newRink.city),
          state: newRink.state,
          country: detectedCountry,
          sheets: Math.min(12, Math.max(1, Number(newRink.sheets) || 1)),
          parking_lot_size: newRink.parkingSize || 'Standard Lot',
          submitted_notes: newRink.notes.trim(),
          latitude: geocoded?.lat ?? null,
          longitude: geocoded?.lng ?? null,
        },
      ]);
      if (error) throw error;
      setNewRink({
        name: '',
        address: '',
        city: '',
        state: '',
        country: 'US',
        sheets: 1,
        parkingSize: 'Standard Lot',
        notes: '',
      });
      setShowAddRink(false);
      popModalHistory();
      showToast('Rink submitted! Thanks for helping hockey families.');
    } catch (err) {
      showToast('Could not submit rink: ' + err.message);
    } finally {
      setSubmittingRink(false);
    }
  };

  const getScoreTheme = (score) => {
    if (isLight) {
      if (score >= 85) {
        return {
          badge: 'bg-gradient-to-b from-emerald-50 to-emerald-100/80 text-emerald-800 border-emerald-300 shadow-sm',
          rank: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          glow: 'group-hover:border-emerald-400',
        };
      }
      if (score >= 70) {
        return {
          badge: 'bg-gradient-to-b from-cyan-50 to-sky-100/80 text-sky-900 border-sky-300 shadow-sm',
          rank: 'bg-sky-50 text-sky-700 border-sky-200',
          glow: 'group-hover:border-sky-400',
        };
      }
      if (score >= 60) {
        return {
          badge: 'bg-gradient-to-b from-amber-50 to-amber-100/80 text-amber-900 border-amber-300 shadow-sm',
          rank: 'bg-amber-50 text-amber-700 border-amber-200',
          glow: 'group-hover:border-amber-400',
        };
      }
      return {
        badge: 'bg-gradient-to-b from-rose-50 to-rose-100/80 text-rose-900 border-rose-300 shadow-sm',
        rank: 'bg-rose-50 text-rose-700 border-rose-200',
        glow: 'group-hover:border-rose-400',
      };
    }

    if (score >= 85) {
      return {
        badge:
          'bg-gradient-to-b from-emerald-400/25 via-emerald-500/15 to-emerald-950/30 text-emerald-300 border-emerald-400/40 shadow-[0_8px_24px_-4px_rgba(16,185,129,0.28),inset_0_1px_0_0_rgba(255,255,255,0.2)]',
        rank: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30',
        glow: 'group-hover:border-emerald-400/40',
      };
    }
    if (score >= 70) {
      return {
        badge:
          'bg-gradient-to-b from-cyan-400/25 via-cyan-500/15 to-cyan-950/30 text-cyan-300 border-cyan-400/40 shadow-[0_8px_24px_-4px_rgba(34,211,238,0.28),inset_0_1px_0_0_rgba(255,255,255,0.2)]',
        rank: 'bg-cyan-400/15 text-cyan-300 border-cyan-400/30',
        glow: 'group-hover:border-cyan-400/40',
      };
    }
    if (score >= 60) {
      return {
        badge:
          'bg-gradient-to-b from-amber-400/25 via-amber-500/15 to-amber-950/30 text-amber-300 border-amber-400/40 shadow-[0_8px_24px_-4px_rgba(245,158,11,0.25),inset_0_1px_0_0_rgba(255,255,255,0.2)]',
        rank: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
        glow: 'group-hover:border-amber-400/40',
      };
    }
    return {
      badge:
        'bg-gradient-to-b from-rose-400/25 via-rose-500/15 to-rose-950/30 text-rose-300 border-rose-400/40 shadow-[0_8px_24px_-4px_rgba(244,63,94,0.25),inset_0_1px_0_0_rgba(255,255,255,0.2)]',
      rank: 'bg-rose-400/15 text-rose-300 border-rose-400/30',
      glow: 'group-hover:border-rose-400/40',
    };
  };

  const getContextualGear = (rink) => {
    const items = [];
    const rinkAlerts = alerts.filter((a) => a.rink_id === rink.id);
    const hasShopIssue = rinkAlerts.some(
      (a) =>
        parseAlertMeta(a).cleanLabel.toLowerCase().includes('pro shop') ||
        parseAlertMeta(a).cleanLabel.toLowerCase().includes('sharpening')
    );
    const serviceTier = getHockeyServiceTier(rink);

    if (rink.cold_penalty < 0) {
      items.push({
        badge: 'ICEBOX ALERT',
        title: 'Heated Vests & Rechargeable Hand Warmers',
        reason: `${rink.name} runs cold (${rink.inside_temp_rating}). Layer up before puck drop.`,
        cta: 'Check Heated Gear',
        url: AFFILIATE_LINKS.heatedJacket,
      });
    }
    if (hasShopIssue || serviceTier <= 1) {
      items.push({
        badge: 'NO ON-SITE SHARPENING / SHOP',
        title: 'Pack Spare Tape, Waxed Laces & Edge Care',
        reason: 'Pro shop or sharpening unavailable at this facility. Stock your bag before leaving home.',
        cta: 'Stock Up at Pure Hockey',
        url: AFFILIATE_LINKS.pureHockeyTapeLaces,
      });
    } else if (serviceTier === 2) {
      items.push({
        badge: 'SHARPENING & ESSENTIALS ONLY',
        title: 'Pack Backup Sticks & Protective Gear',
        reason: 'On-site counter handles sharpening, tape, laces & blades—but does not stock full gear, skates, or sticks.',
        cta: 'Browse Backup Sticks at Pure Hockey',
        url: AFFILIATE_LINKS.pureHockeySticksGear,
      });
    }
    if (
      (rink.skate_friendly_floors || '').toLowerCase().includes('partial') ||
      (rink.skate_friendly_floors || '').toLowerCase().includes('concrete')
    ) {
      items.push({
        badge: 'PROTECT YOUR BLADES',
        title: 'Heavy-Duty Skate Guards',
        reason: 'Partial rubber flooring/concrete areas reported—protect edges walking to the lobby.',
        cta: 'View Skate Guards',
        url: AFFILIATE_LINKS.skateGuards,
      });
    }
    if (items.length === 0) {
      items.push({
        badge: 'TOURNAMENT ESSENTIALS',
        title: 'Portable Power Bank & Rink Bag Restock',
        reason: 'Keep phones charged for LiveBarn & tournament schedules all weekend.',
        cta: 'View Portable Chargers',
        url: AFFILIATE_LINKS.powerBank,
      });
    }
    return items;
  };

  const totalSheets = useMemo(
    () => rinks.reduce((acc, r) => acc + (r.sheets || 1), 0),
    [rinks]
  );

  const watchedRinksList = useMemo(
    () => rinksWithDistance.filter((r) => watchedIds.includes(r.id)),
    [rinksWithDistance, watchedIds]
  );

  const permanentClosureFlags = useMemo(
    () => alerts.filter((a) => parseAlertMeta(a).isPermanent),
    [alerts]
  );

  const selectedRinkAlerts = useMemo(() => {
    if (!selectedRink) return [];
    return alerts.filter((a) => a.rink_id === selectedRink.id);
  }, [alerts, selectedRink]);

  const openRinkSheet = (rink) => {
    if (!selectedRink && !showLiveReportsModal) {
      pushModalHistory('rink');
    }
    setShowLiveReportsModal(false);
    setSelectedRink(rink);
    setShowHoursModal(false);
    setActiveCategory(null);
    setExpandRinkAlerts(false);
    setExpandRinkSessions(false);
    setDragOffset({ x: 0, y: 0 });
  };

  const closeRinkSheet = () => {
    setSelectedRink(null);
    setShowHoursModal(false);
    setActiveCategory(null);
    setExpandRinkAlerts(false);
    setExpandRinkSessions(false);
    setDragOffset({ x: 0, y: 0 });
    popModalHistory();
  };

  const openLiveReportsDrawer = () => {
    if (userCoords) {
      setLiveReportSort('NEAREST');
    } else if (watchedIds.length > 0) {
      setLiveReportSort('WATCHED');
    } else {
      setLiveReportSort('NEWEST');
    }
    setLiveReportCategory('ALL');
    setShowLiveReportsModal(true);
    pushModalHistory('liveReports');
  };

  const closeLiveReportsDrawer = () => {
    setShowLiveReportsModal(false);
    popModalHistory();
  };

  const openHoursPopup = (focus = 'all') => {
    setHoursFocus(typeof focus === 'string' ? focus : 'all');
    setShowHoursModal(true);
    pushModalHistory('hours');
  };

  const closeHoursPopup = () => {
    setShowHoursModal(false);
    popModalHistory();
  };

  const handleCardTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      scrollTop: rinkSheetRef.current ? rinkSheetRef.current.scrollTop : 0,
      time: Date.now(),
    };
  };

  const handleCardTouchMove = (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const currentScroll = rinkSheetRef.current ? rinkSheetRef.current.scrollTop : 0;

    if (dx > 18 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setDragOffset({ x: Math.min(dx, 260), y: 0 });
      return;
    }

    if (touchStartRef.current.scrollTop <= 2 && currentScroll <= 2 && dy > 14 && dy > Math.abs(dx) * 1.2) {
      setDragOffset({ x: 0, y: Math.min(dy, 280) });
    }
  };

  const handleCardTouchEnd = () => {
    const { x, y } = dragOffset;
    if (x > 95 || y > 95) {
      closeRinkSheet();
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col relative overflow-x-hidden transition-colors duration-200 ${
        isLight ? 'bg-[#F3F5F8] text-slate-900' : 'bg-[#0B0C0E] text-zinc-100'
      }`}
    >
      {/* 2026 Ambient Spatial Mesh Lighting */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 h-[420px] ${
          isLight
            ? 'bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(14,165,233,0.14),rgba(99,102,241,0.04)_45%,rgba(243,245,248,0)_80%)]'
            : 'bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(34,211,238,0.13),rgba(99,102,241,0.04)_45%,rgba(11,12,14,0)_80%)]'
        }`}
      />

      {/* Floating Expressive Toast */}
      {toastMsg && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 backdrop-blur-xl px-5 py-3 rounded-full text-sm font-semibold flex items-center gap-2.5 max-w-[92vw] border ${
            isLight
              ? 'bg-slate-900/95 border-emerald-400/40 text-white shadow-xl'
              : 'bg-[#1E2127]/95 border-emerald-400/40 shadow-[0_16px_40px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.15)] text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 2026 Floating Frosted Top App Bar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-2xl border-b transition-colors ${
          isLight
            ? 'bg-[#F3F5F8]/85 border-slate-200/80'
            : 'bg-[#0B0C0E]/80 border-white/[0.07]'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-300 via-cyan-400 to-sky-500 flex items-center justify-center p-1 shrink-0 ${
                isLight
                  ? 'shadow-[0_6px_16px_rgba(14,165,233,0.28)]'
                  : 'shadow-[0_8px_24px_rgba(34,211,238,0.35),inset_0_1px_0_0_rgba(255,255,255,0.65)]'
              }`}
            >
              <img
                src="/MRR.png"
                alt="MRR Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className={`font-extrabold text-base sm:text-lg tracking-tight truncate ${
                    isLight ? 'text-slate-950' : 'text-white'
                  }`}
                >
                  MyRinkRankings
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 ${
                    isLight
                      ? 'bg-sky-500/10 text-sky-700 border-sky-500/25'
                      : 'bg-cyan-400/12 text-cyan-300 border-cyan-400/25'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                      isLight ? 'bg-sky-600' : 'bg-cyan-400'
                    }`}
                  />
                  Live
                </span>
              </div>
              <p
                className={`text-xs font-medium truncate ${
                  isLight ? 'text-slate-500' : 'text-zinc-400'
                }`}
              >
                100-pt rink telemetry by travel hockey parents
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsLight((prev) => !prev)}
              aria-label={isLight ? 'Switch to Obsidian Dark Mode' : 'Switch to Glacial Light Mode'}
              title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              className={`p-2.5 rounded-full border transition-all active:scale-95 ${
                isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 shadow-sm'
                  : 'bg-[#181B20] hover:bg-[#22262E] border-white/[0.09] text-amber-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
              }`}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                setShowAddRink(true);
                pushModalHistory('addRink');
              }}
              className={`flex items-center gap-1.5 font-extrabold text-xs px-4 py-2.5 rounded-full transition-all active:scale-95 ${
                isLight
                  ? 'bg-slate-950 hover:bg-slate-800 text-white shadow-md'
                  : 'bg-gradient-to-b from-cyan-300 to-cyan-400 hover:from-cyan-200 hover:to-cyan-300 text-zinc-950 shadow-[0_6px_20px_rgba(34,211,238,0.32),inset_0_1px_0_0_rgba(255,255,255,0.6)]'
              }`}
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Rink</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 py-5 space-y-5">
        {/* Automatic "You're at This Rink" Banner */}
        {atCurrentRink && (
          <div
            onClick={() => openRinkSheet(atCurrentRink)}
            className={`rounded-[24px] p-3.5 sm:p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
              isLight
                ? 'bg-gradient-to-r from-sky-50 via-cyan-50 to-white border-sky-300 shadow-sm'
                : 'bg-gradient-to-r from-[#162730] via-[#17212A] to-[#15181E] border-cyan-400/45 shadow-[0_12px_30px_-10px_rgba(34,211,238,0.28),inset_0_1px_0_0_rgba(34,211,238,0.3)]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isLight
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-cyan-400 text-zinc-950 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                }`}
              >
                <LocateFixed className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isLight
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-cyan-400/20 text-cyan-300'
                    }`}
                  >
                    📍 You’re At This Rink
                  </span>
                </div>
                <p
                  className={`font-extrabold text-sm truncate mt-1 ${
                    isLight ? 'text-slate-950' : 'text-white'
                  }`}
                >
                  {atCurrentRink.name}
                </p>
                <p className={`text-[11px] truncate ${isLight ? 'text-slate-600' : 'text-zinc-300'}`}>
                  Tap to report ice, temp, LiveBarn, or rate facility condition
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center gap-1 text-xs font-extrabold px-3 py-1.5 rounded-full ${
                  isLight ? 'bg-slate-950 text-white' : 'bg-cyan-400 text-zinc-950'
                }`}
              >
                Report <ChevronRight className="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDismissedAtRinkBannerId(atCurrentRink.id);
                }}
                aria-label="Dismiss location banner"
                className={`p-1.5 rounded-full transition ${
                  isLight
                    ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                    : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* My Weekend Rinks Watchlist Strip */}
        {watchedRinksList.length > 0 && (
          <div
            className={`rounded-[26px] p-4 space-y-2.5 border ${
              isLight
                ? 'bg-gradient-to-b from-amber-50 to-white border-amber-300/80 shadow-sm'
                : 'bg-gradient-to-b from-[#1E1D17] to-[#141412] border-amber-400/30 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(251,191,36,0.22)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                  isLight ? 'text-amber-800' : 'text-amber-300'
                }`}
              >
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> My Weekend Rinks (
                {watchedRinksList.length})
              </span>
              <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                24h practice-to-game intel
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {watchedRinksList.map((wr) => {
                const wrAlerts = alerts.filter((a) => a.rink_id === wr.id);
                const distLabel = sortByDistance ? formatDistance(wr.distanceMiles, wr.country || 'US') : null;
                return (
                  <div
                    key={wr.id}
                    onClick={() => openRinkSheet(wr)}
                    className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 cursor-pointer transition border ${
                      isLight
                        ? 'bg-white hover:bg-amber-50/60 border-amber-200/80'
                        : 'bg-[#0E0F12]/90 hover:bg-[#181A20] border-white/[0.08]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-extrabold truncate ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}
                      >
                        {wr.name}
                      </p>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          isLight ? 'text-slate-500' : 'text-zinc-400'
                        }`}
                      >
                        {distLabel ? `${distLabel} · ` : ''}
                        {wrAlerts.length > 0
                          ? `${wrAlerts[0].category} · ${parseAlertMeta(wrAlerts[0]).cleanLabel}`
                          : '✓ Normal baseline conditions'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-score text-sm font-extrabold ${
                          isLight ? 'text-sky-700' : 'text-cyan-300'
                        }`}
                      >
                        {wr.live_score}
                      </span>
                      <button
                        onClick={(e) => toggleWatchRink(e, wr)}
                        title="Unwatch rink"
                        className="p-1 text-amber-400 hover:text-zinc-400"
                      >
                        <Star className="w-4 h-4 fill-amber-400" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2026 Bento Telemetry Header Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div
            className={`rounded-[22px] p-3.5 border ${
              isLight
                ? 'bg-white border-slate-200/90 shadow-sm'
                : 'bg-gradient-to-b from-[#191C21] to-[#131519] border-white/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)]'
            }`}
          >
            <div
              className={`text-[11px] font-bold flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              <Layers className={`w-3.5 h-3.5 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />
              <span>Rinks Ranked</span>
            </div>
            <div
              className={`font-mono-score text-xl sm:text-2xl font-extrabold mt-1 ${
                isLight ? 'text-slate-950' : 'text-white'
              }`}
            >
              {rinks.length}
              <span
                className={`text-xs font-sans font-semibold ml-1.5 ${
                  isLight ? 'text-slate-400' : 'text-zinc-500'
                }`}
              >
                ({totalSheets} sheets)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={openLiveReportsDrawer}
            className={`text-left rounded-[22px] p-3.5 border transition-all active:scale-95 group ${
              alerts.length > 0
                ? isLight
                  ? 'bg-gradient-to-b from-amber-50/90 to-white hover:border-amber-400 border-amber-300/90 shadow-sm'
                  : 'bg-gradient-to-b from-[#231F18] to-[#151412] hover:border-amber-400/50 border-amber-400/30 shadow-[inset_0_1px_0_0_rgba(251,191,36,0.16)]'
                : isLight
                ? 'bg-white hover:border-sky-300 border-slate-200/90 shadow-sm'
                : 'bg-gradient-to-b from-[#191C21] to-[#131519] hover:border-cyan-400/30 border-white/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <div
                className={`text-[11px] font-bold flex items-center gap-1.5 ${
                  alerts.length > 0
                    ? isLight
                      ? 'text-amber-800'
                      : 'text-amber-300'
                    : isLight
                    ? 'text-slate-500'
                    : 'text-zinc-400'
                }`}
              >
                <Radio className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">Live Pulses</span>
              </div>
              <ChevronRight
                className={`w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  alerts.length > 0
                    ? isLight
                      ? 'text-amber-700'
                      : 'text-amber-300'
                    : isLight
                    ? 'text-slate-400'
                    : 'text-zinc-500'
                }`}
              />
            </div>
            <div
              className={`font-mono-score text-xl sm:text-2xl font-extrabold mt-1 ${
                isLight ? 'text-slate-950' : 'text-white'
              }`}
            >
              {alerts.length}
              <span
                className={`text-xs font-sans font-semibold ml-1.5 ${
                  alerts.length > 0
                    ? isLight
                      ? 'text-amber-700'
                      : 'text-amber-300/90'
                    : isLight
                    ? 'text-slate-400'
                    : 'text-zinc-500'
                }`}
              >
                {alerts.length > 0 ? 'view' : 'active'}
              </span>
            </div>
          </button>

          <div
            className={`rounded-[22px] p-3.5 border ${
              isLight
                ? 'bg-white border-slate-200/90 shadow-sm'
                : 'bg-gradient-to-b from-[#191C21] to-[#131519] border-white/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)]'
            }`}
          >
            <div
              className={`text-[11px] font-bold flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              <ThermometerSnowflake
                className={`w-3.5 h-3.5 ${isLight ? 'text-sky-600' : 'text-sky-400'}`}
              />
              <span>Icebox Alerts</span>
            </div>
            <div
              className={`font-mono-score text-xl sm:text-2xl font-extrabold mt-1 ${
                isLight ? 'text-slate-950' : 'text-white'
              }`}
            >
              {rinks.filter((r) => r.cold_penalty < 0).length}
              <span
                className={`text-xs font-sans font-semibold ml-1.5 ${
                  isLight ? 'text-slate-400' : 'text-zinc-500'
                }`}
              >
                rinks
              </span>
            </div>
          </div>
        </div>

        {/* Search + Icon GPS Pill & Compact Popover Filter Controls */}
        <div className="space-y-2.5">
          {openFilterMenu && (
            <div aria-hidden="true" onClick={() => setOpenFilterMenu(null)} className="fixed inset-0 z-30" />
          )}

          {/* Row 1: [GPS Icon] -> [Expanded Search] -> [State] -> [Venue] */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleNearMePillClick}
              disabled={locatingGps}
              aria-label={sortByDistance ? "Sorted by closest distance (tap to sort by score)" : "Find closest rinks using GPS"}
              title={sortByDistance ? "Sorted by closest distance (tap to sort by score)" : "Find closest rinks using GPS"}
              className={`shrink-0 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full transition-all active:scale-95 border ${
                sortByDistance
                  ? isLight
                    ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                    : "bg-gradient-to-b from-cyan-300 to-cyan-400 text-zinc-950 border-cyan-300 shadow-[0_6px_18px_rgba(34,211,238,0.3)]"
                  : isLight
                  ? "bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-700 border-slate-200/90 hover:border-sky-300 shadow-sm"
                  : "bg-[#181B20] hover:bg-[#22262E] text-cyan-300 border-white/[0.09] hover:border-cyan-400/40 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
              }`}
            >
              {locatingGps ? <RefreshCw className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
            </button>

            <div className="relative group flex-1 min-w-0">
              <Search
                className={`w-4 h-4 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  isLight
                    ? "text-slate-400 group-focus-within:text-sky-600"
                    : "text-zinc-400 group-focus-within:text-cyan-400"
                }`}
              />
              <input
                type="text"
                placeholder="Search rinks, towns, states..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full rounded-full pl-9 pr-3.5 py-2.5 sm:py-3 text-sm focus:outline-none transition-all border ${
                  isLight
                    ? "bg-white border-slate-200/90 focus:border-sky-500 text-slate-900 placeholder-slate-400 shadow-sm"
                    : "bg-[#15171B] focus:bg-[#1B1E24] border-white/[0.08] focus:border-cyan-400/50 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)] text-white placeholder-zinc-500"
                }`}
              />
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                aria-expanded={openFilterMenu === "state"}
                onClick={() => setOpenFilterMenu(openFilterMenu === "state" ? null : "state")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2.5 sm:px-3.5 sm:py-3 text-xs font-extrabold transition-all active:scale-95 border ${
                  stateFilter !== "ALL"
                    ? isLight
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-cyan-400/20 text-cyan-200 border-cyan-400/50"
                    : isLight
                    ? "bg-white hover:bg-slate-50 text-slate-800 border-slate-200/90 shadow-sm"
                    : "bg-[#181B20] hover:bg-[#22262E] text-zinc-200 border-white/[0.09]"
                }`}
              >
                <span>{stateFilter === "ALL" ? "State" : stateFilter}</span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>
              {openFilterMenu === "state" && (
                <div
                  className={`absolute right-0 mt-2 w-60 p-2.5 rounded-2xl border z-40 shadow-2xl ${
                    isLight
                      ? "bg-white border-slate-200 text-slate-900"
                      : "bg-[#181B20] border-white/[0.12] text-zinc-100 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                  }`}
                >
                  <div className="grid grid-cols-4 gap-1.5">
                    {availableRegions.map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          setStateFilter(reg);
                          setOpenFilterMenu(null);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-extrabold transition-all ${
                          stateFilter === reg
                            ? isLight
                              ? "bg-slate-900 text-white"
                              : "bg-cyan-400 text-zinc-950"
                            : isLight
                            ? "hover:bg-slate-100 text-slate-700"
                            : "hover:bg-white/[0.08] text-zinc-300"
                        }`}
                      >
                        {reg === "ALL" ? "All" : reg}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                aria-expanded={openFilterMenu === "venue"}
                onClick={() => setOpenFilterMenu(openFilterMenu === "venue" ? null : "venue")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2.5 sm:px-3.5 sm:py-3 text-xs font-extrabold transition-all active:scale-95 border ${
                  facilityTypeFilter !== "ALL"
                    ? isLight
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-cyan-400/20 text-cyan-200 border-cyan-400/50"
                    : isLight
                    ? "bg-white hover:bg-slate-50 text-slate-800 border-slate-200/90 shadow-sm"
                    : "bg-[#181B20] hover:bg-[#22262E] text-zinc-200 border-white/[0.09]"
                }`}
              >
                <span>
                  {facilityTypeFilter === "ALL"
                    ? "Venue"
                    : facilityTypeFilter === "Prep School"
                    ? "Prep"
                    : facilityTypeFilter}
                </span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>
              {openFilterMenu === "venue" && (
                <div
                  className={`absolute right-0 mt-2 w-52 p-1.5 rounded-2xl border z-40 shadow-2xl flex flex-col gap-0.5 ${
                    isLight
                      ? "bg-white border-slate-200 text-slate-900"
                      : "bg-[#181B20] border-white/[0.12] text-zinc-100 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                  }`}
                >
                  {[
                    { id: "ALL", label: "All Venues" },
                    { id: "Commercial", label: "Commercial" },
                    { id: "Municipal", label: "Municipal" },
                    { id: "Prep School", label: "Prep / Academy" },
                    { id: "College", label: "College" },
                    { id: "Private Club", label: "Private Club" },
                    { id: "Outdoor", label: "Outdoor / Open" },
                  ].map((ft) => (
                    <button
                      key={ft.id}
                      type="button"
                      onClick={() => {
                        setFacilityTypeFilter(ft.id);
                        setOpenFilterMenu(null);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                        facilityTypeFilter === ft.id
                          ? isLight
                            ? "bg-slate-900 text-white"
                            : "bg-cyan-400/20 text-cyan-200"
                          : isLight
                          ? "hover:bg-slate-100 text-slate-700"
                          : "hover:bg-white/[0.07] text-zinc-300"
                      }`}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Single Horizontal Rail + Streaming & Amenities Popovers */}
          <div className="relative">
            <div
              ref={filterRailRef}
              onScroll={() => { if (openFilterMenu === "streaming" || openFilterMenu === "amenities") setOpenFilterMenu(null); }}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
            >
              {[
                { id: "ALL", label: "All Rinks", Icon: null },
                { id: "STICK_PUCK", label: `Stick & Puck (${stickPuckRinkCount})`, Icon: Snowflake },
                { id: "WATCHED", label: `Watched (${watchedIds.length})`, Icon: Star },
                { id: "SHOWCASE", label: "Showcase", Icon: Trophy },
              ].map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => setQuickFilter(chip.id)}
                  className={`inline-flex items-center justify-center leading-none px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 border ${
                    quickFilter === chip.id
                      ? isLight
                        ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                        : "bg-[#262A32] text-white border-cyan-400/45 shadow-[0_4px_14px_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.12)]"
                      : isLight
                      ? "bg-white text-slate-600 hover:text-slate-950 border-slate-200/90 shadow-sm"
                      : "bg-[#14161A] text-zinc-400 hover:text-zinc-200 border-white/[0.07]"
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1.5 leading-none">
                    {chip.Icon && <chip.Icon className="w-3.5 h-3.5 shrink-0 block" />}
                    <span className="leading-none">{chip.label}</span>
                  </span>
                </button>
              ))}

              <button
                type="button"
                aria-expanded={openFilterMenu === "streaming"}
                onClick={(e) => {
                  if (openFilterMenu === "streaming") {
                    setOpenFilterMenu(null);
                  } else {
                    const rail = filterRailRef.current;
                    const maxLeft = rail ? Math.max(0, rail.clientWidth - 192) : 0;
                    const rawLeft = rail ? e.currentTarget.offsetLeft - rail.scrollLeft : 0;
                    setFilterMenuLeft(Math.min(Math.max(0, rawLeft), maxLeft));
                    setOpenFilterMenu("streaming");
                  }
                }}
                className={`inline-flex items-center gap-1.5 inline-flex items-center justify-center leading-none px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 border ${
                  ["LIVEBARN", "BLACKBEAR", "FLOHOCKEY"].includes(quickFilter)
                    ? isLight
                      ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                      : "bg-[#262A32] text-white border-cyan-400/45 shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
                    : isLight
                    ? "bg-white text-slate-600 hover:text-slate-950 border-slate-200/90 shadow-sm"
                    : "bg-[#14161A] text-zinc-400 hover:text-zinc-200 border-white/[0.07]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {quickFilter === "LIVEBARN"
                      ? "LiveBarn"
                      : quickFilter === "BLACKBEAR"
                      ? "Black Bear TV"
                      : quickFilter === "FLOHOCKEY"
                      ? "FloHockey"
                      : "Streaming"}
                  </span>
                </span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>

              <button
                type="button"
                aria-expanded={openFilterMenu === "amenities"}
                onClick={(e) => {
                  if (openFilterMenu === "amenities") {
                    setOpenFilterMenu(null);
                  } else {
                    const rail = filterRailRef.current;
                    const maxLeft = rail ? Math.max(0, rail.clientWidth - 208) : 0;
                    const rawLeft = rail ? e.currentTarget.offsetLeft - rail.scrollLeft : 0;
                    setFilterMenuLeft(Math.min(Math.max(0, rawLeft), maxLeft));
                    setOpenFilterMenu("amenities");
                  }
                }}
                className={`inline-flex items-center gap-1.5 inline-flex items-center justify-center leading-none px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 border ${
                  ["SHOP", "MULTISHEET", "BAR", "OFF_ICE", "COLD"].includes(quickFilter)
                    ? isLight
                      ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                      : "bg-[#262A32] text-white border-cyan-400/45 shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
                    : isLight
                    ? "bg-white text-slate-600 hover:text-slate-950 border-slate-200/90 shadow-sm"
                    : "bg-[#14161A] text-zinc-400 hover:text-zinc-200 border-white/[0.07]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {quickFilter === "SHOP" ? (
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  ) : quickFilter === "MULTISHEET" ? (
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                  ) : quickFilter === "BAR" ? (
                    <Utensils className="w-3.5 h-3.5 shrink-0" />
                  ) : quickFilter === "OFF_ICE" ? (
                    <Dumbbell className="w-3.5 h-3.5 shrink-0" />
                  ) : quickFilter === "COLD" ? (
                    <ThermometerSnowflake className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {quickFilter === "SHOP"
                      ? "Pro Shop"
                      : quickFilter === "MULTISHEET"
                      ? "Multi-Sheet"
                      : quickFilter === "BAR"
                      ? "Bar/Cafe"
                      : quickFilter === "OFF_ICE"
                      ? "Off-Ice"
                      : quickFilter === "COLD"
                      ? "Cold Alert"
                      : "Amenities"}
                  </span>
                </span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>
            </div>

            {openFilterMenu === "streaming" && (
              <div
                style={{ left: `${filterMenuLeft}px` }}
                className={`absolute mt-2 w-48 p-1.5 rounded-2xl border z-40 shadow-2xl flex flex-col gap-0.5 ${
                  isLight
                    ? "bg-white border-slate-200 text-slate-900"
                    : "bg-[#181B20] border-white/[0.12] text-zinc-100 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                }`}
              >
                {[
                  { id: "ALL", label: "Any Streaming" },
                  { id: "LIVEBARN", label: "LiveBarn" },
                  { id: "BLACKBEAR", label: "Black Bear TV" },
                  { id: "FLOHOCKEY", label: "FloHockey" },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setQuickFilter(st.id);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                      (st.id === "ALL" ? !["LIVEBARN", "BLACKBEAR", "FLOHOCKEY"].includes(quickFilter) : quickFilter === st.id)
                        ? isLight
                          ? "bg-sky-600 text-white"
                          : "bg-cyan-400/20 text-cyan-200"
                        : isLight
                        ? "hover:bg-slate-100 text-slate-700"
                        : "hover:bg-white/[0.07] text-zinc-300"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}

            {openFilterMenu === "amenities" && (
              <div
                style={{ left: `${filterMenuLeft}px` }}
                className={`absolute mt-2 w-52 p-1.5 rounded-2xl border z-40 shadow-2xl flex flex-col gap-0.5 ${
                  isLight
                    ? "bg-white border-slate-200 text-slate-900"
                    : "bg-[#181B20] border-white/[0.12] text-zinc-100 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                }`}
              >
                {[
                  { id: "ALL", label: "All Amenities" },
                  { id: "SHOP", label: "Pro Shop" },
                  { id: "MULTISHEET", label: "Multi-Sheet" },
                  { id: "BAR", label: "Bar/Cafe" },
                  { id: "OFF_ICE", label: "Off-Ice" },
                  { id: "COLD", label: "Cold Alert" },
                ].map((am) => (
                  <button
                    key={am.id}
                    type="button"
                    onClick={() => {
                      setQuickFilter(am.id);
                      setOpenFilterMenu(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                      (am.id === "ALL" ? !["SHOP", "MULTISHEET", "BAR", "OFF_ICE", "COLD"].includes(quickFilter) : quickFilter === am.id)
                        ? isLight
                          ? "bg-sky-600 text-white"
                          : "bg-cyan-400/20 text-cyan-200"
                        : isLight
                        ? "hover:bg-slate-100 text-slate-700"
                        : "hover:bg-white/[0.07] text-zinc-300"
                    }`}
                  >
                    {am.label}
                  </button>
                ))}
              </div>
            )}
            {quickFilter === 'STICK_PUCK' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 mt-1.5 border-t border-white/[0.06]">
                {[
                  { id: 'ALL', label: 'All 14 Days' },
                  { id: 'TODAY', label: 'Today' },
                  { id: 'TOMORROW', label: 'Tomorrow' },
                ].map((dChip) => (
                  <button
                    key={dChip.id}
                    type="button"
                    onClick={() => setSessionDayFilter(dChip.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 border transition ${
                      sessionDayFilter === dChip.id
                        ? isLight
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-400/20 text-emerald-200 border-emerald-400/45'
                        : isLight
                        ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        : 'bg-[#1A1D24] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                    }`}
                  >
                    {dChip.label}
                  </button>
                ))}
                <span className="opacity-30 px-0.5 text-xs">|</span>
                {[
                  { id: 'ALL', label: 'All Ice' },
                  { id: 'STICK_PUCK', label: 'Stick & Puck' },
                  { id: 'OPEN_HOCKEY', label: 'Open Hockey' },
                ].map((tChip) => (
                  <button
                    key={tChip.id}
                    type="button"
                    onClick={() => setSessionTypeFilter(tChip.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 border transition ${
                      sessionTypeFilter === tChip.id
                        ? isLight
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-cyan-400/20 text-cyan-200 border-cyan-400/45'
                        : isLight
                        ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        : 'bg-[#1A1D24] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                    }`}
                  >
                    {tChip.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 2026 Elevated Spatial Rink Cards */}
        {loading ? (
          <div
            className={`py-16 text-center flex flex-col items-center gap-3 ${
              isLight ? 'text-slate-500' : 'text-zinc-400'
            }`}
          >
            <RefreshCw
              className={`w-6 h-6 animate-spin ${isLight ? 'text-sky-600' : 'text-cyan-400'}`}
            />
            <p className="text-sm font-medium">Loading live rink telemetry...</p>
          </div>
        ) : errorMsg ? (
          <div className="bg-rose-950/40 border border-rose-500/40 rounded-[26px] p-4 text-sm text-rose-200">
            <strong>Connection check:</strong> {errorMsg}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredRinks.map((rink, idx) => {
              const delta = rink.live_score - rink.baseline_score;
              const theme = getScoreTheme(rink.live_score);
              const rinkAlerts = alerts.filter((a) => a.rink_id === rink.id);
              const hasPermFlag = rinkAlerts.some((a) => parseAlertMeta(a).isPermanent);
              const isWatched = watchedIds.includes(rink.id);
              const serviceTier = getHockeyServiceTier(rink);
              const shopVerified = isProShopVerified(rink);
              const conditionScore = getBlendedConditionRating(rink);
              const distanceLabel = sortByDistance ? formatDistance(rink.distanceMiles, rink.country || 'US') : null;

              return (
                <div
                  key={rink.id}
                  onClick={() => openRinkSheet(rink)}
                  className={`group hover:-translate-y-0.5 active:scale-[0.99] rounded-[28px] p-4 sm:p-5 cursor-pointer transition-all duration-200 border ${
                    isLight
                      ? `bg-white hover:bg-slate-50/90 border-slate-200/90 ${theme.glow} shadow-[0_8px_24px_-10px_rgba(15,23,42,0.1)]`
                      : `bg-gradient-to-b from-[#1D2026] to-[#15171B] hover:from-[#23272E] hover:to-[#191C21] border-white/[0.07] ${theme.glow} shadow-[0_14px_34px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)]`
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`font-mono-score w-10 h-10 rounded-2xl border flex items-center justify-center font-extrabold text-sm shrink-0 mt-0.5 ${theme.rank}`}
                      >
                        #{idx + 1}
                      </div>

                      <div className="min-w-0">
                        <h2
                          className={`font-extrabold text-base sm:text-lg transition-colors ${
                            isLight
                              ? 'text-slate-950 group-hover:text-sky-700'
                              : 'text-white group-hover:text-cyan-200'
                          }`}
                        >
                          {rink.name}
                        </h2>
                        <div
                          className={`text-xs mt-1 flex flex-wrap items-center gap-1.5 font-medium ${
                            isLight ? 'text-slate-500' : 'text-zinc-400'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRinkNavigation(rink);
                            }}
                            title={`Navigate to ${rink.name}`}
                            className={`inline-flex items-center gap-1.5 text-left transition-colors underline-offset-2 hover:underline ${
                              isLight
                                ? 'hover:text-sky-700'
                                : 'hover:text-cyan-300'
                            }`}
                          >
                            <MapPin
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isLight ? 'text-slate-400' : 'text-zinc-500'
                              }`}
                            />
                            <span>
                              {normalizeCommaString(`${rink.city || ''}, ${rink.state || ''}`)}
                              {(rink.country || 'US') === 'CA' ? ' · Canada' : ''}
                            </span>
                          </button>
                          {distanceLabel && (
                            <span
                              className={`font-mono-score text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${
                                isLight
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : 'bg-cyan-400/12 text-cyan-300 border-cyan-400/25'
                              }`}
                            >
                              {distanceLabel}
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-xs mt-0.5 flex items-center gap-1.5 font-semibold ${
                            isLight ? 'text-sky-700' : 'text-cyan-300/90'
                          }`}
                        >
                          <Layers
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isLight ? 'text-sky-600' : 'text-cyan-400'
                            }`}
                          />
                          <span>{formatMainCardSheets(rink)}</span>
                        </p>
                        {(() => {
                          const rinkSessions = sessionsByRinkId.get(String(rink.id));
                          if (!rinkSessions || rinkSessions.length === 0) return null;
                          const nextS = rinkSessions[0];
                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                                  isLight
                                    ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80'
                                    : 'bg-emerald-500/10 text-emerald-300/90 border-emerald-400/20'
                                }`}
                              >
                                <span>🏒 {nextS.session_type}</span>
                                <span className="opacity-60">·</span>
                                <span className="opacity-90">
                                  {formatSessionDayLabel(nextS.session_date)} {formatSessionTime12h(nextS.start_time)}
                                </span>
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end">
                      <div
                        className={`font-mono-score inline-flex items-baseline gap-1 px-3.5 py-1.5 rounded-2xl border font-extrabold text-xl ${theme.badge}`}
                      >
                        <span>{rink.live_score}</span>
                        <span className="text-[11px] font-bold opacity-70">/100</span>
                      </div>

                      {delta !== 0 && (
                        <div
                          className={`font-mono-score text-[11px] font-extrabold mt-1 ${
                            delta < 0
                              ? isLight
                                ? 'text-rose-600'
                                : 'text-rose-400'
                              : isLight
                              ? 'text-emerald-600'
                              : 'text-emerald-400'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta} live pulse
                        </div>
                      )}

                      <button
                        onClick={(e) => toggleWatchRink(e, rink)}
                        title={isWatched ? 'Remove from Weekend Rinks' : 'Watch Rink for Weekend'}
                        className={`mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 transition active:scale-95 ${
                          isWatched
                            ? isLight
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-amber-400/20 text-amber-200 border-amber-400/40'
                            : isLight
                            ? 'bg-slate-50 hover:bg-amber-50 text-slate-500 hover:text-amber-800 border-slate-200 hover:border-amber-300'
                            : 'bg-[#20242C] hover:bg-amber-400/10 text-zinc-400 hover:text-amber-200 border-white/[0.08] hover:border-amber-400/35'
                        }`}
                      >
                        <Star
                          className={`w-2.5 h-2.5 shrink-0 ${
                            isWatched ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                        <span>{isWatched ? 'Watching' : 'Watch Rink'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Compact Single-Line Typographic Telemetry Strip */}
                  <div
                    className={`mt-3 pt-2.5 px-0.5 border-t flex flex-nowrap items-center justify-center gap-1.5 sm:gap-3 whitespace-nowrap text-[10px] sm:text-[11px] font-medium ${
                      isLight
                        ? 'border-slate-100 text-slate-600'
                        : 'border-white/[0.06] text-zinc-300'
                    }`}
                  >
                    {(() => {
                      const sp = rink.streaming_provider;
                      const streamIcon =
                        sp === 'Black Bear TV' ? '🐻' : sp === 'FloHockey' ? '🎥' : '📺';
                      const hasStream = sp && sp !== 'None' && sp !== 'Unverified';

                      const shopStatusText = String(rink.pro_shop_status || '').toLowerCase();
                      const isEssentialsOnly =
                        /essentials\s*only|front\s*desk/i.test(shopStatusText) && !rink.has_hockey_vending;
                      const shopLabel =
                        serviceTier === 3
                          ? shopVerified
                            ? 'Full Pro Shop'
                            : 'Pro Shop'
                          : serviceTier === 2
                          ? 'Sharpening & Essentials'
                          : serviceTier === 1
                          ? isEssentialsOnly
                            ? 'Essentials Only'
                            : 'Equipment Vending'
                          : 'No Pro Shop';

                      const isCold = Number(rink.cold_penalty || 0) < 0;
                      const rawTemp = String(rink.inside_temp_rating || 'Comfortable')
                        .replace(/^[\s🥶❄️🧊]+/, '')
                        .replace(/\s*\([+-]?\d+\s*pts?\)/gi, '')
                        .trim();
                      const baseTemp = rawTemp.split(/\s*[—–-]\s*|\s+exposed\s+to\s+wind/i)[0].trim();
                      const shortTemp = /warm/i.test(rawTemp)
                        ? 'Warm Viewing'
                        : /moderate|comfortable|mall climate/i.test(rawTemp)
                        ? 'Comfortable'
                        : /freezing|icebox/i.test(rawTemp)
                        ? 'Icebox Cold'
                        : /cold|frigid|brisk|arctic|proper\s*barn/i.test(rawTemp)
                        ? 'Cold'
                        : /standard/i.test(rawTemp)
                        ? 'Standard Temp'
                        : (baseTemp || 'Comfortable').slice(0, 22);
                      const showColdMood = isCold || /proper\s*barn/i.test(shortTemp);

                      const amenityLabel = rink.has_bar_restaurant
                        ? 'Bar / Cafe'
                        : hasDedicatedOffIce(rink)
                        ? 'Off-Ice'
                        : null;

                      const dot = (
                        <span className={`shrink-0 ${isLight ? 'text-slate-300' : 'text-zinc-600'}`}>·</span>
                      );

                      return (
                        <>
                          <span className={`inline-flex items-center gap-1 shrink-0 ${!hasStream ? (isLight ? 'text-slate-400' : 'text-zinc-500') : ''}`}>
                            <Tv className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            <span>{hasStream ? sp : 'No Stream'}</span>
                          </span>
                          {dot}
                          <span className={`inline-flex items-center gap-1 shrink-0 ${serviceTier < 2 ? (isLight ? 'text-slate-400' : 'text-zinc-500') : ''}`}>
                            {serviceTier >= 3 ? (
                              <ShoppingBag className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            ) : serviceTier === 2 ? (
                              <Wrench className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            ) : serviceTier === 1 ? (
                              <Ticket className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            ) : null}
                            <span>{shopLabel}</span>
                          </span>
                          {dot}
                          <span
                            className={`inline-flex items-center gap-1 shrink-0 ${
                              isCold
                                ? isLight
                                  ? 'text-sky-700 font-semibold'
                                  : 'text-cyan-300 font-semibold'
                                : ''
                            }`}
                          >
                            {showColdMood && <span aria-hidden="true">🥶</span>}
                            <span>{shortTemp}</span>
                          </span>
                          {(() => {
                            const wcStatus = (rink.wheelchair_accessible_status || '').toLowerCase();
                            const wcLabel =
                              wcStatus === 'yes'
                                ? 'ADA'
                                : wcStatus === 'partial'
                                ? 'Partial ADA'
                                : null;
                            const fourthLabel = wcLabel || amenityLabel;
                            if (!fourthLabel) return null;
                            return (
                              <>
                                {dot}
                                <span
                                  className={`inline-flex items-center gap-1 shrink-0 ${
                                    wcLabel
                                      ? isLight
                                        ? 'text-emerald-700 font-semibold'
                                        : 'text-emerald-300 font-semibold'
                                      : ''
                                  }`}
                                >
                                  {wcLabel ? (
                                    <Accessibility className="w-3.5 h-3.5 shrink-0 opacity-85" />
                                  ) : rink.has_bar_restaurant ? (
                                    <Utensils className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                  ) : (
                                    <Dumbbell className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                  )}
                                  <span>{fourthLabel}</span>
                                </span>
                              </>
                            );
                          })()}
                        </>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer with Subtle Founder Admin Lock */}
      <footer
        className={`relative z-10 border-t py-7 px-4 text-center text-xs space-y-2.5 transition-colors ${
          isLight
            ? 'border-slate-200/80 bg-[#F3F5F8] text-slate-500'
            : 'border-white/[0.06] bg-[#0B0C0E] text-zinc-500'
        }`}
      >
        <p className={`font-bold ${isLight ? 'text-slate-800' : 'text-zinc-300'}`}>
          MyRinkRankings — Built by Travel Hockey Parents
        </p>
        <div className="flex flex-wrap justify-center items-center gap-5">
          <a
            href="mailto:myrinkrankings@gmail.com?subject=Rink%20Owner%20or%20Partner%20Inquiry"
            className={`font-semibold inline-flex items-center gap-1.5 ${
              isLight ? 'text-sky-700 hover:text-sky-600' : 'text-cyan-400 hover:text-cyan-300'
            }`}
          >
            <Mail className="w-3.5 h-3.5" /> Rink Owner / Partner Contact
          </a>
          <button
            onClick={() => {
              setShowLegalModal(true);
              pushModalHistory('legal');
            }}
            className={`underline font-medium ${
              isLight ? 'text-slate-500 hover:text-slate-900' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Affiliate Disclosure, Terms & Privacy
          </button>
          <button
            onClick={() => {
              if (isAdminUnlocked) {
                fetchPendingRinks();
                setShowAdminPinModal(true);
                pushModalHistory('admin');
              } else {
                setAdminPinInput('');
                setShowAdminPinModal(true);
                pushModalHistory('admin');
              }
            }}
            className={`inline-flex items-center gap-1 font-medium transition ${
              isLight ? 'text-slate-400 hover:text-slate-700' : 'text-zinc-600 hover:text-zinc-300'
            }`}
          >
            <Lock className="w-3 h-3" /> Admin
          </button>
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* SORTABLE LIVE PULSES MODAL                                            */}
      {/* ===================================================================== */}
      {showLiveReportsModal && (
        <div
          onClick={closeLiveReportsDrawer}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[34px] border overflow-hidden ${
              isLight
                ? 'bg-[#F8FAFC] border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.12] shadow-2xl text-zinc-100'
            }`}
          >
            <div
              className={`p-5 pb-3.5 border-b space-y-3 shrink-0 ${
                isLight ? 'border-slate-200 bg-white/80' : 'border-white/[0.08] bg-[#181B20]/80'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-amber-500" />
                    <h3 className={`font-extrabold text-lg ${isLight ? 'text-slate-950' : 'text-white'}`}>
                      Live Rink Reports
                    </h3>
                    <span
                      className={`font-mono-score text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                        isLight
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                      }`}
                    >
                      {alerts.length} active
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    Tap any update to open the rink card · Auto-resets in 3h–24h
                  </p>
                </div>

                <button
                  onClick={closeLiveReportsDrawer}
                  className={`p-2 rounded-full ${
                    isLight
                      ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                      : 'bg-[#272B33] text-zinc-300 hover:text-white'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLivePulseNearestClick}
                  disabled={locatingGps}
                  className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition border inline-flex items-center gap-1 ${
                    liveReportSort === 'NEAREST'
                      ? isLight
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-cyan-400 text-zinc-950 border-cyan-400'
                      : isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                      : 'bg-[#242830] hover:bg-[#2F3440] text-zinc-300 border-white/[0.08]'
                  }`}
                >
                  <LocateFixed className="w-3 h-3" />
                  <span>{locatingGps ? 'Locating...' : 'Nearest First'}</span>
                </button>

                {[
                  { id: 'WATCHED', label: '⭐ Watched Rinks' },
                  { id: 'NEWEST', label: 'Newest First' },
                  { id: 'IMPACT', label: 'Issues & Delays' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setLiveReportSort(opt.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition border ${
                      liveReportSort === opt.id
                        ? isLight
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-cyan-400 text-zinc-950 border-cyan-400'
                        : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        : 'bg-[#242830] hover:bg-[#2F3440] text-zinc-300 border-white/[0.08]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                {[
                  { id: 'ALL', label: 'All Categories' },
                  { id: 'Operations', label: 'Schedule & Ops' },
                  { id: 'Ice', label: 'Ice & Sheet' },
                  { id: 'Temperature', label: 'Temp & Glass' },
                  { id: 'Pro Shop', label: 'Pro Shop' },
                  { id: 'Streaming', label: 'Stream & Clock' },
                  { id: 'Restrooms', label: 'Restrooms' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setLiveReportCategory(cat.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition border ${
                      liveReportCategory === cat.id
                        ? isLight
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-[#2C323D] text-cyan-300 border-cyan-400/40'
                        : isLight
                        ? 'bg-white text-slate-600 border-slate-200'
                        : 'bg-[#14161A] text-zinc-400 border-white/[0.07]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5 flex-1">
              {sortedLiveReports.length === 0 ? (
                <div
                  className={`rounded-2xl p-8 text-center space-y-1.5 border ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-500'
                      : 'bg-[#14161A] border-white/[0.07] text-zinc-400'
                  }`}
                >
                  <p className={`font-extrabold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    No active reports in this view
                  </p>
                  <p className="text-xs">
                    All rinks are running at baseline conditions right now.
                  </p>
                </div>
              ) : (
                sortedLiveReports.map((al) => {
                  const target = rinksWithDistance.find((r) => r.id === al.rink_id);
                  const meta = parseAlertMeta(al);
                  const isWatched = target && watchedIds.includes(target.id);
                  const isNeg = al.score_impact < 0;
                  const isPos = al.score_impact > 0;
                  const distLabel =
                    target && liveReportSort === 'NEAREST'
                      ? formatDistance(target.distanceMiles, target.country || 'US')
                      : null;

                  return (
                    <div
                      key={al.id}
                      onClick={() => target && openRinkSheet(target)}
                      className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.99] ${
                        isWatched
                          ? isLight
                            ? 'bg-amber-50/70 hover:bg-amber-50 border-amber-300'
                            : 'bg-[#211E17] hover:bg-[#29251C] border-amber-400/35'
                          : isLight
                          ? 'bg-white hover:bg-slate-50 border-slate-200/90 shadow-sm'
                          : 'bg-[#181B20] hover:bg-[#20242C] border-white/[0.08]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-extrabold text-sm truncate ${
                              isLight ? 'text-slate-950' : 'text-white'
                            }`}
                          >
                            {target ? target.name : 'Rink'}
                          </span>
                          {distLabel && (
                            <span
                              className={`font-mono-score text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                isLight
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : 'bg-cyan-400/15 text-cyan-300 border-cyan-400/25'
                              }`}
                            >
                              {distLabel}
                            </span>
                          )}
                          {isWatched && (
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                isLight
                                  ? 'bg-amber-200/80 text-amber-900'
                                  : 'bg-amber-400/20 text-amber-200'
                              }`}
                            >
                              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                              Watching
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isLight
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-white/[0.06] text-zinc-400'
                            }`}
                          >
                            {meta.isPermanent ? 'Permanent' : al.category}
                          </span>
                        </div>

                        <p
                          className={`text-xs font-bold ${
                            isNeg
                              ? isLight
                                ? 'text-rose-700'
                                : 'text-rose-300'
                              : isPos
                              ? isLight
                                ? 'text-emerald-700'
                                : 'text-emerald-300'
                              : isLight
                              ? 'text-sky-800'
                              : 'text-sky-300'
                          }`}
                        >
                          {meta.cleanLabel}
                        </p>

                        <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                          {target ? `${normalizeCommaString(`${target.city || ''}, ${target.state || ''}`)} · ` : ''}
                          {formatTimeAgo(al.created_at)}
                          {meta.confirmations > 1 ? ` · Confirmed by ${meta.confirmations}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono-score text-xs font-extrabold px-2.5 py-1 rounded-xl border ${
                            isNeg
                              ? isLight
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                              : isPos
                              ? isLight
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                              : isLight
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-sky-500/15 text-sky-300 border-sky-400/30'
                          }`}
                        >
                          {al.score_impact > 0 ? `+${al.score_impact}` : `${al.score_impact} pts`}
                        </span>
                        <ChevronRight
                          className={`w-4 h-4 ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2026 SPATIAL BENTO RINK DETAIL SHEET + WAZE SUBMENU REPORTING         */}
      {/* ===================================================================== */}
      {selectedRink && (
        <DetailSheetErrorBoundary
          rinkId={selectedRink.id}
          rinkName={selectedRink.name}
          onClose={closeRinkSheet}
        >
        <div
          onClick={closeRinkSheet}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
        >
          <div
            ref={rinkSheetRef}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleCardTouchStart}
            onTouchMove={handleCardTouchMove}
            onTouchEnd={handleCardTouchEnd}
            style={{
              transform:
                dragOffset.x || dragOffset.y
                  ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`
                  : undefined,
              transition: dragOffset.x || dragOffset.y ? 'none' : 'transform 0.2s ease-out',
            }}
            className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[34px] p-5 sm:p-6 space-y-5 border ${
              isLight
                ? 'bg-[#F8FAFC] border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.1] shadow-[0_-16px_60px_rgba(0,0,0,0.9),inset_0_1px_0_0_rgba(255,255,255,0.16)] text-zinc-100'
            }`}
          >
            {/* Mobile Drag Handle */}
            <div
              className={`w-10 h-1 rounded-full mx-auto sm:hidden -mt-1 mb-2 ${
                isLight ? 'bg-slate-300' : 'bg-zinc-600'
              }`}
            />

            {/* Modal Header */}
            <div
              className={`space-y-2 border-b pb-4 ${
                isLight ? 'border-slate-200' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        isLight
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {selectedRink.verification_status}
                    </span>
                    {/* FULL RINK SURVEY LINK (TO BE BUILT LATER) */}
                    <button
                      type="button"
                      onClick={() => { /* Full survey flow queued for later */ }}
                      className="ml-auto text-[11px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100"
                    >
                      Full rink survey
                    </button>
                    
                  </div>
                  <h2
                    className={`text-xl sm:text-2xl font-extrabold mt-3 ${
                      isLight ? 'text-slate-950' : 'text-white'
                    }`}
                  >
                    {selectedRink.name}
                  </h2>
                  {Array.isArray(selectedRink.aliases) && selectedRink.aliases.length > 0 && (
                    <p className={`text-xs font-semibold mt-0.5 ${isLight ? 'text-sky-700' : 'text-cyan-300/90'}`}>
                      AKA / Formerly: {selectedRink.aliases.join(' · ')}
                    </p>
                  )}
                  {selectedRink.address && (
                    <button
                      type="button"
                      onClick={() => openRinkNavigation(selectedRink, true)}
                      title={`Navigate to ${formatRinkDisplayAddress(selectedRink)}`}
                      className={`text-left text-xs font-semibold underline-offset-2 hover:underline flex items-center gap-1.5 mt-1 transition ${
                        isLight ? 'text-sky-700 hover:text-sky-900' : 'text-cyan-300 hover:text-cyan-200'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{formatRinkDisplayAddress(selectedRink)}</span>
                    </button>
                  )}
                  <div className="flex flex-nowrap items-center gap-3.5 mt-3">
                    {selectedRink.phone && (
                      <a
                        href={`tel:${selectedRink.phone.replace(/[^+\d]/g, '')}`}
                        aria-label={`Call ${selectedRink.name}: ${selectedRink.phone}`}
                        title={`Call: ${selectedRink.phone}`}
                        className={`w-10 h-10 rounded-full inline-flex items-center justify-center border transition active:scale-95 shrink-0 ${
                          isLight
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 shadow-xs'
                            : 'bg-emerald-400/15 hover:bg-emerald-400/25 text-emerald-300 border-emerald-400/35'
                        }`}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    )}
                    {selectedRink.email && (
                      <a
                        href={`mailto:${selectedRink.email.trim()}`}
                        aria-label={`Email ${selectedRink.name}: ${selectedRink.email.trim()}`}
                        title={`Email: ${selectedRink.email.trim()}`}
                        className={`w-10 h-10 rounded-full inline-flex items-center justify-center border transition active:scale-95 shrink-0 ${
                          isLight
                            ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300 shadow-xs'
                            : 'bg-sky-400/15 hover:bg-sky-400/25 text-sky-300 border-sky-400/35'
                        }`}
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                    )}
                    {selectedRink.website && (
                      <a
                        href={
                          /^https?:\/\//i.test(selectedRink.website.trim())
                            ? selectedRink.website.trim()
                            : `https://${selectedRink.website.trim()}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Visit website for ${selectedRink.name}`}
                        title={`Website: ${selectedRink.website.trim()}`}
                        className={`w-10 h-10 rounded-full inline-flex items-center justify-center border transition active:scale-95 shrink-0 ${
                          isLight
                            ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300 shadow-xs'
                            : 'bg-indigo-400/15 hover:bg-indigo-400/25 text-indigo-300 border-indigo-400/35'
                        }`}
                      >
                        <Globe className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openHoursPopup('all')}
                      aria-label={`View hours for ${selectedRink.name}`}
                      title="Hours"
                      className={`w-10 h-10 rounded-full inline-flex items-center justify-center border transition active:scale-95 shrink-0 ${
                        hasAnyHours(selectedRink)
                          ? isLight
                            ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300 shadow-xs'
                            : 'bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 border-cyan-400/35'
                          : isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 shadow-xs'
                          : 'bg-[#252932] hover:bg-[#2F3440] text-zinc-300 border-white/[0.1]'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-end justify-between self-stretch shrink-0">
                  <div
                    className={`font-mono-score px-4 py-1.5 rounded-2xl border font-extrabold text-2xl ${
                      getScoreTheme(selectedRink.live_score).badge
                    }`}
                  >
                    {selectedRink.live_score}
                    <span className="text-xs font-bold opacity-70">/100</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => toggleWatchRink(e, selectedRink)}
                    className={`h-10 inline-flex items-center gap-1.5 px-3 rounded-full text-[11px] font-bold border transition active:scale-95 whitespace-nowrap shrink-0 ${
                      watchedIds.includes(selectedRink.id)
                        ? isLight
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-amber-400/20 text-amber-200 border-amber-400/40'
                        : isLight
                        ? 'bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border-slate-200 hover:border-amber-300'
                        : 'bg-[#22262F] hover:bg-amber-400/15 text-zinc-300 hover:text-amber-200 border-white/[0.1] hover:border-amber-400/35'
                    }`}
                  >
                    <Star
                      className={`w-3 h-3 ${
                        watchedIds.includes(selectedRink.id) ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                    {watchedIds.includes(selectedRink.id) ? 'Watching Weekend' : 'Watch Rink'}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <p
                  className={`min-w-0 text-xs font-bold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border leading-snug ${
                    isLight
                      ? 'bg-sky-50 text-sky-900 border-sky-200'
                      : 'bg-cyan-400/10 text-cyan-200 border-cyan-400/25'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatMainCardSheets(selectedRink)}</span>
                </p>
              </div>
            </div>

            {/* COLLAPSIBLE LIVE STATUS STRIP */}
            {selectedRinkAlerts.length > 0 && (() => {
              const sortedSheetAlerts = [...selectedRinkAlerts].sort((a, b) => {
                const aNeg = a.score_impact < 0 ? 1 : 0;
                const bNeg = b.score_impact < 0 ? 1 : 0;
                if (bNeg !== aNeg) return bNeg - aNeg;
                return new Date(b.created_at || 0) - new Date(a.created_at || 0);
              });

              const topAlert = sortedSheetAlerts[0];
              const topMeta = parseAlertMeta(topAlert);
              const extraCount = sortedSheetAlerts.length - 1;
              const isMulti = extraCount > 0;

              const getAlertRowStyle = (al, meta) => {
                const isNeg = al.score_impact < 0;
                const isPos = al.score_impact > 0;
                if (meta.isPermanent || isNeg) {
                  return {
                    row: isLight
                      ? 'bg-amber-50 border-amber-300/90 text-amber-950'
                      : 'bg-[#221C16] border-amber-400/35 text-amber-100',
                    dot: 'bg-amber-400',
                  };
                }
                if (isPos) {
                  return {
                    row: isLight
                      ? 'bg-emerald-50 border-emerald-300/90 text-emerald-950'
                      : 'bg-[#15221E] border-emerald-400/35 text-emerald-100',
                    dot: 'bg-emerald-400',
                  };
                }
                return {
                  row: isLight
                    ? 'bg-sky-50 border-sky-200 text-sky-950'
                    : 'bg-[#151F26] border-sky-400/30 text-sky-100',
                  dot: 'bg-sky-400',
                };
              };

              if (isMulti && !expandRinkAlerts) {
                const topStyle = getAlertRowStyle(topAlert, topMeta);
                return (
                  <button
                    type="button"
                    onClick={() => setExpandRinkAlerts(true)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl border text-xs text-left transition active:scale-[0.99] ${topStyle.row}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${topStyle.dot}`} />
                      <p className="truncate font-bold">
                        <span className="opacity-70 font-extrabold uppercase text-[10px] tracking-wider mr-1.5">
                          {topMeta.isPermanent ? 'Closed' : topAlert.category}
                        </span>
                        <span>{topMeta.cleanLabel}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isLight
                            ? 'bg-white/90 text-slate-900 border border-slate-300/80'
                            : 'bg-white/[0.12] text-white'
                        }`}
                      >
                        +{extraCount} more
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-75" />
                    </div>
                  </button>
                );
              }

              return (
                <div className="space-y-1.5">
                  {isMulti && (
                    <div className="flex items-center justify-between px-1 text-[11px]">
                      <span className={`font-extrabold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        {sortedSheetAlerts.length} Active Reports
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandRinkAlerts(false)}
                        className={`font-extrabold inline-flex items-center gap-1 ${
                          isLight ? 'text-sky-700 hover:text-sky-600' : 'text-cyan-300 hover:text-cyan-200'
                        }`}
                      >
                        <span>Collapse</span>
                      </button>
                    </div>
                  )}

                  {sortedSheetAlerts.map((al) => {
                    const meta = parseAlertMeta(al);
                    const style = getAlertRowStyle(al, meta);

                    return (
                      <div
                        key={al.id}
                        className={`flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl border text-xs ${style.row}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                          <p className="truncate font-bold">
                            <span className="opacity-70 font-extrabold uppercase text-[10px] tracking-wider mr-1.5">
                              {meta.isPermanent ? 'Closed' : al.category}
                            </span>
                            <span>{meta.cleanLabel}</span>
                            <span className="opacity-65 font-medium ml-1.5">
                              · {formatTimeAgo(al.created_at)}
                              {meta.confirmations > 1 ? ` (${meta.confirmations})` : ''}
                            </span>
                          </p>
                        </div>

                        <button
                          disabled={busyAction}
                          onClick={() => handleResolveAlert(selectedRink, al, false)}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition active:scale-95 ${
                            isLight
                              ? 'bg-white/90 hover:bg-white text-slate-800 border border-slate-200/80'
                              : 'bg-white/[0.08] hover:bg-white/[0.15] text-zinc-200'
                          }`}
                        >
                          Clear
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* FACILITY EXTERIOR PHOTO */}
            <div
              className={`relative overflow-hidden rounded-[24px] border ${
                isLight ? 'border-slate-200 bg-slate-100' : 'border-white/[0.08] bg-[#0F1114]'
              }`}
            >
              {selectedRink.exterior_image_url ? (
                <div className="relative h-44 sm:h-56 w-full">
                  <img
                    src={selectedRink.exterior_image_url}
                    alt={`${selectedRink.name} exterior`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isLight ? 'bg-sky-100 text-sky-700' : 'bg-cyan-400/15 text-cyan-300'
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-extrabold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        Need to see the outside first?
                      </p>
                      <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        Open Street View or exterior photos on Google Maps
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${selectedRink.name} ${selectedRink.city} ${selectedRink.state}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-extrabold text-[11px] border transition ${
                      isLight
                        ? 'bg-white hover:bg-slate-50 text-slate-900 border-slate-300 shadow-sm'
                        : 'bg-[#1D2026] hover:bg-[#262A33] text-cyan-300 border-cyan-400/30'
                    }`}
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Street View</span>
                  </a>
                </div>
              )}
            </div>

            {/* CROWDSOURCED FACILITY CONDITION & UPKEEP */}
            <div
              className={`rounded-[24px] p-4 space-y-2.5 border ${
                isLight
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-[#0F1114] border-white/[0.07] shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3
                    className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                      isLight ? 'text-indigo-700' : 'text-indigo-300'
                    }`}
                  >
                    <Building2 className="w-4 h-4" /> Facility Condition & Aesthetics
                  </h3>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    Cleanliness, locker room upkeep & modernization ({selectedRink.condition_rating_count || 0}{' '}
                    parent {(selectedRink.condition_rating_count || 0) === 1 ? 'rating' : 'ratings'})
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`font-mono-score text-sm font-extrabold px-3 py-1 rounded-full border ${
                      isLight
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-indigo-400/15 text-indigo-300 border-indigo-400/30'
                    }`}
                  >
                    {getBlendedConditionRating(selectedRink).toFixed(1)} / 5.0
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((num) => {
                  const userVoted = conditionVotes[selectedRink.id] === num;
                  return (
                    <button
                      key={num}
                      disabled={busyAction}
                      onClick={() => handleRateCondition(selectedRink, num)}
                      className={`py-2 px-1 rounded-xl border text-center transition active:scale-95 ${
                        userVoted
                          ? isLight
                            ? 'bg-indigo-600 text-white border-indigo-600 font-extrabold shadow-sm'
                            : 'bg-indigo-500 text-white border-indigo-400 font-extrabold shadow-md'
                          : isLight
                          ? 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200 font-bold'
                          : 'bg-[#1A1D24] hover:bg-[#232732] text-zinc-300 border-white/[0.08] font-bold'
                      }`}
                    >
                      <div className="font-mono-score text-xs">{num}★</div>
                      <div className="text-[9px] leading-tight opacity-85 truncate mt-0.5">
                        {num === 1 ? 'Dump' : num === 3 ? 'Average' : num === 5 ? 'Modern' : '\u00A0'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* WAZE-STYLE 6-CATEGORY REPORT & UPDATE ENGINE */}
            <div
              className={`rounded-[24px] p-4 space-y-3.5 border ${
                isLight
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-[#0F1114] border-white/[0.07] shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)]'
              }`}
            >
              {!activeCategory ? (
                <>
                  <div className="flex items-center justify-between">
                    <h3
                      className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                        isLight ? 'text-sky-800' : 'text-cyan-300'
                      }`}
                    >
                      <Flame className="w-4 h-4 text-amber-500" /> At This Rink? Tap a Category to Report
                    </h3>
                    <span className={`text-[11px] font-medium ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                      Waze-style 2-tap pulse
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {WAZE_CATEGORIES.map((cat) => {
                      const IconComp = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => setActiveCategory(cat)}
                          className={`text-left active:scale-[0.98] rounded-2xl p-3 transition-all space-y-1.5 border ${
                            isLight
                              ? 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/90 hover:border-sky-400'
                              : 'bg-gradient-to-b from-[#1B1E24] to-[#15171C] hover:from-[#232730] hover:to-[#1A1D24] border-white/[0.08] hover:border-cyan-400/35'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                              isLight ? cat.accentLight : cat.accentDark
                            }`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div>
                            <p
                              className={`text-xs font-extrabold ${
                                isLight ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {cat.title}
                            </p>
                            <p
                              className={`text-[10px] leading-tight mt-0.5 ${
                                isLight ? 'text-slate-500' : 'text-zinc-400'
                              }`}
                            >
                              {cat.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div
                    className={`flex items-center justify-between border-b pb-2.5 ${
                      isLight ? 'border-slate-200' : 'border-white/[0.07]'
                    }`}
                  >
                    <button
                      onClick={() => setActiveCategory(null)}
                      className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                        isLight ? 'text-sky-700 hover:text-sky-600' : 'text-cyan-300 hover:text-cyan-200'
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>All Categories</span>
                    </button>
                    <span className={`text-xs font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {activeCategory.title}
                    </span>
                  </div>

                  {activeCategory.showPostedHoursNote && (
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-[11px] flex items-start gap-2 border ${
                        isLight
                          ? 'bg-sky-50 border-sky-200 text-sky-900'
                          : 'bg-sky-950/40 border-sky-400/25 text-sky-200'
                      }`}
                    >
                      <Info
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isLight ? 'text-sky-600' : 'text-sky-300'
                        }`}
                      />
                      <div>
                        <strong>Facility Pro Shop Info:</strong> {selectedRink.pro_shop_status}.{' '}
                        <span className="opacity-90">
                          If it’s an early game before normal shop hours, use the neutral{' '}
                          <strong>0 pt info tag</strong> below instead of reporting it closed.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {activeCategory.options.map((opt) => {
                      const minsLeft = getRemainingCooldownMins(selectedRink.id, opt.id);
                      const onCooldown = minsLeft > 0;
                      const alreadyActive = alerts.some(
                        (al) =>
                          al.rink_id === selectedRink.id &&
                          parseAlertMeta(al).cleanLabel.toLowerCase() === opt.label.toLowerCase()
                      );

                      let pillStyle = isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                        : 'bg-[#1D2026] hover:bg-[#262A33] border-white/[0.09] text-zinc-100';
                      let badgeText = '';
                      let badgeColor = isLight ? 'text-slate-700' : 'text-zinc-300';

                      if (opt.type === 'issue') {
                        pillStyle = isLight
                          ? 'bg-rose-50/70 hover:bg-rose-100/70 border-rose-200 text-slate-900'
                          : 'bg-[#221B1E] hover:bg-[#2C2126] border-rose-400/25 text-zinc-100';
                        badgeText = alreadyActive ? 'Active · Confirm' : 'Report Issue';
                        badgeColor = alreadyActive
                          ? isLight
                            ? 'text-amber-700'
                            : 'text-amber-300'
                          : isLight
                          ? 'text-rose-600'
                          : 'text-rose-400';
                      } else if (opt.type === 'info' || opt.type === 'facility_fact' || opt.type === 'shop_tier_fact') {
                        pillStyle = isLight
                          ? 'bg-sky-50/80 hover:bg-sky-100/80 border-sky-200 text-sky-950'
                          : 'bg-[#182026] hover:bg-[#1E2932] border-sky-400/25 text-sky-100';
                        badgeText =
                          opt.type === 'facility_fact'
                            ? `${Number(selectedRink.corner_mats_confirmations) || 0}/${CORNER_MATS_THRESHOLD} Verified`
                            : opt.type === 'shop_tier_fact'
                            ? `${Number(selectedRink.shop_essentials_confirmations) || 0}/${SHOP_ESSENTIALS_THRESHOLD} Confirms`
                            : 'Info Note';
                        badgeColor = isLight ? 'text-sky-700' : 'text-sky-300';
                      } else if (opt.type === 'positive') {
                        pillStyle = isLight
                          ? 'bg-emerald-50/80 hover:bg-emerald-100/80 border-emerald-200 text-emerald-950'
                          : 'bg-[#182320] hover:bg-[#1E2E2A] border-emerald-400/25 text-emerald-100';
                        badgeText = 'Positive Pulse';
                        badgeColor = isLight ? 'text-emerald-700' : 'text-emerald-400';
                      } else if (opt.type === 'permanent') {
                        pillStyle = isLight
                          ? 'bg-rose-100/80 hover:bg-rose-200/70 border-rose-300 text-rose-950'
                          : 'bg-rose-950/40 hover:bg-rose-950/60 border-rose-500/35 text-rose-200';
                        badgeText = 'Flag Permanent';
                        badgeColor = isLight ? 'text-rose-700' : 'text-rose-300';
                      }

                      return (
                        <button
                          key={opt.id}
                          disabled={busyAction || onCooldown}
                          onClick={() => handleWazeOptionTap(selectedRink, activeCategory, opt)}
                          className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left text-xs font-bold transition-all active:scale-[0.99] ${
                            onCooldown
                              ? isLight
                                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                : 'bg-[#14161A] border-white/[0.04] text-zinc-500 cursor-not-allowed'
                              : pillStyle
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {(opt.type === 'info' || opt.type === 'facility_fact' || opt.type === 'shop_tier_fact') && (
                              <Info
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isLight ? 'text-sky-600' : 'text-sky-400'
                                }`}
                              />
                            )}
                            {opt.type === 'permanent' && (
                              <Ban
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isLight ? 'text-rose-600' : 'text-rose-400'
                                }`}
                              />
                            )}
                            <span>{opt.label}</span>
                          </span>
                          <span className={`font-mono-score font-extrabold shrink-0 ${badgeColor}`}>
                            {onCooldown ? `Wait ${minsLeft}m` : badgeText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Standardized 3-Box Rink Fact Sheet */}
            {(() => {
              const cardClass = `rounded-[24px] p-4 sm:p-5 border ${
                isLight
                  ? 'bg-white border-slate-200 shadow-sm text-slate-700'
                  : 'bg-gradient-to-b from-[#1B1E24] to-[#15171C] border-white/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] text-zinc-300'
              }`;
              const headerClass = `font-extrabold flex items-center justify-between gap-2 text-sm pb-2.5 mb-1 border-b ${
                isLight ? 'text-sky-700 border-slate-100' : 'text-cyan-300 border-white/[0.07]'
              }`;
              const rowClass = `flex items-baseline justify-between gap-3 py-1.5 border-b last:border-b-0 ${
                isLight ? 'border-slate-100' : 'border-white/[0.05]'
              }`;
              const labelClass = `shrink-0 text-[11px] font-medium ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`;
              const valClass = `text-right text-xs font-extrabold ${
                isLight ? 'text-slate-950' : 'text-white'
              }`;

              const cleanTemp =
                String(selectedRink.inside_temp_rating || '')
                  .replace(/\s*\([+-]?\d+\s*pts?\)/gi, '')
                  .replace(/[^\x20-\x7E]/g, '')
                  .trim() || 'Not Verified';

              const lowerTemp = cleanTemp.toLowerCase();
              const isWarmTemp = /warm|heated|comfortable|pleasant|mild|cozy/.test(lowerTemp);
              const isColdTemp = /cold|frigid|icebox|chill|freezing|brisk|arctic/.test(lowerTemp);

              const rawParking = `${selectedRink.parking_lot_size || ''} ${selectedRink.parking_bag_drop || ''}`.toLowerCase();
              const costPrefix = selectedRink.parking_is_paid ? 'Paid' : 'Free';
              let parkingTier = 'Standard Lot';
              if (/garage|deck/.test(rawParking)) {
                parkingTier = /large|huge|spacious|ample|plenty|overflow/.test(rawParking)
                  ? 'Garage / Large Lot'
                  : 'Garage';
              } else if (/huge|massive|overflow|tournament|tourney|multi-lot/.test(rawParking)) {
                parkingTier = 'Huge Lot (Overflow / Tourney Ready)';
              } else if (/large|spacious|ample|plenty/.test(rawParking)) {
                parkingTier = 'Large On-Site Lot';
              } else if (/small|tight|limited|compact|street|cramped|tough/.test(rawParking)) {
                parkingTier = 'Small / Tight Lot';
              }
              const formattedParking = `${costPrefix} · ${parkingTier}`;

              const rawMonitors = String(selectedRink.locker_room_monitors || '').trim();
              const lowerMonitors = rawMonitors.toLowerCase();
              let formattedMonitors = 'Not Verified';
              if (rawMonitors) {
                if (/none|no\b|unverified|unknown|n\/a/.test(lowerMonitors)) {
                  formattedMonitors = 'None Reported';
                } else {
                  formattedMonitors = 'Yes (Live Rink & Locker Assignments)';
                }
              }

              const sheetCount = Number(selectedRink.sheets) || 1;
              const cleanedFoodNote = selectedRink.nearby_fallback_notes
                ? selectedRink.nearby_fallback_notes
                    .replace(/^(?:hockeymonkey|monkeysports|pure hockey|pro hockey life|source for sports)[^&]*&\s*/i, '')
                    .trim()
                : '';

              return (
                <div className="space-y-3">
            {/* UPCOMING STICK & PUCK / OPEN HOCKEY SCHEDULE */}
            {(() => {
              const modalSessions = sessions.filter((s) => String(s.rink_id) === String(selectedRink.id));
              if (modalSessions.length === 0) return null;
              const visibleSessions = expandRinkSessions ? modalSessions : modalSessions.slice(0, 1);
              const latestVerified = modalSessions.reduce((latest, cur) => {
                if (!cur.last_verified_at) return latest;
                return !latest || cur.last_verified_at > latest ? cur.last_verified_at : latest;
              }, null);
              return (
                <div
                  className={`rounded-2xl border p-3.5 space-y-2.5 ${
                    isLight
                      ? 'bg-emerald-50/70 border-emerald-200/90'
                      : 'bg-[#121C19] border-emerald-400/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">🏒</span>
                      <h3
                        className={`text-xs font-extrabold uppercase tracking-wider ${
                          isLight ? 'text-emerald-900' : 'text-emerald-300'
                        }`}
                      >
                        Stick &amp; Puck / Open Ice ({modalSessions.length})
                      </h3>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isLight
                          ? 'bg-white text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-400/15 text-emerald-200'
                      }`}
                    >
                      {formatSessionFreshness(latestVerified)}
                    </span>
                  </div>

                  {selectedRinkAlerts.length > 0 && (
                    <div
                      className={`mb-2.5 px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                        isLight
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                      }`}
                    >
                      <span>⚠️</span>
                      <span>Active Rink Alert: {selectedRinkAlerts[0].message}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    {visibleSessions.map((s) => (
                      <div
                        key={s.id || s.unique_fingerprint}
                        className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 border ${
                          isLight
                            ? 'bg-white border-emerald-200/70'
                            : 'bg-[#0E1312] border-white/[0.07]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                                String(s.session_type).toLowerCase().includes('stick')
                                  ? isLight
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-cyan-400/15 text-cyan-200'
                                  : isLight
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-emerald-400/15 text-emerald-300'
                              }`}
                            >
                              {s.session_type}
                            </span>
                            <span
                              className={`text-xs font-extrabold ${
                                isLight ? 'text-slate-900' : 'text-zinc-100'
                              }`}
                            >
                              {formatSessionDayLabel(s.session_date)} · {formatSessionTime12h(s.start_time)} – {formatSessionTime12h(s.end_time)}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] mt-0.5 truncate ${
                              isLight ? 'text-slate-600' : 'text-zinc-400'
                            }`}
                          >
                            {s.title}
                            {s.cost_notes ? ` · ${s.cost_notes}` : ''}
                          </p>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5">
                          {(() => {
                            const fKey = String(s.id || s.unique_fingerprint);
                            })()}
                          {(s.booking_url || s.source_url) && (() => {
                            const hasExplicitBooking = Boolean(
                              s.booking_url && (!s.source_url || s.booking_url.trim() !== s.source_url.trim())
                            );
                            const baseUrl = (hasExplicitBooking ? s.booking_url : (s.booking_url || s.source_url)).trim();
                            const looksLikeScheduleOnly =
                              /(?:\/schedule|schedule\.|\/calendar|calendar-page|master-schedule|stick-puck\.php|info\.aspx\?eventid=)/i.test(baseUrl) &&
                              !/(?:event-registration|\/form\/|\/register|booking|checkout|reservations)/i.test(baseUrl);
                            const looksLikeBooking =
                              /(?:event-registration|\/form\/|\/register|booking|checkout|reservations|daysmartrecreation\.com)/i.test(baseUrl) ||
                              (hasExplicitBooking && !looksLikeScheduleOnly);
                            const isDirectBooking = Boolean(looksLikeBooking && !looksLikeScheduleOnly);

                            const supportsDateParam =
                              Boolean(s.session_date) &&
                              (/daysmartrecreation\.com|event-registration/i.test(baseUrl) || /[?&]date=\d{4}-\d{2}-\d{2}/i.test(baseUrl));

                            const href = supportsDateParam
                              ? (/[?&]date=\d{4}-\d{2}-\d{2}/.test(baseUrl)
                                  ? baseUrl.replace(/([?&]date=)\d{4}-\d{2}-\d{2}/, `$1${s.session_date}`)
                                  : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}date=${encodeURIComponent(s.session_date)}`)
                              : baseUrl;

                            const label = isDirectBooking ? 'Book' : 'Calendar';
                            const dateSuffix = s.session_date ? ` for ${s.session_date}` : '';
                            const title = isDirectBooking
                              ? `Direct booking${dateSuffix} (rink login may be required)`
                              : `Rink schedule${dateSuffix} (rink login may be required to book)`;

                            return (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={title}
                                onClick={(e) => e.stopPropagation()}
                                className={`text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg border transition active:scale-95 ${
                                  isLight
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                    : 'bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-200 border-emerald-400/35'
                                }`}
                              >
                                {label}
                              </a>
                            );
                          })()}
                        </div>
                      </div>
                    ))}
                  </div>

                  {modalSessions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setExpandRinkSessions((prev) => !prev)}
                      className={`mt-2.5 w-full text-center text-xs font-extrabold py-1.5 rounded-xl border transition ${
                        isLight
                          ? 'bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-emerald-300 border-white/[0.08]'
                      }`}
                    >
                      {expandRinkSessions
                        ? 'Show Fewer Sessions'
                        : `Show All ${modalSessions.length} Upcoming Sessions`}
                    </button>
                  )}

                  {expandRinkSessions && (
                    <div className="mt-2.5">
                      <RinkAlertsAndStatusPanel
                        rinkId={selectedRink.id}
                        rinkName={selectedRink.name}
                        compact
                      />
                    </div>
                  )}
                </div>
              );
            })()}




                <div className="space-y-3 text-xs">
                  {/* BOX 3: PRO SHOP & FOOD */}
                  <div className={cardClass}>
                    <div className={headerClass}>
                      <span className="inline-flex items-center gap-1.5">
                        <ShoppingBag className="w-4 h-4" /> Pro Shop &amp; Food
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                        Gear &amp; Fuel
                      </span>
                    </div>
                    <div>
                      <div className={`${rowClass} !flex-col !items-stretch gap-1.5`}>
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className={labelClass}>On-Site Pro Shop:</span>
                          <span className={`${valClass} inline-flex items-center justify-end gap-1`}>
                            <span>
                              {(getHockeyServiceTier(selectedRink) >= 3
                                ? (selectedRink.pro_shop_status || 'Full Pro Shop').replace(
                                    /\s*&\s*skate\s+sharpening/i,
                                    ''
                                  )
                                : selectedRink.pro_shop_status) || 'None Reported'}
                              {getHockeyServiceTier(selectedRink) === 3 &&
                                !isProShopVerified(selectedRink) &&
                                ' (Unverified)'}
                            </span>
                            {(getHockeyServiceTier(selectedRink) >= 2 ||
                              Boolean(selectedRink.amenity_hours?.pro_shop?.trim())) && (
                              <button
                                type="button"
                                onClick={() => openHoursPopup('pro_shop')}
                                aria-label="View Pro Shop hours"
                                title="Pro Shop Hours"
                                className={`w-5 h-5 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 ${
                                  isLight
                                    ? 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 border-slate-200/90'
                                    : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-400 hover:text-zinc-200 border-white/[0.09]'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </span>
                        </div>
                        {nearbyGearSupport && (() => {
                          const backupItems = [];
                          if (nearbyGearSupport.closestRetailShop) {
                            backupItems.push({
                              key: `retail-${nearbyGearSupport.closestRetailShop.id || nearbyGearSupport.closestRetailShop.name}`,
                              label: nearbyGearSupport.closestRetailShop.name,
                              milesAway: nearbyGearSupport.closestRetailShop.milesAway,
                              target: nearbyGearSupport.closestRetailShop,
                            });
                          }
                          if (nearbyGearSupport.closestVerifiedRinkShop) {
                            const rShop = nearbyGearSupport.closestVerifiedRinkShop;
                            const hasVerifiedShopOrSharpening =
                              isProShopVerified(rShop) &&
                              (getHockeyServiceTier(rShop) >= 2 || Boolean(rShop.has_skate_sharpening));
                            if (hasVerifiedShopOrSharpening) {
                              backupItems.push({
                                key: `rink-${rShop.id || rShop.name}`,
                                label: rShop.name,
                                milesAway: rShop.milesAway,
                                target: rShop,
                              });
                            }
                          }

                          if (backupItems.length === 0) {
                            const hasOnSiteShopOrSharpening =
                              getHockeyServiceTier(selectedRink) >= 2 ||
                              Boolean(selectedRink.has_skate_sharpening);
                            if (hasOnSiteShopOrSharpening) return null;

                            return (
                              <div className="flex flex-wrap items-center justify-end gap-1.5 w-full">
                                <span
                                  className={`max-w-full text-left text-[11px] font-semibold leading-snug whitespace-nowrap px-2.5 py-1 rounded-xl border ${
                                    isLight
                                      ? "bg-rose-50/95 text-rose-800 border-rose-200/90"
                                      : "bg-rose-500/12 text-rose-200 border-rose-400/30"
                                  }`}
                                >
                                  No shop within 15 mi
                                </span>
                              </div>
                            );
                          }

                          return (
                            <div className="flex flex-wrap items-center justify-end gap-1.5 w-full">
                              {backupItems.map((item) => {
                                const driveSummary = formatDriveTimeAndMiles(
                                  item.milesAway,
                                  nearbyGearSupport.rinkCountry
                                );
                                return (
                                  <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => openBackupDestinationNav(item.target)}
                                    className={`max-w-full text-left text-[11px] font-semibold leading-snug line-clamp-2 sm:whitespace-nowrap px-2.5 py-1 rounded-xl border transition active:scale-[0.98] ${
                                      isLight
                                        ? "bg-sky-50/90 hover:bg-sky-100 text-sky-900 border-sky-200/90"
                                        : "bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-200 border-cyan-400/25"
                                    }`}
                                  >
                                    <span>{item.label}</span>
                                    {driveSummary ? (
                                      <span className={isLight ? "text-sky-700/85" : "text-cyan-300/80"}>
                                        {" · "}
                                        {driveSummary}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>24/7 Gear Vending:</span>
                        <span className={valClass}>
                          {selectedRink.has_hockey_vending ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Food &amp; Dining:</span>
                        <span className={`${valClass} inline-flex items-center justify-end gap-1`}>
                          <span>{normalizeFoodTierLabel(selectedRink)}</span>
                          {(hasStaffedFood(selectedRink) ||
                            Boolean(
                              (
                                selectedRink.amenity_hours?.restaurant ||
                                selectedRink.amenity_hours?.food ||
                                selectedRink.amenity_hours?.snack_bar ||
                                ''
                              ).trim()
                            )) && (
                            <button
                              type="button"
                              onClick={() => openHoursPopup('food')}
                              aria-label="View Food and Dining hours"
                              title="Food & Dining Hours"
                              className={`w-5 h-5 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 ${
                                isLight
                                  ? 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 border-slate-200/90'
                                  : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-400 hover:text-zinc-200 border-white/[0.09]'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Bar / Lounge:</span>
                        <span className={`${valClass} inline-flex items-center justify-end gap-1`}>
                          <span>{hasOnSiteBar(selectedRink) ? 'Yes (On-Site)' : 'No'}</span>
                          {hasOnSiteBar(selectedRink) && (
                            <button
                              type="button"
                              onClick={() => openHoursPopup('bar')}
                              aria-label="View Bar and Lounge hours"
                              title="Bar / Lounge Hours"
                              className={`w-5 h-5 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 ${
                                isLight
                                  ? 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 border-slate-200/90'
                                  : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-400 hover:text-zinc-200 border-white/[0.09]'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </span>
                      </div>
                      {(() => {
                        const rawNote = String(cleanedFoodNote || '').trim();
                        const hasFirstTimerCue = /first[-\s]?timer|beginner|new\s+to\s+hockey|rental/i.test(rawNote);
                        const hasNoOnSiteAmenities =
                          getHockeyServiceTier(selectedRink) === 0 &&
                          !selectedRink.has_hockey_vending &&
                          !hasStaffedFood(selectedRink) &&
                          !hasOnSiteBar(selectedRink);
                        const firstTimerLine = hasFirstTimerCue
                          ? rawNote
                          : hasNoOnSiteAmenities
                          ? ''
                          : null;
                        const nearbyOnlyNote = hasFirstTimerCue ? null : rawNote;

                        return (
                          <>
                            <div className={rowClass}>
                              <span className={labelClass}>Surrounding Area:</span>
                              <span className={valClass}>
                                {(() => {
                                  const raw = String(selectedRink.nearby_fallback_notes || '').trim();
                                  if (!raw) return 'Check local area for nearby food and coffee.';
                                  const withoutFirstTimer = raw
                                    .replace(/(?:1st[-\s]?timer|first[-\s]?timer)\s*tip\s*:\s*[^.]*\.?/gi, '')
                                    .replace(/\s{2,}/g, ' ')
                                    .replace(/^[;,.\s]+|[;,.\s]+$/g, '');
                                  if (!withoutFirstTimer) {
                                    return 'Check local area for nearby food and coffee.';
                                  }
                                  const hasOnSiteFoodOrBar =
                                    hasStaffedFood(selectedRink) || hasOnSiteBar(selectedRink);
                                  const stripOnSiteAndGear = (str) =>
                                    str
                                      .split(/[;.]/)
                                      .map((part) => part.trim())
                                      .filter(
                                        (part) =>
                                          part &&
                                          !/\bon-?site\b/i.test(part) &&
                                          !/\boverlooking\s+rinks?\b/i.test(part) &&
                                          !/^(?:full\s+pro\s+shop|pro\s+shop\s+on-?site|basic\s+counter\s+only)\b/i.test(part) &&
                                          !/\b(?:gear|sharpening|pro\s*shop)\b/i.test(part)
                                      )
                                      .join('; ');
                                  const offSiteOnly = stripOnSiteAndGear(withoutFirstTimer);
                                  const sourceText = offSiteOnly || (hasOnSiteFoodOrBar ? 'Food & coffee' : withoutFirstTimer);
                                  const baseText = sourceText
                                    .replace(/(?:under\s+5|<\s*5)\s*mins?\s*away/gi, '~1–2 mins away')
                                    .replace(/<\s*5/g, '~1–2')
                                    .replace(/^(?:local\s+)?(food\s*&\s*coffee)/i, 'Food & coffee')
                                    .replace(/\b1\s*mins?\b/gi, '1 min')
                                    .replace(/\b(\d+(?:[–-]\d+)?)\s*min\s*away/gi, '$1 mins away')
                                    .trim();
                                  const chosen = /mins?\s*away/i.test(baseText)
                                    ? baseText
                                    : `${baseText} (~5–10 mins away)`;
                                  return chosen.charAt(0).toUpperCase() + chosen.slice(1);
                                })()}
                              </span>
                            </div>
                            {firstTimerLine && (
                              <div className={rowClass}>
                                <span className={labelClass}>First-Timer Tip:</span>
                                <span className={valClass}>
                                  {firstTimerLine.charAt(0).toUpperCase() + firstTimerLine.slice(1)}
                                </span>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                  </div>
                  {/* BOX 2: VIEWING & COMFORT */}
                  <div className={cardClass}>
                    <div className={headerClass}>
                      <span className="inline-flex items-center gap-1.5">
                        <Eye className="w-4 h-4 shrink-0" /> Viewing &amp; Comfort
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                        Spectator Info
                      </span>
                    </div>
                    <div>
                      <div className={rowClass}>
                        <span className={labelClass}>Rink Temp:</span>
                        <span className={`${valClass} inline-flex items-center justify-end gap-1.5`}>
                          {isColdTemp && <span aria-hidden="true">🥶</span>}
                          {(/hot|sweltering|very warm|stifling/i.test(lowerTemp) || isWarmTemp && /hot|warm/i.test(lowerTemp) && !/mild|comfortable|pleasant|cozy|decent/i.test(lowerTemp)) && (
                            <span aria-hidden="true">🥵</span>
                          )}
                          <span>{cleanTemp}</span>
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Viewing Setup:</span>
                        <span className={valClass}>
                          {selectedRink.viewing_comfort || 'Bleachers / rinkside seating'}
                        </span>
                      </div>
                        <div className={rowClass}>
                          <span className={labelClass}>Bleacher Setup:</span>
                          <span className={`${valClass} inline-flex items-center justify-end`}>
                            <span>{selectedRink.bleacher_setup || 'Bleacher layout varies'}</span>
                            {(() => {
                              const count = Number(selectedRink.bleacher_setup_confirmations) || 0;
                              const threshold = CORNER_MATS_THRESHOLD || 3;
                              const verified = Boolean(selectedRink.bleacher_setup_verified) || count >= threshold;
                              return verified
                                ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                                : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                            })()}
                          </span>
                        </div>
                        <div className={rowClass}>
                          <span className={labelClass}>Overhead Bleacher Heaters:</span>
                          <span className={`${valClass} inline-flex items-center justify-end`}>
                            <span>
                              {selectedRink.overhead_bleacher_heaters === true
                                ? 'Overhead heaters'
                                : selectedRink.overhead_bleacher_heaters === false
                                ? 'No overhead heaters'
                                : 'Heater status varies'}
                            </span>
                            {(() => {
                              const count = Number(selectedRink.overhead_bleacher_heaters_confirmations) || 0;
                              const threshold = CORNER_MATS_THRESHOLD || 3;
                              const verified = Boolean(selectedRink.overhead_bleacher_heaters_verified) || count >= threshold;
                              return verified
                                ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                                : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                            })()}
                          </span>
                        </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Heated Viewing:</span>
                        <span className={`${valClass} inline-flex items-center justify-end`}>
                          <span>{selectedRink.heated_viewing_setup || 'Indoor / lounge view varies'}</span>
                          {(() => {
                            const count = Number(selectedRink.heated_viewing_confirmations) || 0;
                            const threshold = CORNER_MATS_THRESHOLD || 3;
                            const verified = Boolean(selectedRink.heated_viewing_verified) || count >= threshold;
                            return verified
                              ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                              : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                          })()}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Corner Standing Mats:</span>
                        <span className={`${valClass} inline-flex items-center justify-end`}>
                          <span>{selectedRink.corner_padded_mats ? 'Padded corner mats' : 'Mat coverage'}</span>
                          {(() => {
                            const count = Number(selectedRink.corner_mats_confirmations) || 0;
                            const threshold = CORNER_MATS_THRESHOLD || 3;
                            const verified = Boolean(selectedRink.corner_padded_mats) || count >= threshold;
                            return verified
                              ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                              : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                          })()}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Glass:</span>
                        <span className={`${valClass} inline-flex items-center justify-end`}>
                          <span>{selectedRink.glass_clarity || 'Glass condition'}</span>
                          {(() => {
                            const count = Number(selectedRink.glass_confirmations) || 0;
                            const threshold = CORNER_MATS_THRESHOLD || 3;
                            const verified = Boolean(selectedRink.glass_verified) || count >= threshold;
                            return verified
                              ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                              : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                          })()}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Sightlines:</span>
                        <span className={valClass}>
                          {selectedRink.sightlines_notes || 'Netting / sightlines vary'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Scoreboard:</span>
                        <span className={valClass}>
                          {selectedRink.corner_scoreboard || 'Working / status varies'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Live Stream:</span>
                        <span className={valClass}>
                          {selectedRink.streaming_provider
                            ? `${selectedRink.streaming_provider}${
                                selectedRink.streaming_status ? ` (${selectedRink.streaming_status})` : ''
                              }`
                            : 'None reported'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* BOX 1: FACILITY */}
                  <div className={cardClass}>
                    <div className={headerClass}>
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 shrink-0" /> Facility
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                        Operations
                      </span>
                    </div>
                    <div>
                      <div className={rowClass}>
                        <span className={labelClass}>Parking:</span>
                        <span className={valClass}>{formattedParking}</span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Rubber Flooring:</span>
                        <span className={valClass}>
                          {selectedRink.skate_friendly_floors || 'Baseline pending'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Gym:</span>
                        <span className={`${valClass} inline-flex items-center justify-end`}>
                          <span>
                            {selectedRink.has_gym || selectedRink.weight_room
                              ? 'Weights & conditioning'
                              : selectedRink.gym_status || 'Baseline pending'}
                          </span>
                          {(() => {
                            const count = Number(selectedRink.gym_confirmations) || 0;
                            const threshold = CORNER_MATS_THRESHOLD || 3;
                            const verified = Boolean(selectedRink.has_gym || selectedRink.weight_room || selectedRink.gym_verified) || count >= threshold;
                            return verified
                              ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                              : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                          })()}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Training:</span>
                        <span className={`${valClass} inline-flex items-center justify-end`}>
                          <span>
                            {selectedRink.has_synthetic_ice || selectedRink.shooting_room
                              ? 'Synthetic ice / shooting'
                              : selectedRink.training_status || selectedRink.off_ice_training || 'Baseline pending'}
                          </span>
                          {(() => {
                            const count = Number(selectedRink.training_confirmations) || 0;
                            const threshold = CORNER_MATS_THRESHOLD || 3;
                            const verified = Boolean(selectedRink.has_synthetic_ice || selectedRink.shooting_room || selectedRink.training_verified) || count >= threshold;
                            return verified
                              ? <span className="ml-1.5 font-bold text-emerald-400" title="Verified">✓</span>
                              : <span className="ml-1.5 text-[11px] font-semibold opacity-75" title="Confirmations">{count}/{threshold}</span>;
                          })()}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Wi-Fi &amp; Outlets:</span>
                        <span className={valClass}>
                          {selectedRink.wifi_outlets_status || 'Available — outlets vary'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Water Bottle Filler:</span>
                        <span className={valClass}>
                          {selectedRink.water_bottle_fillers ? 'Bottle fillers available' : 'Check lobby'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Lobby Monitors:</span>
                        <span className={valClass}>
                          {typeof formattedMonitors === 'string'
                            ? formattedMonitors
                                .replace(/^Yess*((.*))$/i, '$1')
                                .replace(/Locker(s)?/gi, 'LR')
                            : 'Live rink & LR assignments'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Cleanliness &amp; Air:</span>
                        <span className={valClass}>
                          {selectedRink.cleanliness_smell || 'Baseline pending'}
                        </span>
                      </div>
                      <div className={rowClass}>
                        <span className={labelClass}>Wheelchair Accessible:</span>
                        <span className={valClass}>
                          {(() => {
                            const status = selectedRink.wheelchair_accessible_status || 'unverified';
                            const labelMap = {
                              yes: 'Accessible entry & routes',
                              partial: 'Partial access',
                              no: 'Limited access',
                              unverified: 'Baseline pending',
                            };
                            const base = labelMap[status] || 'Baseline pending';
                            return selectedRink.wheelchair_access_notes
                              ? `${base} — ${selectedRink.wheelchair_access_notes}`
                              : base;
                          })()}
                        </span>
                      </div>
                    </div>
                  </div>


                </div>
                </div>
              );
            })()}

            {/* Smart Contextual Gear Recommendations */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  <Sparkles className="w-4 h-4" /> Smart Prep For This Rink
                </h3>
                <span className={`text-[10px] font-medium ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                  Reader-supported links
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {getContextualGear(selectedRink).map((gear, i) => (
                  <a
                    key={i}
                    href={gear.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block rounded-[22px] p-4 transition-all border ${
                      isLight
                        ? 'bg-gradient-to-r from-emerald-50/90 to-white hover:from-emerald-100/70 border-emerald-200 shadow-sm'
                        : 'bg-gradient-to-r from-[#18221F] to-[#16191F] hover:from-[#1E2B27] hover:to-[#1C2028] border-emerald-400/25 shadow-[inset_0_1px_0_0_rgba(52,211,153,0.18)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          isLight
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-emerald-400/15 text-emerald-300'
                        }`}
                      >
                        {gear.badge}
                      </span>
                      <span
                        className={`text-xs font-extrabold inline-flex items-center gap-1 ${
                          isLight ? 'text-sky-700' : 'text-cyan-300'
                        }`}
                      >
                        {gear.cta} <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <p
                      className={`font-extrabold text-sm mt-2 ${
                        isLight ? 'text-slate-950' : 'text-white'
                      }`}
                    >
                      {gear.title}
                    </p>
                    <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                      {gear.reason}
                    </p>
                  </a>
                ))}
              </div>
            </div>

            {/* Bottom Actions */}
            <div
              className={`pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
                isLight ? 'border-slate-200' : 'border-white/[0.08]'
              }`}
            >
              <button
                onClick={() => handleVerifyRink(selectedRink)}
                className={`px-4 py-2.5 rounded-full active:scale-95 font-bold inline-flex items-center gap-1.5 border transition ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-900 border-slate-200 shadow-sm'
                    : 'bg-[#242830] hover:bg-[#2E333D] text-zinc-100 border-white/[0.08]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Confirm Info Accurate Today
              </button>

              <a
                href={`mailto:myrinkrankings@gmail.com?subject=Update%20or%20Claim%20Rink:%20${encodeURIComponent(
                  selectedRink.name
                )}`}
                className={`underline font-medium ${
                  isLight
                    ? 'text-slate-500 hover:text-sky-700'
                    : 'text-zinc-400 hover:text-cyan-300'
                }`}
              >
                Rink Manager? Claim or Request Staff PIN
              </a>
            </div>
          </div>
        </div>
        </DetailSheetErrorBoundary>
      )}

      {/* ===================================================================== */}
      {/* FACILITY & AMENITY HOURS POPUP MODAL                                  */}
      {/* ===================================================================== */}
      {selectedRink && showHoursModal && (
        <div
          onClick={closeHoursPopup}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-[30px] p-6 space-y-4 border ${
              isLight
                ? 'bg-white border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.14] shadow-2xl text-zinc-100'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${
                    isLight ? 'text-sky-700' : 'text-cyan-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />{' '}
                  {hoursFocus === 'pro_shop'
                    ? 'Pro Shop & Sharpening Hours'
                    : hoursFocus === 'food'
                    ? `${normalizeFoodTierLabel(selectedRink)} Hours`
                    : hoursFocus === 'bar'
                    ? 'Bar / Lounge Hours'
                    : 'Facility & Amenity Hours'}
                </div>
                <h3
                  className={`font-extrabold text-lg mt-0.5 ${
                    isLight ? 'text-slate-950' : 'text-white'
                  }`}
                >
                  {selectedRink.name}
                </h3>
              </div>
              <button
                onClick={closeHoursPopup}
                className={`p-2 rounded-full ${
                  isLight
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                    : 'bg-[#272B33] text-zinc-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const foodLabel = normalizeFoodTierLabel(selectedRink);
              const restaurantHoursVal = selectedRink.amenity_hours?.restaurant;
              const foodHoursVal =
                selectedRink.amenity_hours?.food || selectedRink.amenity_hours?.snack_bar;
              const barHoursVal =
                selectedRink.amenity_hours?.bar || selectedRink.amenity_hours?.bar_restaurant;
              const hasRestaurantRow =
                Boolean(restaurantHoursVal && restaurantHoursVal.trim()) ||
                foodLabel === 'Full Sit-Down Restaurant';

              const foodCounterTitle =
                foodLabel !== 'Not Verified' && foodLabel !== 'Full Sit-Down Restaurant'
                  ? `Snack Bar / Food Counter · ${foodLabel}`
                  : 'Snack Bar / Food Counter';

              const allHourRows = [
                {
                  key: 'building',
                  label: 'Building / Rink Doors',
                  value: selectedRink.amenity_hours?.building,
                  fallback: 'Typically opens 30–45 min before first ice slot',
                },
                {
                  key: 'pro_shop',
                  label: 'Pro Shop & Sharpening',
                  value: selectedRink.amenity_hours?.pro_shop,
                  fallback: selectedRink.pro_shop_status || 'Hours not listed yet',
                },
                ...(hasRestaurantRow
                  ? [
                      {
                        key: 'restaurant',
                        label: 'Restaurant (Sit-Down)',
                        value: restaurantHoursVal,
                        fallback: 'Hours not listed yet',
                      },
                    ]
                  : []),
                ...(!hasRestaurantRow || Boolean(foodHoursVal && foodHoursVal.trim())
                  ? [
                      {
                        key: 'food',
                        label: foodCounterTitle,
                        value: foodHoursVal,
                        fallback: hasStaffedFood(selectedRink)
                          ? 'Varies by game/tournament schedule'
                          : foodLabel,
                      },
                    ]
                  : []),
                {
                  key: 'bar',
                  label: 'Bar / Lounge',
                  value: barHoursVal,
                  fallback: hasOnSiteBar(selectedRink) ? 'Hours not listed yet' : 'None on-site',
                },
              ];

              const visibleRows =
                hoursFocus === 'pro_shop'
                  ? allHourRows.filter((r) => r.key === 'pro_shop')
                  : hoursFocus === 'food'
                  ? allHourRows.filter((r) => r.key === 'restaurant' || r.key === 'food')
                  : hoursFocus === 'bar'
                  ? allHourRows.filter((r) => r.key === 'bar')
                  : allHourRows;

              const hasFocusedContent =
                hoursFocus === 'all'
                  ? hasAnyHours(selectedRink)
                  : visibleRows.some((r) => Boolean(r.value));

              return hasFocusedContent ? (
              <div className="space-y-2.5 text-xs">
                {visibleRows.map((row, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl p-3.5 border ${
                      isLight
                        ? 'bg-slate-50 border-slate-200/80'
                        : 'bg-[#0F1114] border-white/[0.07]'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        isLight ? 'text-slate-500' : 'text-zinc-400'
                      }`}
                    >
                      {row.label}
                    </p>
                    <p
                      className={`font-bold text-sm mt-0.5 ${
                        row.value
                          ? isLight
                            ? 'text-slate-950'
                            : 'text-white'
                          : isLight
                          ? 'text-slate-400 font-medium text-xs'
                          : 'text-zinc-500 font-medium text-xs'
                      }`}
                    >
                      {row.value || row.fallback}
                    </p>
                  </div>
                ))}

                {selectedRink.amenity_hours?.updated_at && (
                  <p
                    className={`text-[11px] text-right ${
                      isLight ? 'text-slate-400' : 'text-zinc-500'
                    }`}
                  >
                    Hours verified: {selectedRink.amenity_hours.updated_at}
                  </p>
                )}
              </div>
              ) : (
              <div
                className={`rounded-2xl p-4 text-xs space-y-2 border ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-[#0F1114] border-white/[0.07] text-zinc-400'
                }`}
              >
                <p
                  className={`font-extrabold text-sm ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {hoursFocus === 'pro_shop'
                    ? 'Pro shop hours not posted yet'
                    : hoursFocus === 'food'
                    ? 'Food & dining hours not posted yet'
                    : hoursFocus === 'bar'
                    ? 'Bar / lounge hours not posted yet'
                    : 'Facility hours not posted yet'}
                </p>
                <p>
                  {hoursFocus === 'pro_shop'
                    ? 'Skate sharpening & pro shop hours often follow league/tournament schedules.'
                    : hoursFocus === 'food'
                    ? 'Concession and dining hours typically track weekend games and tournaments.'
                    : hoursFocus === 'bar'
                    ? 'Lounge & bar hours are often seasonal or game-night driven.'
                    : 'Rink doors typically open 30–45 minutes before the first ice slot. Pro shop & snack bar hours often follow game/tournament schedules.'}
                </p>
              </div>
              );
            })()}

            <div className="flex items-center justify-between pt-1">
              <a
                href={`mailto:myrinkrankings@gmail.com?subject=Hours%20Update:%20${encodeURIComponent(
                  selectedRink.name
                )}`}
                className={`text-xs font-bold underline ${
                  isLight ? 'text-sky-700 hover:text-sky-600' : 'text-cyan-400 hover:text-cyan-300'
                }`}
              >
                Know updated hours? Send them in
              </a>
              <button
                onClick={closeHoursPopup}
                className={`px-4 py-2 rounded-full text-xs font-extrabold border ${
                  isLight
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-[#262A33] text-white border-white/[0.1]'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* NAVIGATION APP PICKER MODAL                                           */}
      {/* ===================================================================== */}
      {navTarget && (
        <div
          onClick={() => {
            setNavTarget(null);
            popModalHistory();
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[30px] p-6 space-y-4 border ${
              isLight
                ? 'bg-white border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.14] shadow-2xl text-zinc-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                    isLight ? 'text-sky-700' : 'text-cyan-300'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" /> Open in Navigation
                </p>
                <h3
                  className={`font-extrabold text-lg mt-0.5 ${
                    isLight ? 'text-slate-950' : 'text-white'
                  }`}
                >
                  {navTarget.name}
                </h3>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                  {formatRinkDisplayAddress(navTarget)}
                </p>
              </div>
              <button
                onClick={() => {
                  setNavTarget(null);
                  popModalHistory();
                }}
                className={`p-2 rounded-full ${
                  isLight
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                    : 'bg-[#272B33] text-zinc-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-extrabold">
              {[
                { id: 'google', label: 'Google Maps' },
                { id: 'apple', label: 'Apple Maps' },
                { id: 'waze', label: 'Waze' },
              ].map((app) => (
                <a
                  key={app.id}
                  href={getNavAppUrl(app.id, navTarget)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (rememberNavChoice) {
                      setPreferredNavApp(app.id);
                      try {
                        localStorage.setItem('mrr_preferred_nav', app.id);
                      } catch {}
                    } else if (preferredNavApp) {
                      setPreferredNavApp('');
                      try {
                        localStorage.removeItem('mrr_preferred_nav');
                      } catch {}
                    }
                    setNavTarget(null);
                    popModalHistory();
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border transition active:scale-[0.99] ${
                    isLight
                      ? 'bg-slate-50 hover:bg-sky-50 text-slate-900 border-slate-200 hover:border-sky-300'
                      : 'bg-[#181B20] hover:bg-[#22262E] text-white border-white/[0.09] hover:border-cyan-400/40'
                  }`}
                >
                  <span>{app.label}</span>
                  <ExternalLink
                    className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`}
                  />
                </a>
              ))}
            </div>

            <label
              className={`flex items-center gap-2 text-xs font-semibold pt-1 cursor-pointer select-none ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <input
                type="checkbox"
                checked={rememberNavChoice}
                onChange={(e) => setRememberNavChoice(e.target.checked)}
                className="rounded accent-cyan-500 w-3.5 h-3.5"
              />
              <span>Remember my choice on this device</span>
            </label>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ADD RINK MODAL (US + CANADA)                                          */}
      {/* ===================================================================== */}
      {showAddRink && (
        <div
          onClick={() => {
            setShowAddRink(false);
            popModalHistory();
          }}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-[32px] p-6 space-y-4 border ${
              isLight
                ? 'bg-white border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.12] shadow-2xl text-zinc-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3
                className={`font-extrabold text-lg ${
                  isLight ? 'text-slate-950' : 'text-white'
                }`}
              >
                Add a Hockey Rink
              </h3>
              <button
                onClick={() => {
                  setShowAddRink(false);
                  popModalHistory();
                }}
                className={`p-2 rounded-full ${
                  isLight
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                    : 'bg-[#272B33] text-zinc-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
              Heading to a tournament or home rink across the US or Canada that isn’t listed yet?
              Submit it below.
            </p>
            <form onSubmit={handleAddRinkSubmit} className="space-y-3 text-sm">
              <div>
                <label
                  className={`block text-xs font-bold mb-1 ${
                    isLight ? 'text-slate-700' : 'text-zinc-300'
                  }`}
                >
                  Rink Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aspen Ice Gardens or Sixteen Mile Sports Complex"
                  value={newRink.name}
                  onChange={(e) => setNewRink({ ...newRink, name: e.target.value })}
                  className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900'
                      : 'bg-[#0F1114] border-white/[0.09] text-white'
                  }`}
                />
              </div>
              <div>
                <label
                  className={`block text-xs font-bold mb-1 ${
                    isLight ? 'text-slate-700' : 'text-zinc-300'
                  }`}
                >
                  Street Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 123 Arena Way"
                  value={newRink.address}
                  onChange={(e) => setNewRink({ ...newRink, address: e.target.value })}
                  className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900'
                      : 'bg-[#0F1114] border-white/[0.09] text-white'
                  }`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isLight ? 'text-slate-700' : 'text-zinc-300'
                    }`}
                  >
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={newRink.city}
                    onChange={(e) => setNewRink({ ...newRink, city: e.target.value })}
                    className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#0F1114] border-white/[0.09] text-white'
                    }`}
                  />
                </div>
                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isLight ? 'text-slate-700' : 'text-zinc-300'
                    }`}
                  >
                    State / Province *
                  </label>
                  <select
                    required
                    value={newRink.state}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewRink({
                        ...newRink,
                        state: val,
                        country: CA_PROVINCES.includes(val) ? 'CA' : 'US',
                      });
                    }}
                    className={`w-full rounded-2xl px-3 py-2.5 focus:outline-none border ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#0F1114] border-white/[0.09] text-white'
                    }`}
                  >
                    <option value="" disabled>
                      State / Prov
                    </option>
                    <optgroup label="United States">
                      {US_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st} (US)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Canada">
                      {CA_PROVINCES.map((pr) => (
                        <option key={pr} value={pr}>
                          {pr} (CA)
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isLight ? 'text-slate-700' : 'text-zinc-300'
                    }`}
                  >
                    Ice Sheets
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={newRink.sheets}
                    onChange={(e) => setNewRink({ ...newRink, sheets: e.target.value })}
                    className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#0F1114] border-white/[0.09] text-white'
                    }`}
                  />
                </div>
                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isLight ? 'text-slate-700' : 'text-zinc-300'
                    }`}
                  >
                    Parking Lot Size
                  </label>
                  <select
                    value={newRink.parkingSize}
                    onChange={(e) => setNewRink({ ...newRink, parkingSize: e.target.value })}
                    className={`w-full rounded-2xl px-3 py-2.5 focus:outline-none border ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#0F1114] border-white/[0.09] text-white'
                    }`}
                  >
                    {PARKING_SIZE_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label
                  className={`block text-xs font-bold mb-1 ${
                    isLight ? 'text-slate-700' : 'text-zinc-300'
                  }`}
                >
                  Quick Notes (Temp, Pro Shop, Parking)
                </label>
                <textarea
                  rows="2"
                  placeholder="Freezing stands, no sharpening on-site, great snack bar..."
                  value={newRink.notes}
                  onChange={(e) => setNewRink({ ...newRink, notes: e.target.value })}
                  className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900'
                      : 'bg-[#0F1114] border-white/[0.09] text-white'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={submittingRink}
                className={`w-full font-extrabold py-3 rounded-2xl transition active:scale-[0.99] ${
                  isLight
                    ? 'bg-slate-950 hover:bg-slate-800 text-white'
                    : 'bg-gradient-to-b from-cyan-300 to-cyan-400 hover:from-cyan-200 hover:to-cyan-300 text-zinc-950 shadow-[0_8px_24px_rgba(34,211,238,0.3)]'
                }`}
              >
                {submittingRink ? 'Submitting...' : 'Submit Rink'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* FOUNDER ADMIN CONSOLE (PIN PROTECTED)                                 */}
      {/* ===================================================================== */}
      {showAdminPinModal && (
        <div
          onClick={() => {
            setShowAdminPinModal(false);
            popModalHistory();
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[32px] p-6 space-y-5 border ${
              isLight
                ? 'bg-white border-slate-200 shadow-2xl text-slate-900'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.12] shadow-2xl text-zinc-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3
                className={`font-extrabold text-lg flex items-center gap-2 ${
                  isLight ? 'text-slate-950' : 'text-white'
                }`}
              >
                <Lock className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-cyan-400'}`} />{' '}
                Founder Admin Console
              </h3>
              <button
                onClick={() => {
                  setShowAdminPinModal(false);
                  popModalHistory();
                }}
                className={`p-2 rounded-full ${
                  isLight
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                    : 'bg-[#272B33] text-zinc-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isAdminUnlocked ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adminPinInput === FOUNDER_ADMIN_PIN) {
                    setIsAdminUnlocked(true);
                    setAdminPinInput('');
                    fetchPendingRinks();
                  } else {
                    showToast('Incorrect Admin PIN');
                  }
                }}
                className="space-y-3"
              >
                <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                  Enter your 4-digit Founder PIN to review permanent closure flags, publish
                  submitted rinks, upload rink exterior photos, edit rink notes/hours, or add hockey
                  shops.
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="Enter Admin PIN"
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  className={`w-full rounded-2xl px-3.5 py-2.5 text-sm focus:outline-none border ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900'
                      : 'bg-[#0F1114] border-white/[0.09] text-white'
                  }`}
                />
                <button
                  type="submit"
                  className={`w-full font-extrabold py-2.5 rounded-2xl text-sm ${
                    isLight
                      ? 'bg-slate-950 text-white'
                      : 'bg-gradient-to-b from-cyan-300 to-cyan-400 text-zinc-950'
                  }`}
                >
                  Unlock Admin
                </button>
              </form>
            ) : (
              <div className="space-y-5 text-xs">
                {/* 1. Permanent Closure Approvals */}
                <div className="space-y-2">
                  <h4
                    className={`font-extrabold uppercase tracking-wider ${
                      isLight ? 'text-rose-600' : 'text-rose-400'
                    }`}
                  >
                    Permanent Closure Flags ({permanentClosureFlags.length})
                  </h4>
                  {permanentClosureFlags.length === 0 ? (
                    <p className={isLight ? 'text-slate-500' : 'text-zinc-500'}>
                      No permanent closure flags pending review.
                    </p>
                  ) : (
                    permanentClosureFlags.map((flag) => {
                      const r = rinks.find((rk) => rk.id === flag.rink_id);
                      const meta = parseAlertMeta(flag);
                      return (
                        <div
                          key={flag.id}
                          className={`rounded-2xl p-3 flex items-center justify-between gap-2 border ${
                            isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-[#0F1114] border-white/[0.08]'
                          }`}
                        >
                          <div>
                            <p
                              className={`font-extrabold ${
                                isLight ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {r?.name || 'Rink'}
                            </p>
                            <p className={isLight ? 'text-rose-600' : 'text-rose-300'}>
                              {meta.cleanLabel}
                            </p>
                          </div>
                          <button
                            disabled={busyAction}
                            onClick={() => handleAdminApproveClosure(flag)}
                            className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-3 py-1.5 rounded-xl shrink-0"
                          >
                            Approve &amp; Recalc
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* 2. User-Submitted Pending Rinks */}
                <div className="space-y-2">
                  <h4
                    className={`font-extrabold uppercase tracking-wider ${
                      isLight ? 'text-sky-700' : 'text-cyan-300'
                    }`}
                  >
                    Submitted Rinks Queue ({pendingRinks.length})
                  </h4>
                  {pendingRinks.length === 0 ? (
                    <p className={isLight ? 'text-slate-500' : 'text-zinc-500'}>
                      No pending rink submissions.
                    </p>
                  ) : (
                    pendingRinks.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-2xl p-3 flex items-center justify-between gap-2 border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-[#0F1114] border-white/[0.08]'
                        }`}
                      >
                        <div>
                          <p
                            className={`font-extrabold ${
                              isLight ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            {p.name} ({p.city}, {p.state})
                          </p>
                          <p className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                            {p.sheets || 1} sheet(s) · {p.parking_lot_size || 'Standard Lot'}
                            {p.submitted_notes ? ` · ${p.submitted_notes}` : ''}
                          </p>
                        </div>
                        <button
                          disabled={busyAction}
                          onClick={() => handleAdminPublishPendingRink(p)}
                          className="bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-extrabold px-3 py-1.5 rounded-xl shrink-0"
                        >
                          Publish Live
                        </button>
                      </div>
                    ))
                  )}
                </div>


                {/* 3. Edit Rink Info (Unified Sheets, Parking, Pro Shop Tier, Notes & Hours) */}
                <div
                  className={`space-y-3 border-t pt-4 ${
                    isLight ? 'border-slate-200' : 'border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAdminSection('editRinkInfo')}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <span
                      className={`font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                        isLight ? 'text-sky-700' : 'text-cyan-300'
                      }`}
                    >
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      Edit Rink Info
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${
                        adminOpenSections.editRinkInfo ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {adminOpenSections.editRinkInfo && (
                    <form onSubmit={handleAdminSaveRinkInfo} className="space-y-2.5 pt-1">
                      <select
                        value={adminNotesRinkId || adminHoursRinkId}
                        onChange={(e) => handleSelectAdminRinkInfo(e.target.value)}
                        className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-900'
                            : 'bg-[#0F1114] border-white/[0.09] text-white'
                        }`}
                      >
                        <option value="">Select a rink to edit info...</option>
                        {[...rinks]
                          .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                          .map((rk) => (
                            <option key={rk.id} value={rk.id}>
                              {rk.name} ({rk.city}, {rk.state})
                            </option>
                          ))}
                      </select>

                      {(adminNotesRinkId || adminHoursRinkId) && (
                        <>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label
                                className={`block text-[11px] font-bold mb-1 ${
                                  isLight ? 'text-slate-600' : 'text-zinc-400'
                                }`}
                              >
                                Ice Sheets
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="12"
                                value={adminSheetsCount}
                                onChange={(e) => setAdminSheetsCount(e.target.value)}
                                className={`w-full rounded-2xl px-3 py-2 focus:outline-none border ${
                                  isLight
                                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                                    : 'bg-[#0F1114] border-white/[0.09] text-white'
                                }`}
                              />
                            </div>
                            <div>
                              <label
                                className={`block text-[11px] font-bold mb-1 ${
                                  isLight ? 'text-slate-600' : 'text-zinc-400'
                                }`}
                              >
                                Parking Lot
                              </label>
                              <select
                                value={adminParkingSize}
                                onChange={(e) => setAdminParkingSize(e.target.value)}
                                className={`w-full rounded-2xl px-2.5 py-2 focus:outline-none border ${
                                  isLight
                                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                                    : 'bg-[#0F1114] border-white/[0.09] text-white'
                                }`}
                              >
                                {PARKING_SIZE_OPTIONS.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                className={`block text-[11px] font-bold mb-1 ${
                                  isLight ? 'text-slate-600' : 'text-zinc-400'
                                }`}
                              >
                                Pro Shop Tier
                              </label>
                              <select
                                value={adminProShopTier}
                                onChange={(e) => setAdminProShopTier(Number(e.target.value))}
                                className={`w-full rounded-2xl px-2.5 py-2 focus:outline-none border ${
                                  isLight
                                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                                    : 'bg-[#0F1114] border-white/[0.09] text-white'
                                }`}
                              >
                                <option value={3}>Tier 3: Full Pro Shop</option>
                                <option value={2}>Tier 2: Sharp &amp; Ess.</option>
                                <option value={1}>Tier 1: Vending Only</option>
                                <option value={0}>Tier 0: None</option>
                              </select>
                            </div>
                          </div>

                          <textarea
                            rows="2"
                            placeholder="Sheet & ice notes (e.g., 2 NHL + 1 Studio Sheet, crisp ice)..."
                            value={adminSheetNotesText}
                            onChange={(e) => setAdminSheetNotesText(e.target.value)}
                            className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                              isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-900'
                                : 'bg-[#0F1114] border-white/[0.09] text-white'
                            }`}
                          />

                          <div className="space-y-2 pt-1">
                            <p
                              className={`text-[11px] font-extrabold uppercase tracking-wider ${
                                isLight ? 'text-amber-700' : 'text-amber-300'
                              }`}
                            >
                              Facility &amp; Amenity Hours
                            </p>
                            <input
                              type="text"
                              placeholder="Building hours (e.g. Daily 6:00 AM – 11:00 PM)"
                              value={adminHoursForm.building}
                              onChange={(e) =>
                                setAdminHoursForm({ ...adminHoursForm, building: e.target.value })
                              }
                              className={`w-full rounded-2xl px-3.5 py-2 focus:outline-none border ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                                  : 'bg-[#0F1114] border-white/[0.09] text-white'
                              }`}
                            />
                            <input
                              type="text"
                              placeholder="Pro shop & sharpening hours"
                              value={adminHoursForm.pro_shop}
                              onChange={(e) =>
                                setAdminHoursForm({ ...adminHoursForm, pro_shop: e.target.value })
                              }
                              className={`w-full rounded-2xl px-3.5 py-2 focus:outline-none border ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                                  : 'bg-[#0F1114] border-white/[0.09] text-white'
                              }`}
                            />
                            <input
                              type="text"
                              placeholder="Restaurant / dining hours"
                              value={adminHoursForm.restaurant}
                              onChange={(e) =>
                                setAdminHoursForm({ ...adminHoursForm, restaurant: e.target.value })
                              }
                              className={`w-full rounded-2xl px-3.5 py-2 focus:outline-none border ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                                  : 'bg-[#0F1114] border-white/[0.09] text-white'
                              }`}
                            />
                            <input
                              type="text"
                              placeholder="Snack bar / food counter hours"
                              value={adminHoursForm.food}
                              onChange={(e) =>
                                setAdminHoursForm({ ...adminHoursForm, food: e.target.value })
                              }
                              className={`w-full rounded-2xl px-3.5 py-2 focus:outline-none border ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                                  : 'bg-[#0F1114] border-white/[0.09] text-white'
                              }`}
                            />
                            <input
                              type="text"
                              placeholder="Bar / lounge hours"
                              value={adminHoursForm.bar}
                              onChange={(e) =>
                                setAdminHoursForm({ ...adminHoursForm, bar: e.target.value })
                              }
                              className={`w-full rounded-2xl px-3.5 py-2 focus:outline-none border ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                                  : 'bg-[#0F1114] border-white/[0.09] text-white'
                              }`}
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={savingRinkInfo}
                            className="w-full bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-extrabold py-2.5 rounded-2xl transition"
                          >
                            {savingRinkInfo ? 'Saving Rink Info...' : 'Save Rink Info'}
                          </button>
                        </>
                      )}
                    </form>
                  )}
                </div>

                {/* 4. Upload Rink Exterior Photo */}
                <div
                  className={`space-y-2.5 border-t pt-4 ${
                    isLight ? 'border-slate-200' : 'border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAdminSection('uploadPhoto')}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <span
                      className={`font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                        isLight ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      Upload Rink Exterior Photo
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${
                        adminOpenSections.uploadPhoto ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {adminOpenSections.uploadPhoto && (
                    <div className="space-y-2.5 pt-1">
                      <select
                        value={adminPhotoRinkId}
                        onChange={(e) => setAdminPhotoRinkId(e.target.value)}
                        className={`w-full rounded-2xl px-3.5 py-2.5 focus:outline-none border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-900'
                            : 'bg-[#0F1114] border-white/[0.09] text-white'
                        }`}
                      >
                        <option value="">Select a rink to attach photo...</option>
                        {[...rinks]
                          .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                          .map((rk) => {
                            const hasPhoto = Boolean(
                              rk.exterior_image_url || rk.photo_url || rk.image_url
                            );
                            return (
                              <option key={rk.id} value={rk.id}>
                                {hasPhoto ? '✓' : '○'} {rk.name} ({rk.city}, {rk.state})
                              </option>
                            );
                          })}
                      </select>
                      <label
                        className={`block w-full text-center cursor-pointer font-extrabold py-2.5 px-4 rounded-2xl border transition ${
                          !adminPhotoRinkId || uploadingExterior
                            ? 'bg-zinc-800 text-zinc-500 border-white/[0.05] cursor-not-allowed'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-400/35'
                        }`}
                      >
                        {uploadingExterior
                          ? 'Compressing & Uploading...'
                          : 'Choose Exterior Photo (JPG / PNG / WebP)'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={!adminPhotoRinkId || uploadingExterior}
                          onChange={handleAdminUploadExterior}
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* 5. Add Nearby Retail Hockey Shop (US + Canada) */}
                <form
                  onSubmit={handleAdminAddHockeyShop}
                  className={`space-y-2.5 border-t pt-4 ${
                    isLight ? 'border-slate-200' : 'border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAdminSection('addShop')}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <span
                      className={`font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                        isLight ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      Add Nearby Hockey Shop
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${
                        adminOpenSections.addShop ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {adminOpenSections.addShop && (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Name (e.g. XHockeyProducts)"
                          value={newShop.name}
                          onChange={(e) => setNewShop({ ...newShop, name: e.target.value })}
                          className={`rounded-2xl px-3 py-2 focus:outline-none border ${
                            isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-900'
                              : 'bg-[#0F1114] border-white/[0.09] text-white'
                          }`}
                        />
                        <select
                          value={newShop.chain}
                          onChange={(e) => setNewShop({ ...newShop, chain: e.target.value })}
                          className={`rounded-2xl px-3 py-2 focus:outline-none border ${
                            !newShop.chain
                              ? isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-400'
                                : 'bg-[#0F1114] border-white/[0.09] text-zinc-400'
                              : isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-900'
                              : 'bg-[#0F1114] border-white/[0.09] text-white'
                          }`}
                        >
                          <option value="">Store type</option>
                          <option value="Franchise">Franchise</option>
                          <option value="Independent">Independent</option>
                        </select>
                      </div>

                      <input
                        type="text"
                        placeholder="Street Address (optional for auto-pin)"
                        value={newShop.address}
                        onChange={(e) => setNewShop({ ...newShop, address: e.target.value })}
                        className={`w-full rounded-2xl px-3 py-2 focus:outline-none border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-900'
                            : 'bg-[#0F1114] border-white/[0.09] text-white'
                        }`}
                      />

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="City *"
                          value={newShop.city}
                          onChange={(e) => setNewShop({ ...newShop, city: e.target.value })}
                          className={`rounded-2xl px-3 py-2 focus:outline-none border ${
                            isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-900'
                              : 'bg-[#0F1114] border-white/[0.09] text-white'
                          }`}
                        />
                        <select
                          value={newShop.state}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewShop({
                              ...newShop,
                              state: val,
                              country: CA_PROVINCES.includes(val) ? 'CA' : 'US',
                            });
                          }}
                          className={`rounded-2xl px-2.5 py-2 focus:outline-none border ${
                            !newShop.state
                              ? isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-400'
                                : 'bg-[#0F1114] border-white/[0.09] text-zinc-400'
                              : isLight
                              ? 'bg-slate-50 border-slate-200 text-slate-900'
                              : 'bg-[#0F1114] border-white/[0.09] text-white'
                          }`}
                        >
                          <option value="">State / Prov *</option>
                          <optgroup label="US States">
                            {US_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st} (US)
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Canada Provinces">
                            {CA_PROVINCES.map((pr) => (
                              <option key={pr} value={pr}>
                                {pr} (CA)
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        <button
                          type="button"
                          onClick={handleAutoGeocodeShop}
                          disabled={geocodingShop}
                          className={`rounded-2xl px-2.5 py-2 font-extrabold border transition ${
                            isLight
                              ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                              : 'bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 border-cyan-400/30'
                          }`}
                        >
                          {geocodingShop ? 'Finding...' : '📍 Auto-Pin'}
                        </button>
                      </div>

                      <input
                        type="text"
                        placeholder="Short description"
                        value={newShop.notes}
                        onChange={(e) => setNewShop({ ...newShop, notes: e.target.value })}
                        className={`w-full rounded-2xl px-3 py-2 focus:outline-none border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-900'
                            : 'bg-[#0F1114] border-white/[0.09] text-white'
                        }`}
                      />

                      <p
                        className={`text-[11px] ${
                          isLight ? 'text-slate-500' : 'text-zinc-400'
                        }`}
                      >
                        {hockeyShops.length} shop{hockeyShops.length === 1 ? '' : 's'} currently in directory
                      </p>

                      <button
                        type="submit"
                        disabled={savingShop}
                        className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold py-2.5 rounded-2xl transition"
                      >
                        {savingShop ? 'Adding Shop...' : 'Save Hockey Shop'}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* LEGAL, AFFILIATE DISCLOSURE & PRIVACY MODAL                           */}
      {/* ===================================================================== */}
      {showLegalModal && (
        <div
          onClick={() => {
            setShowLegalModal(false);
            popModalHistory();
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-[32px] p-6 space-y-4 text-xs leading-relaxed border ${
              isLight
                ? 'bg-white border-slate-200 shadow-2xl text-slate-600'
                : 'bg-gradient-to-b from-[#1E2127] to-[#121418] border-white/[0.12] shadow-2xl text-zinc-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3
                className={`font-extrabold text-base ${
                  isLight ? 'text-slate-950' : 'text-white'
                }`}
              >
                Affiliate Disclosure, Terms &amp; Privacy
              </h3>
              <button
                onClick={() => {
                  setShowLegalModal(false);
                  popModalHistory();
                }}
                className={`p-2 rounded-full ${
                  isLight
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-950'
                    : 'bg-[#272B33] text-zinc-300 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p>
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>
                Affiliate Disclosure:
              </strong>{' '}
              MyRinkRankings participates in affiliate programs (including Amazon Associates and
              hockey retail partners). When you click gear recommendations and make a purchase, we
              may earn a small commission at no extra cost to you.
            </p>
            <p>
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>
                Crowdsourced Rink Data &amp; Auto-Reset:
              </strong>{' '}
              Rink scores combine verified facility baselines, parent facility-condition ratings,
              and real-time parent/staff reports. Temporary pulses auto-expire after 3 to 24 hours
              so scores stay fresh. Conditions change quickly—always verify critical schedules with
              the facility.
            </p>
            <p>
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>
                Location &amp; Privacy:
              </strong>{' '}
              If you tap location distance sorting, your browser asks permission to read your GPS
              coordinates solely on your device to calculate distance to nearby rinks and detect if
              you are at a rink. Coordinates are not stored or sold.
            </p>
            <p>
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>Contact:</strong>{' '}
              myrinkrankings@gmail.com
            </p>
          </div>
        </div>
      )}
    </div>
  );
}