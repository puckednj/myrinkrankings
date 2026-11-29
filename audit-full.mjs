import fs from 'fs';

// Load .env
for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERPER_KEY = process.env.SERPER_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

const DRY_RUN = process.argv.includes('--dry-run');
const stateArg = process.argv.find((a) => a.startsWith('--state='));
const STATE_FILTER = stateArg ? stateArg.split('=')[1].toUpperCase() : null;

const CACHE_FILE = '.full-audit-cache.json';
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};
let serperCredits = 0;
let cacheHits = 0;

const BLACK_BEAR_PATTERNS = [
  'ice vault', 'twin oaks', 'aspen ice', 'sportscare arena', 'jersey shore arena',
  'howell ice world', 'revolution ice gardens', 'ice line', 'oaks center ice',
  'foundry adult', 'ice land skating', 'newbridge ice', 'palisades center ice',
  'twin ponds', 'grundy arena', 'klick lewis', 'pittsburgh ice arena',
  'printscape arena', 'york ice arena', 'northeast skate zone', 'palmer imaging',
  'bolton ice palace', 'champions skating center', 'enfield twin rinks',
  'iph arena', 'milford ice pavilion', 'newington arena', 'ice time sports'
];

function isBlackBearVenue(name) {
  const lower = name.toLowerCase();
  return BLACK_BEAR_PATTERNS.some((p) => lower.includes(p));
}

function saveCache() {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

async function fetchWithTimeout(url, options, timeoutMs = 22000, retries = 1) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

async function searchSerper(query) {
  if (cache[query]) {
    cacheHits++;
    return cache[query];
  }
  serperCredits++;
  const res = await fetchWithTimeout('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': SERPER_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, num: 6 })
  });
  const data = await res.json();
  const simplified = (data.organic || []).map((r) => ({
    title: r.title,
    link: r.link,
    date: r.date || 'UNDATED',
    snippet: r.snippet
  }));
  cache[query] = simplified;
  saveCache();
  return simplified;
}

async function analyzeRinkUnified(rink, shopStreamResults, facilityFoodResults, preTaggedBlackBear) {
  const prompt = `You are auditing a hockey rink for a parent travel directory in late 2026. Apply strict anti-false-positive rules across every field.

Rink: ${rink.name} (${rink.city}, ${rink.state})
Black Bear Sports Group Venue: ${preTaggedBlackBear ? 'YES (streams exclusively on Black Bear TV)' : 'Check evidence'}

STRICT RULES:
1. PRO SHOP & SHARPENING:
   - Tier 3: Full retail hockey pro shop + skate sharpening verified active in 2025-2026.
   - Tier 2: Skate sharpening & basic essentials (tape/laces) only, verified active in 2025-2026.
   - Tier 1: Hockey vending machine only.
   - Tier 0: No pro shop / no sharpening.
   - If evidence relies ONLY on undated rink blurbs or old directories without 2025-2026 operating proof, set shop_confidence to "LOW" (which forces pro_shop_tier: 0 and status: "Unverified — Call Ahead").

2. STREAMING:
   - Identify active platform: "LiveBarn", "Black Bear TV", "Hudl TV", "NFHS Network", "FloHockey", "YouTube", "None", or "Unverified".
   - If Black Bear Sports Group venue, provider is "Black Bear TV" (confidence "HIGH").
   - If evidence is conflicting or missing, set streaming_confidence to "LOW" and streaming_provider to "Unverified".

3. FOOD & DRINK (ON-SITE INSIDE THE BUILDING ONLY):
   - NEVER count bars/restaurants "across the street" or "nearby". Only inside the rink complex.
   - Undated generic mentions of "snack bar" without recent 2025-2026 confirmation must get food_confidence: "LOW" (hospitality_tier: 0, food_options: "Unverified — Call Ahead").
   - hospitality_tier: 3 = On-site restaurant/bar, 2 = Full hot snack bar & coffee, 1 = Lobby coffee / light snacks only, 0 = Vending only / None / Unverified.

4. FACILITY SPECS:
   - Extract integer sheet count (null if unknown), has_mini_rink (bool), has_off_ice (bool), parking_is_paid (bool), parking_lot_size ("Large", "Medium", "Tight/Paid Garage", or null), and cold_rink_warning (short note ONLY if notorious for being freezing cold, else null).

Return ONLY valid JSON matching this exact schema:
{
  "pro_shop_tier": 0,
  "pro_shop_status": "Full Pro Shop & Sharpening|Skate Sharpening & Essentials Only|Vending Essentials Only|None|Unverified — Call Ahead",
  "shop_confidence": "HIGH|LOW",
  "streaming_provider": "LiveBarn|Black Bear TV|Hudl TV|NFHS Network|FloHockey|YouTube|None|Unverified",
  "streaming_status": "Verified — Active|Verified — Exclusive (Switched from LiveBarn)|No Streaming|Unverified — Call Ahead",
  "streaming_confidence": "HIGH|LOW",
  "hospitality_tier": 0,
  "food_options": "On-Site Restaurant & Bar|Staffed Snack Bar & Coffee|Coffee & Light Concessions|Vending Machines Only|None|Unverified — Call Ahead",
  "has_coffee": false,
  "has_snack_bar": false,
  "has_restaurant": false,
  "has_bar": false,
  "food_confidence": "HIGH|LOW",
  "sheets": null,
  "has_mini_rink": false,
  "has_off_ice": false,
  "parking_is_paid": false,
  "parking_lot_size": null,
  "cold_rink_warning": null,
  "reason": "One concise sentence summarizing verified findings"
}

Pro Shop & Streaming Results:
${JSON.stringify(shopStreamResults)}

Facility & Food Results:
${JSON.stringify(facilityFoodResults)}`;

  const models = ['gemini-3.5-flash-lite', 'gemma-4-31b-it'];
  for (const model of models) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1 }
          })
        },
        25000,
        1
      );
      if (!res.ok) continue;
      const json = await res.json();
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) return JSON.parse(match[0]);
    } catch (_) {}
  }
  return null;
}

