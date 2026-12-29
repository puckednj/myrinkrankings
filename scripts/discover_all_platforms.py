import csv, datetime, json, os, re, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

env = {}
for f in ('.env', '.env.local'):
    if os.path.exists(f):
        for line in open(f, encoding='utf-8'):
            if '=' in line and not line.strip().startswith('#'):
                k, v = line.split('=', 1)
                env.setdefault(k.strip(), v.strip().strip('"').strip("'"))

url = (env.get('SUPABASE_URL') or env.get('VITE_SUPABASE_URL') or '').rstrip('/')
key = env.get('SUPABASE_SERVICE_ROLE_KEY') or env.get('SUPABASE_ANON_KEY') or env.get('VITE_SUPABASE_ANON_KEY') or ''
hdr = {'apikey': key, 'Authorization': 'Bearer ' + key}

def sb_get(p):
    return json.loads(urllib.request.urlopen(urllib.request.Request(url + '/rest/v1/' + p, headers=hdr), timeout=20).read().decode())

today = datetime.date.today().isoformat()
rinks = [r for r in sb_get('rinks?select=id,name,city,state,website,facility_type,is_active,status&order=state.asc,name.asc&limit=1000') if r.get('is_active') is not False and r.get('status') not in ('closed', 'non_existent')]
covered = set()
off = 0
while True:
    rows = sb_get(f'sessions?select=rink_id&session_date=gte.{today}&limit=1000&offset={off}')
    for row in rows:
        covered.add(str(row['rink_id']))
    if len(rows) < 1000:
        break
    off += 1000

targets = [r for r in rinks if str(r['id']) not in covered and r.get('website') and r.get('facility_type') not in ('Private Club', 'Prep School')]
print(f'Scanning {len(targets)} uncovered public rinks with websites...')

PATTERNS = [
    ('bondsports', re.compile(r'https?://(?:schedule\.|www\.)?bondsports\.co/[^\s"\'<>)]+', re.I)),
    ('daysmart', re.compile(r'https?://(?:apps|member)\.daysmartrecreation\.com/[^\s"\'<>)]+|https?://(?:apps\.)?dashplatform\.com/[^\s"\'<>)]+', re.I)),
    ('finnlyconnect', re.compile(r'https?://[a-z0-9.-]*finnlyconnect\.com/[^\s"\'<>)]+', re.I)),
    ('webtrac', re.compile(r'https?://[^\s"\'<>)]*vermontsystems\.com/wbwsc/[^\s"\'<>)]+', re.I)),
    ('gcal_ics', re.compile(r'https?://calendar\.google\.com/calendar/(?:embed|ical)[^\s"\'<>)]+|https?://[^\s"\'<>)]+\.ics(?:\?[^\s"\'<>)]*)?', re.I)),
    ('crossbar', re.compile(r'https?://[^\s"\'<>)]*crossbar\.org[^\s"\'<>)]*', re.I)),
    ('ezfacility', re.compile(r'https?://[^\s"\'<>)]*ezfacility\.com/[^\s"\'<>)]*', re.I)),
    ('recdesk', re.compile(r'https?://[^\s"\'<>)]*recdesk\.com/[^\s"\'<>)]*', re.I)),
    ('activenet', re.compile(r'https?://anc\.apm\.activecommunities\.com/[^\s"\'<>)]+', re.I)),
    ('sportsengine', re.compile(r'https?://[^\s"\'<>)]*(?:sportsengine|sportngin)\.com/[^\s"\'<>)]*', re.I)),
]
SUB_RE = re.compile(r'href=["\']([^"\']*(?:stick|puck|open-hockey|openhockey|drop-in|dropin|schedule|calendar|public-hockey|adult-hockey)[^"\']*)["\']', re.I)

def fetch_html(target_url):
    req = urllib.request.Request(target_url, headers={'User-Agent': 'Mozilla/5.0 (compatible; MyRinkRankingsDiscovery/1.0)'})
    with urllib.request.urlopen(req, timeout=7) as resp:
        return resp.read(220000).decode('utf-8', errors='ignore'), resp.geturl()

def scan_rink(r):
    site = r['website'].strip()
    if not site.startswith('http'):
        site = 'https://' + site
    hits = {}
    sub_links = []
    try:
        html, final_url = fetch_html(site)
    except Exception:
        return {'id': r['id'], 'state': r.get('state', ''), 'name': r['name'], 'website': site, 'platform': 'unreachable', 'match_url': ''}

    blobs = [html]
    for m in SUB_RE.finditer(html):
        href = m.group(1)
        if href.startswith(('mailto:', 'tel:', 'javascript:', '#')):
            continue
        full = urllib.parse.urljoin(final_url, href)
        if full not in sub_links and urllib.parse.urlparse(full).netloc == urllib.parse.urlparse(final_url).netloc:
            sub_links.append(full)
        if len(sub_links) >= 2:
            break

    for sub in sub_links:
        try:
            sh, _ = fetch_html(sub)
            blobs.append(sh)
        except Exception:
            pass

    joined = '\n'.join(blobs)
    for plat, pat in PATTERNS:
        m = pat.search(joined)
        if m:
            hits[plat] = m.group(0).replace('&amp;', '&').rstrip('.,;')
            break

    if hits:
        plat, murl = next(iter(hits.items()))
    elif sub_links:
        plat, murl = 'direct_page', sub_links[0]
    else:
        plat, murl = 'none_found', ''

    return {'id': r['id'], 'state': r.get('state', ''), 'name': r['name'], 'website': site, 'platform': plat, 'match_url': murl}

results = []
with ThreadPoolExecutor(max_workers=12) as ex:
    futs = [ex.submit(scan_rink, r) for r in targets]
    for fut in as_completed(futs):
        results.append(fut.result())

results.sort(key=lambda x: (x['platform'], x['state'], x['name']))
os.makedirs('data', exist_ok=True)
out_path = os.path.join('data', 'platform_discovery.csv')
with open(out_path, 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=['id', 'state', 'name', 'platform', 'match_url', 'website'])
    w.writeheader()
    w.writerows(results)

summary = {}
for row in results:
    summary[row['platform']] = summary.get(row['platform'], 0) + 1
print('=== PLATFORM SUMMARY ===')
for p, cnt in sorted(summary.items(), key=lambda x: -x[1]):
    print(f'{p}: {cnt}')

easy = ('bondsports', 'daysmart', 'finnlyconnect', 'webtrac', 'gcal_ics')
print('=== PLUG-AND-PLAY MATCHES (READY FOR EXISTING ADAPTERS) ===')
for row in results:
    if row['platform'] in easy:
        print(f"{row['platform']} | {row['state']} | {row['id']} | {row['name']} | {row['match_url']}")
print(f'Saved full report to {out_path}')