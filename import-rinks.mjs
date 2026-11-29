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
const csvFile = process.argv[2];

if (!csvFile || !fs.existsSync(csvFile)) {
  console.error('Usage: node import-rinks.mjs <path-to-csv>');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

async function runImport() {
  const lines = fs.readFileSync(csvFile, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());

  const { data: existingRinks, error: fetchErr } = await supabase
    .from('rinks')
    .select('name, city, state');

  if (fetchErr) throw fetchErr;

  const existingSet = new Set(
    existingRinks.map((r) => `${r.name.toLowerCase().trim()}|${(r.state || '').toLowerCase().trim()}`)
  );

  const toInsert = [];
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] || '';
    });

    if (!row.name || !row.state) continue;

    const dedupeKey = `${row.name.toLowerCase().trim()}|${row.state.toLowerCase().trim()}`;
    if (existingSet.has(dedupeKey)) {
      console.log(`⏭️  Skipping duplicate: ${row.name} (${row.state})`);
      skipped++;
      continue;
    }

    toInsert.push({
      name: row.name,
      city: row.city,
      state: row.state,
      address: row.address || null,
      pro_shop_tier: 0,
      pro_shop_status: 'Unverified — Call Ahead',
      pro_shop_verified_at: null,
      baseline_score: 70,
      live_score: 70,
    });
  }

  if (toInsert.length === 0) {
    console.log(`\nNo new rinks to insert (${skipped} skipped).`);
    return;
  }

  const { error: insertErr } = await supabase.from('rinks').insert(toInsert);
  if (insertErr) {
    console.error('❌ Insert failed:', insertErr.message);
    process.exit(1);
  }

  console.log(`\n✅ Imported ${toInsert.length} new rinks into Supabase (${skipped} duplicates skipped).`);
}

runImport().catch((err) => {
  console.error(err);
  process.exit(1);
});
