import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERPER_KEY = process.env.SERPER_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const DRY_RUN = process.argv.includes('--dry-run');
const BATCH_SIZE = 4;
let serperCredits = 0;

async function searchSerper(q) {
  serperCredits++;
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': SERPER_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, num: 10 }),
    signal: AbortSignal.timeout(22000)
  });
  const data = await res.json();
  return (data.organic || []).map((r) => ({ title: r.title, link: r.link, snippet: r.snippet }));
}

async function extractBatchData(batch, results) {
  const prompt = `Extract verified 2026 updates for these 4 ice hockey rinks from the search results below.

Rinks:
${batch.map((r) => `- ID ${r.id}: "${r.name}" (${r.city}, ${r.state}) | current_address: ${r.address || 'MISSING'} | current_phone: ${r.phone || 'MISSING'} | current_website: ${r.website || 'MISSING'} | current_stream: ${r.streaming_provider}`).join('\n')}

STRICT RULES (never guess—only include fields clearly supported by the search results for that exact rink/town):
1. "official_name": Current active operating name in 2026 if renamed/rebranded/sponsored (e.g. "Rodman Arena" -> "Cadillac Ice Arena"), otherwise null.
2. "old_name": Previous name if renamed, otherwise null.
3. "website": Official rink website URL from the search result links (exclude LiveBarn, Facebook, Yelp, RinkAtlas, PureHockey), else null.
4. "phone": Main facility phone number formatted cleanly (e.g. "(516) 431-6500"), else null.
5. "email": Facility contact/info email address if shown, else null.
6. "address": Full street address with ZIP code if shown, else null.
7. "streaming_provider": "LiveBarn" | "Black Bear TV" | "Hudl TV" | "NFHS Network" | "FloHockey" | "YouTube" ONLY if current_stream is "Unverified" and clearly confirmed, else null.
8. "has_hockey_vending": true ONLY if tape/laces/gear vending is explicitly mentioned, else false.
9. "sheet_names": Array of individual sheet/pad names if explicitly mentioned (e.g. ["Olympic", "NHL", "Studio"]), else [].

Return ONLY a JSON array containing objects ONLY for rinks that have at least one verified field to update:
[
  {
    "id": 123,
    "official_name": null,
    "old_name": null,
    "website": null,
    "phone": null,
    "email": null,
    "address": null,
    "streaming_provider": null,
    "has_hockey_vending": false,
    "sheet_names": [],
    "reason": "Short note of what was verified"
  }
]

Search Results:
${JSON.stringify(results)}`;

  for (const model of ['gemini-3.5-flash-lite', 'gemma-4-31b-it']) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } }),
        signal: AbortSignal.timeout(25000)
      });
      if (!res.ok) continue;
      const json = await res.json();
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const match = raw.match(/\[[\s\S]*\]/);
      if (match) return JSON.parse(match[0]);
    } catch (_) {}
  }
  return [];
}

async function main() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rinks?select=id,name,aliases,city,state,address,phone,email,website,sheets,has_mini_rink,sheet_temp_notes,streaming_provider,streaming_status,has_hockey_vending&order=state.asc,name.asc`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
  const rinks = await res.json();
  console.log(`All-in-One Batched Sweep across ${rinks.length} rinks (${Math.ceil(rinks.length / BATCH_SIZE)} queries) ${DRY_RUN ? '(DRY RUN)' : '(LIVE)'}...\n`);

  let updatedCount = 0;
  for (let i = 0; i < rinks.length; i += BATCH_SIZE) {
    const batch = rinks.slice(i, i + BATCH_SIZE);
    const orGroup = batch.map((r) => `("${r.name}" "${r.city}")`).join(' OR ');
    const results = await searchSerper(`(${orGroup}) (formerly OR renamed OR address OR phone OR LiveBarn OR "Black Bear TV")`);
    const updates = await extractBatchData(batch, results);

    for (const u of updates) {
      const target = batch.find((r) => r.id === u.id);
      if (!target) continue;

      const payload = {};
      if (u.official_name && u.official_name.toLowerCase() !== target.name.toLowerCase()) {
        const mergedAliases = Array.from(new Set([...(target.aliases || []), target.name, u.old_name].filter(Boolean)))
          .filter((a) => a.toLowerCase() !== u.official_name.toLowerCase());
        payload.name = u.official_name;
        payload.aliases = mergedAliases;
      }
      if (!target.website && u.website) payload.website = u.website;
      if (!target.phone && u.phone) payload.phone = u.phone;
      if (!target.email && u.email) payload.email = u.email;
      if ((!target.address || u.address?.length > target.address.length) && u.address) payload.address = u.address;
      if (target.streaming_provider === 'Unverified' && u.streaming_provider) {
        payload.streaming_provider = u.streaming_provider;
        payload.streaming_status = u.streaming_provider === 'Black Bear TV'
          ? 'Verified — Exclusive (Switched from LiveBarn)'
          : 'Verified — Active';
      }
      if (!target.has_hockey_vending && u.has_hockey_vending) payload.has_hockey_vending = true;
      if (Array.isArray(u.sheet_names) && u.sheet_names.length > 0 && !(target.sheet_temp_notes || '').includes('(')) {
        const miniSuffix = target.has_mini_rink ? ' + 1 Studio/Mini' : '';
        payload.sheet_temp_notes = `${target.sheets} Regulation Sheets (${u.sheet_names.join(', ')})${miniSuffix}`;
      }

      if (Object.keys(payload).length === 0) continue;
      updatedCount++;
      console.log(`+ [ID ${target.id} | ${target.state}] ${payload.name || target.name}: ${Object.keys(payload).join(', ')} (${u.reason})`);

      if (!DRY_RUN) {
        payload.updated_at = new Date().toISOString();
        await fetch(`${SUPABASE_URL}/rest/v1/rinks?id=eq.${target.id}`, {
          method: 'PATCH',
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
    }
  }
  console.log(`\nSweep complete! Enriched ${updatedCount} rinks using only ${serperCredits} Serper credits.`);
}
main();
