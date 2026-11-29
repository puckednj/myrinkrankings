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

const CACHE_FILE = '.amenities-cache.json';
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};
let serperCredits = 0;
let cacheHits = 0;

function saveCache() {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

async function fetchWithTimeout(url, options, timeoutMs = 20000, retries = 1) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
      return res;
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

async function analyzeRink(rink, streamResults, amenityResults) {
  const prompt = `You are auditing hockey rink streaming and facility amenities for a parent travel directory in November 2026. Strict anti-false-positive rules apply.

Rink: ${rink.name} (${rink.city}, ${rink.state})
Pre-tagged streaming (if any): ${rink.streaming_provider || 'none'}

RULES:
1. STREAMING: Identify active video streaming platform: "LiveBarn", "Black Bear TV", "Hudl TV", "NFHS Network", "FloHockey", "YouTube", "None", or "Unverified". Note: Black Bear Sports Group rinks switched from LiveBarn to "Black Bear TV". If evidence is conflicting or missing, set streaming_confidence to "LOW" and streaming_provider to "Unverified".
2. FOOD & DRINK (STRICT ON-SITE ONLY):
   - Only mark has_bar or has_restaurant true if the bar/pub/restaurant is INSIDE the rink facility (e.g., mezzanine pub/grill). NEVER count bars/restaurants "across the street" or "nearby".
   - Undated generic website mentions of "snack bar" or "concessions" without recent 2025-2026 confirmation or specific details must get food_confidence: "LOW" (hospitality_tier: 0, food_options: "Unverified — Call Ahead").
   - hospitality_tier: 3 = On-site restaurant/bar, 2 = Full hot snack bar & coffee, 1 = Lobby coffee / light snacks only, 0 = Vending only / None / Unverified.
3. SHEETS & PARKING & TEMP: Extract number of ice sheets (integer, default null if unknown), has_mini_rink (bool), has_off_ice (bool), parking_is_paid (bool), parking_lot_size ("Large", "Medium", "Tight/Paid Garage", or null), and cold_rink_warning (short note ONLY if widely known as a freezing cold icebox, else null).

Return ONLY valid JSON matching this exact schema:
{
  "streaming_provider": "LiveBarn|Black Bear TV|Hudl TV|NFHS Network|FloHockey|YouTube|None|Unverified",
  "streaming_status": "Verified — Active|Verified — Main Rink Only|No Streaming|Unverified — Call Ahead",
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
  "reason": "One concise sentence summarizing findings"
}

Streaming Search Results:
${JSON.stringify(streamResults)}

Facility & Food Search Results:
${JSON.stringify(amenityResults)}`;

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
  console.log(`Auditing ${rinks.length} rinks${STATE_FILTER ? ` (${STATE_FILTER} only)` : ''} ${DRY_RUN ? '(DRY RUN)' : '(LIVE)'}...\n`);

  for (const rink of rinks) {
    const q1 = `"${rink.name}" "${rink.city}" (LiveBarn OR "Black Bear TV" OR Hudl OR NFHS OR FloHockey)`;
    const q2 = `"${rink.name}" "${rink.city}" ("snack bar" OR concessions OR coffee OR restaurant OR pub OR bar OR sheets OR parking)`;

    const streamResults = rink.streaming_provider === 'Black Bear TV' ? [{ note: 'Pre-verified Black Bear Sports Group venue' }] : await searchSerper(q1);
    const amenityResults = await searchSerper(q2);

    const parsed = await analyzeRink(rink, streamResults, amenityResults);
    if (!parsed) {
      console.log(`- [ERR] ${rink.name} (${rink.state}): API retry needed`);
      continue;
    }

    const finalStreamProvider = rink.streaming_provider === 'Black Bear TV'
      ? 'Black Bear TV'
      : (parsed.streaming_confidence === 'HIGH' ? parsed.streaming_provider : 'Unverified');
    const finalStreamStatus = rink.streaming_provider === 'Black Bear TV'
      ? rink.streaming_status
      : (parsed.streaming_confidence === 'HIGH' ? parsed.streaming_status : 'Unverified — Call Ahead');

    const foodHigh = parsed.food_confidence === 'HIGH';
    const finalHospTier = foodHigh ? (parsed.hospitality_tier ?? 0) : 0;
    const finalFoodOpts = foodHigh ? parsed.food_options : 'Unverified — Call Ahead';
    const finalBarRest = foodHigh ? Boolean(parsed.has_bar || parsed.has_restaurant) : false;

    console.log(
      `- ${rink.name} (${rink.city}, ${rink.state}) | Stream: ${finalStreamProvider} [${parsed.streaming_confidence}] | Food: T${finalHospTier} (${finalFoodOpts}) [${parsed.food_confidence}] | Sheets: ${parsed.sheets ?? '?'} | ${parsed.reason}`
    );

    if (!DRY_RUN) {
      const payload = {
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
          coffee: foodHigh ? Boolean(parsed.has_coffee) : null,
          snack_bar: foodHigh ? Boolean(parsed.has_snack_bar) : null,
          restaurant: foodHigh ? Boolean(parsed.has_restaurant) : null,
          bar: foodHigh ? Boolean(parsed.has_bar) : null,
          food_confidence: parsed.food_confidence,
          streaming_confidence: parsed.streaming_confidence
        },
        amenities_verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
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
