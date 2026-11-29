import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SERPER_API_KEY = process.env.SERPER_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const DRY_RUN = process.argv.includes('--dry-run');
const REFRESH_CACHE = process.argv.includes('--refresh-cache');
const DELETE_CLOSED = process.argv.includes('--delete-closed');

const CACHE_FILE = 'serper-cache.json';
let serperCache = {};
if (fs.existsSync(CACHE_FILE)) {
  try {
    serperCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    serperCache = {};
  }
}

function saveCache() {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(serperCache, null, 2));
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !SERPER_API_KEY || !GEMINI_API_KEY) {
  console.error('Missing required vars in .env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SERPER_API_KEY, GEMINI_API_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const TIER_POINTS = { 0: 0, 1: 1, 2: 3, 3: 6 };
const TIER_STATUS_TEXT = {
  0: 'No Pro Shop / No Sharpening',
  1: 'No Pro Shop (24/7 Vending Only)',
  2: 'Sharpening & Essentials Only (Tape, Laces — No Full Gear)',
  3: 'Full Pro Shop & Skate Sharpening',
};

function inferCurrentTier(rink) {
  if (rink.pro_shop_tier !== null && rink.pro_shop_tier !== undefined) {
    return Number(rink.pro_shop_tier);
  }
  const s = (rink.pro_shop_status || '').toLowerCase();
  if (s.includes('sharpening & essentials')) return 2;
  if (s !== '' && !s.includes('no pro shop') && !s.includes('vending only') && !s.includes('unverified')) return 3;
  if (rink.has_hockey_vending || s.includes('vending')) return 1;
  return 0;
}

async function fetchWithTimeout(url, options, timeoutMs = 20000, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function serperSearch(query, num = 6) {
  const res = await fetchWithTimeout(
    'https://google.serper.dev/search',
    {
      method: 'POST',
      headers: {
        'X-API-KEY': SERPER_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: query, num }),
    },
    20000,
    1
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Serper API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.organic || [];
}

async function gatherRinkEvidence(rink) {
  const cacheKey = String(rink.id);

  if (!REFRESH_CACHE && serperCache[cacheKey]) {
    return { evidenceText: serperCache[cacheKey].evidenceText, fromCache: true };
  }

  // Query 1: Official rink pages + independent pro shop tenants ("hockey shop", "skate shop", "hockey supply")
  const officialQuery = `"${rink.name}" ${rink.city} ${rink.state} (amenities OR "pro shop" OR "skate sharpening" OR "hockey shop" OR "skate shop" OR "hockey supply")`;
  // Query 2: Recent 2025-2026 confirmations, closures, downsizing, or Reddit discussions
  const freshQuery = `"${rink.name}" ${rink.state} ("pro shop" OR "sharpening" OR "sparx" OR "pro shop closed" OR "shop closed" OR "no longer" OR "permanently closed") (2025 OR 2026 OR reddit OR yelp)`;

  const [officialItems, freshItems] = await Promise.all([
    serperSearch(officialQuery, 6),
    serperSearch(freshQuery, 5),
  ]);

  const formatItem = (item) => {
    const dateTag = item.date ? ` [${item.date}]` : ' [UNDATED PAGE]';
    return `- [${item.title || 'Result'}]${dateTag} (${item.link || ''}): ${item.snippet || ''}`;
  };

  const evidenceText = [
    'OFFICIAL & INDEPENDENT SHOP RESULTS:',
    officialItems.length ? officialItems.map(formatItem).join('\n') : '(none)',
    '',
    'RECENT (2025-2026) & REDDIT RESULTS:',
    freshItems.length ? freshItems.map(formatItem).join('\n') : '(none)',
  ].join('\n');

  serperCache[cacheKey] = {
    name: rink.name,
    cachedAt: new Date().toISOString(),
    evidenceText,
  };
  saveCache();

  return { evidenceText, fromCache: false };
}

async function classifyWithGemini(rink, evidenceText) {
  const currentTier = inferCurrentTier(rink);
  const prompt = `You are auditing hockey rink pro shops for a parent travel directory in November 2026. False positives (claiming a rink has a pro shop or skate sharpening when it actually has none) are a critical failure.

Rink: ${rink.name} (${rink.city}, ${rink.state})
Current database tier: Tier ${currentTier}
Has 24/7 hockey vending machine: ${Boolean(rink.has_hockey_vending)}

Classify into one of 4 tiers, assign a confidence level ("HIGH" or "LOW"), and detect if the entire ice rink facility is permanently closed:
- Tier 3: Full Pro Shop & Skate Sharpening — Active, verified retail store selling full hockey gear (sticks, skates, protective equipment) + skate sharpening (including major chains like Pure Hockey, MonkeySports, Perani's, Wes's, xHockeyProducts, R&M Hockey Supply, OR active independent third-party pro shops operating inside the arena, even if they use a Sparx sharpener).
- Tier 2: Sharpening & Essentials Only — Active skate sharpening counter (front desk, Sparx-only setup, or downsized skeleton shop) + basic tape/laces, WITHOUT full hockey gear.
- Tier 1: No Pro Shop (24/7 Vending Only) — No staffed shop or sharpening, only a hockey vending machine.
- Tier 0: No Pro Shop / No Sharpening — No active pro shop or sharpening service exists, or shop closed.

CRITICAL ANTI-ZOMBIE & ACCURACY RULES:
1. INDEPENDENT TENANT SHOPS: Many municipal or multi-sheet rinks lease their pro shop space to an independent local business (e.g., "Cozzi Sports", "US Hockey Supply", "Mainstream Pro Shop") whose name differs from the rink. If search results show an active local hockey/skate shop operating at the rink's address or inside the facility with current phone/hours/reviews, classify as Tier 3.
2. PERMANENTLY CLOSED FACILITIES: If credible sources (Yelp "Closed", local news, official announcements) confirm the entire ice rink facility permanently closed and no longer operates, set "facility_closed": true, "tier": 0, and "confidence": "HIGH" (do NOT confuse temporary summer maintenance or renovations with permanent closure).
3. DISTRUST UNDATED OFFICIAL PAGES, STALE FAQs & LEGACY DIRECTORIES: Rink managers frequently leave outdated "Pro Shop" blurbs or old tenant phone numbers on [UNDATED PAGE] Contact/Amenities/FAQ pages years after a shop closes. An [UNDATED PAGE] mention on a rink website is NEVER enough for HIGH confidence Tier 3 on its own—without a dated 2025-2026 season schedule, current shop hours, active standalone shop listing, or recent 2025-2026 customer reviews, you MUST set confidence to "LOW".
4. MUNICIPAL / COUNTY RFP TRAP: County or municipal rinks often publish public RFP/bid notices when renewing a pro shop lease. An RFP/bidding notice does NOT prove the shop is permanently closed—if an RFP is the primary evidence, set confidence to "LOW".
5. NEVER DEFAULT TO TIER 2 OR TIER 3: Do not assume a rink has skate sharpening just because it is an ice arena. If there is no credible current proof of an active pro shop or sharpening service, classify as Tier 0 (or Tier 1 if it has vending).
6. CONFIDENCE GATE:
   - Set "confidence": "HIGH" ONLY when dated 2025-2026 operating hours/season pages, active standalone tenant shop listings/social pages, major retail chains, or recent 2025-2026 reviews clearly confirm the current status (never from an [UNDATED PAGE] rink blurb alone).
   - Set "confidence": "LOW" when evidence relies on undated third-party websites, stale FAQ blurbs, municipal RFPs, conflicting old listings, or absence of information.

Respond ONLY with valid JSON:
{"tier": 0, "confidence": "HIGH", "facility_closed": false, "reason": "One concise sentence explaining the evidence"}

Evidence:
${evidenceText}`;

  const models = ['gemini-3.5-flash-lite', 'gemma-4-31b-it'];
  let lastErr = null;

  for (const model of models) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        },
        20000,
        1
      );

      if (!res.ok) {
        lastErr = new Error(`Gemini (${model}) HTTP ${res.status}: ${await res.text()}`);
        continue;
      }

      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(rawText);
      const tier = Math.max(0, Math.min(3, Number(parsed.tier)));
      const confidence = parsed.confidence === 'HIGH' ? 'HIGH' : 'LOW';
      const facilityClosed = Boolean(parsed.facility_closed);
      if (!Number.isNaN(tier)) {
        return {
          tier,
          confidence,
          facilityClosed,
          reason: parsed.reason || 'Classified by Gemini AI',
        };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  return {
    tier: currentTier,
    confidence: 'LOW',
    facilityClosed: false,
    reason: `Timeout/API retry needed (${lastErr?.message || 'network timeout'})`,
  };
}

async function runAudit() {
  const { data: unverifiedRinks, error } = await supabase
    .from('rinks')
    .select('*')
    .is('pro_shop_verified_at', null)
    .order('name', { ascending: true });

  if (error) throw error;

  let freshSearches = 0;
  let cacheHits = 0;

  console.log(
    `Auditing ${unverifiedRinks.length} unverified rinks${DRY_RUN ? ' (DRY RUN)' : ''}${DELETE_CLOSED ? ' [AUTO-DELETE CLOSED]' : ''}...\n`
  );

  const needsReviewRows = ['id,name,city,state,old_tier,proposed_tier,confidence,facility_closed,reason'];
  const closedRinkRows = ['id,name,city,state,confidence,reason'];

  for (const rink of unverifiedRinks) {
    if (process.argv.includes("--ma-only") && rink.state !== "MA") continue;
    const oldTier = inferCurrentTier(rink);
    const { evidenceText, fromCache } = await gatherRinkEvidence(rink);
    if (fromCache) cacheHits++;
    else freshSearches++;

    const { tier: newTier, confidence, facilityClosed, reason } = await classifyWithGemini(rink, evidenceText);

    const srcTag = fromCache ? 'CACHE' : 'LIVE';

    if (facilityClosed) {
      console.log(
        `• [${srcTag}] ${rink.name} (${rink.city}, ${rink.state}): 🚫 FACILITY CLOSED [${confidence}] | ${reason}`
      );
      closedRinkRows.push(
        `"${rink.id}","${rink.name}","${rink.city}","${rink.state}",${confidence},"${reason.replace(/"/g, '""')}"`
      );

      if (!DRY_RUN) {
        if (DELETE_CLOSED && confidence === 'HIGH') {
          const { error: delErr } = await supabase.from('rinks').delete().eq('id', rink.id);
          if (delErr) console.error(`  ❌ Failed deleting closed rink ${rink.name}:`, delErr.message);
          else console.log(`  🗑️ Deleted closed facility from Supabase.`);
        } else {
          const { error: quarantineErr } = await supabase
            .from('rinks')
            .update({
              pro_shop_tier: 0,
              pro_shop_status: 'Facility Permanently Closed',
              pro_shop_verified_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', rink.id);
          if (quarantineErr) console.error(`  ❌ Failed quarantining ${rink.name}:`, quarantineErr.message);
        }
      }

      await new Promise((r) => setTimeout(r, 4200));
      continue;
    }

    const ptDelta = (TIER_POINTS[newTier] ?? 0) - (TIER_POINTS[oldTier] ?? 0);
    const nextBaseline = Math.max(0, Math.min(100, (rink.baseline_score || 70) + ptDelta));
    const nextLive = Math.max(0, Math.min(100, (rink.live_score || 70) + ptDelta));

    const badge = confidence === 'HIGH' ? '✅ HIGH' : '⚠️ LOW (Unverified — Call Ahead)';
    console.log(
      `• [${srcTag}] ${rink.name} (${rink.city}, ${rink.state}): Tier ${oldTier} -> Tier ${newTier} [${badge}] | ${reason}`
    );

    if (confidence === 'LOW') {
      needsReviewRows.push(
        `"${rink.id}","${rink.name}","${rink.city}","${rink.state}",${oldTier},${newTier},${confidence},false,"${reason.replace(/"/g, '""')}"`
      );
    }

    if (!DRY_RUN) {
      const nowIso = new Date().toISOString();

      // Upgrade 1: Never overwrite LOW-confidence rinks with "No Pro Shop / No Sharpening"
      const updatePayload =
        confidence === 'HIGH'
          ? {
              pro_shop_tier: newTier,
              pro_shop_status: TIER_STATUS_TEXT[newTier],
              baseline_score: nextBaseline,
              live_score: nextLive,
              pro_shop_verified_at: nowIso,
              updated_at: nowIso,
            }
          : {
              pro_shop_status: 'Unverified — Call Ahead',
              pro_shop_verified_at: null,
              updated_at: nowIso,
            };

      const { error: updateErr } = await supabase
        .from('rinks')
        .update(updatePayload)
        .eq('id', rink.id);

      if (updateErr) {
        console.error(`  ❌ Failed updating ${rink.name}:`, updateErr.message);
      }
    }

    await new Promise((r) => setTimeout(r, 4200));
  }

  if (needsReviewRows.length > 1) {
    fs.writeFileSync('needs-review.csv', needsReviewRows.join('\n'));
    console.log(`\nSaved ${needsReviewRows.length - 1} low-confidence rinks to needs-review.csv for manual check.`);
  }

  if (closedRinkRows.length > 1) {
    fs.writeFileSync('closed-rinks.csv', closedRinkRows.join('\n'));
    console.log(`Saved ${closedRinkRows.length - 1} permanently closed rinks to closed-rinks.csv.`);
  }

  console.log(`\nAudit complete. (Serper queries used: ${freshSearches * 2} credits | Cache hits: ${cacheHits} rinks)`);
}

runAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});