async function main() {
  let url = `${SUPABASE_URL}/rest/v1/rinks?select=*&amenities_verified_at=is.null&order=state.asc,name.asc`;
  if (STATE_FILTER) url += `&state=eq.${STATE_FILTER}`;

  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
  const rinks = await res.json();
  console.log(`Unified 1-Pass Audit: ${rinks.length} rinks${STATE_FILTER ? ` (${STATE_FILTER})` : ''} ${DRY_RUN ? '(DRY RUN)' : '(LIVE)'}...\n`);

  for (const rink of rinks) {
    const preTaggedBB = isBlackBearVenue(rink.name);
    const q1 = `"${rink.name}" "${rink.city}" ("pro shop" OR "skate sharpening" OR LiveBarn OR "Black Bear TV" OR Hudl OR NFHS OR FloHockey)`;
    const q2 = `"${rink.name}" "${rink.city}" ("snack bar" OR concessions OR coffee OR restaurant OR pub OR bar OR sheets OR parking)`;

    const shopStreamResults = await searchSerper(q1);
    const facilityFoodResults = await searchSerper(q2);

    const parsed = await analyzeRinkUnified(rink, shopStreamResults, facilityFoodResults, preTaggedBB);
    if (!parsed) {
      console.log(`- [ERR] ${rink.name} (${rink.state}): API retry needed`);
      continue;
    }

    const shopHigh = parsed.shop_confidence === 'HIGH';
    const finalShopTier = shopHigh ? (parsed.pro_shop_tier ?? 0) : 0;
    const finalShopStatus = shopHigh ? parsed.pro_shop_status : 'Unverified — Call Ahead';

    const streamHigh = preTaggedBB || parsed.streaming_confidence === 'HIGH';
    const finalStreamProvider = preTaggedBB ? 'Black Bear TV' : (streamHigh ? parsed.streaming_provider : 'Unverified');
    const finalStreamStatus = preTaggedBB
      ? 'Verified — Exclusive (Switched from LiveBarn)'
      : (streamHigh ? parsed.streaming_status : 'Unverified — Call Ahead');

    const foodHigh = parsed.food_confidence === 'HIGH';
    const finalHospTier = foodHigh ? (parsed.hospitality_tier ?? 0) : 0;
    const finalFoodOpts = foodHigh ? parsed.food_options : 'Unverified — Call Ahead';
    const finalBarRest = foodHigh ? Boolean(parsed.has_bar || parsed.has_restaurant) : false;

    console.log(
      `- ${rink.name} (${rink.city}, ${rink.state}) | Shop: T${finalShopTier} [${parsed.shop_confidence}] | Stream: ${finalStreamProvider} [${streamHigh ? 'HIGH' : 'LOW'}] | Food: T${finalHospTier} [${parsed.food_confidence}] | Sheets: ${parsed.sheets ?? '?'} | ${parsed.reason}`
    );

    if (!DRY_RUN) {
      const now = new Date().toISOString();
      const payload = {
        pro_shop_tier: finalShopTier,
        pro_shop_status: finalShopStatus,
        pro_shop_verified_at: shopHigh ? now : null,
        has_hockey_vending: finalShopTier === 1,
        streaming_provider: finalStreamProvider,
        streaming_status: finalStreamStatus,
        hospitality_tier: finalHospTier,
        food_options: finalFoodOpts,
        has_bar_restaurant: finalBarRest,
        has_mini_rink: Boolean(parsed.has_mini_rink),
        has_off_ice: Boolean(parsed.has_off_ice),
        parking_is_paid: Boolean(parsed.parking_is_paid),
        amenity_hours: {
          ...(rink.amenity_hours || {}),
          has_coffee: foodHigh ? Boolean(parsed.has_coffee) : null,
          has_snack_bar: foodHigh ? Boolean(parsed.has_snack_bar) : null,
          has_restaurant: foodHigh ? Boolean(parsed.has_restaurant) : null,
          has_bar: foodHigh ? Boolean(parsed.has_bar) : null,
          shop_confidence: parsed.shop_confidence,
          streaming_confidence: streamHigh ? 'HIGH' : 'LOW',
          food_confidence: parsed.food_confidence
        },
        amenities_verified_at: now,
        updated_at: now
      };
      if (parsed.sheets) payload.sheets = parsed.sheets;
      if (parsed.parking_lot_size) payload.parking_lot_size = parsed.parking_lot_size;
      if (parsed.cold_rink_warning) payload.sheet_temp_notes = parsed.cold_rink_warning;

      await fetch(`${SUPABASE_URL}/rest/v1/rinks?id=eq.${rink.id}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
    }
  }

  console.log(`\nDone. Serper queries used: ${serperCredits} | Cache hits: ${cacheHits}`);
}

main();
