import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const STATE_NAMES = {
  NJ: 'New Jersey', PA: 'Pennsylvania', NY: 'New York', CT: 'Connecticut', MA: 'Massachusetts',
  NH: 'New Hampshire', VT: 'Vermont', ME: 'Maine', RI: 'Rhode Island',
  MD: 'Maryland', DE: 'Delaware', VA: 'Virginia', DC: 'District of Columbia'
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function geocodeQuery(q, stateCode) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=3&countrycodes=us,ca&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'MyRinkRankings-Directory/1.0 (contact@myrinkrankings.com)' },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const fullState = STATE_NAMES[stateCode] || stateCode;
    const match = data.find((d) => {
      const disp = (d.display_name || '').toLowerCase();
      return disp.includes(fullState.toLowerCase()) || disp.includes(`, ${stateCode.toLowerCase()},`);
    });
    if (!match) return null;

    const lat = parseFloat(match.lat);
    const lng = parseFloat(match.lon);
    if (lat < 24 || lat > 55 || lng < -140 || lng > -50) return null;
    return { lat, lng };
  } catch (_) {
    return null;
  }
}

async function main() {
  // 1. Clear any bad out-of-region coordinates from earlier run
  await fetch(`${SUPABASE_URL}/rest/v1/rinks?or=(latitude.lt.24,latitude.gt.55,longitude.lt.-140,longitude.gt.-50)`, {
    method: 'PATCH',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: null, longitude: null })
  });

  // 2. Fetch all rinks still missing coordinates
  const rinks = await fetch(`${SUPABASE_URL}/rest/v1/rinks?select=id,name,address,city,state,latitude,longitude&or=(latitude.is.null,longitude.is.null)&order=state.asc,name.asc`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  }).then((r) => r.json());

  console.log(`Zero-Credit Geocoder: ${rinks.length} rinks remaining...\n`);
  let geocoded = 0;

  for (let i = 0; i < rinks.length; i++) {
    const r = rinks[i];
    let coords = null;

    if (r.address) {
      coords = await geocodeQuery(r.address, r.state);
      await sleep(1100);
    }
    if (!coords) {
      coords = await geocodeQuery(`${r.name}, ${r.city}, ${r.state}`, r.state);
      await sleep(1100);
    }
    if (!coords && r.city && r.state) {
      coords = await geocodeQuery(`${r.city}, ${r.state}`, r.state);
      await sleep(1100);
    }

    if (coords) {
      await fetch(`${SUPABASE_URL}/rest/v1/rinks?id=eq.${r.id}`, {
        method: 'PATCH',
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: coords.lat, longitude: coords.lng, updated_at: new Date().toISOString() })
      });
      geocoded++;
      console.log(`[${i + 1}/${rinks.length}] + ${r.name} (${r.city}, ${r.state}) -> ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
    } else {
      console.log(`[${i + 1}/${rinks.length}] - ${r.name} (${r.city}, ${r.state}) -> skipped`);
    }
  }

  console.log(`\nGeocoding complete! Updated ${geocoded}/${rinks.length} rinks using 0 Serper credits.`);
}
main();
