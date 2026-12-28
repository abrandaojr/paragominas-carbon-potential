"""Exercise the running site in a real browser. Usage: test_browser.py [url] [record.json]"""
import io
import json
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8791/'
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else None
META = json.loads((Path(__file__).resolve().parents[1] / 'outputs/site/dist/data/pilot.json').read_text())
checks = []


def ok(name, passed=True):
    assert passed, name
    checks.append(name)
    print('ok', name, flush=True)


def box(w, s, e, n):
    return f'{w},{s} {e},{s} {e},{n} {w},{n} {w},{s}'


def ring(kind, c):
    return f'<{kind}><LinearRing><coordinates>{c}</coordinates></LinearRing></{kind}>'


def poly(outer, *holes):
    return '<Polygon>' + ring('outerBoundaryIs', outer) + ''.join(ring('innerBoundaryIs', h) for h in holes) + '</Polygon>'


def kml(*polys):
    return ('<kml xmlns="http://www.opengis.net/kml/2.2"><Document>' + ''.join(f'<Placemark>{p}</Placemark>' for p in polys) + '</Document></kml>').encode()


def kmz(**files):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, d in files.items():
            z.writestr(n + '.kml', d)
    return b.getvalue()


A, HOLE, B = box(-47.75, -3.2, -47.65, -3.1), box(-47.73, -3.18, -47.67, -3.12), box(-47.70, -3.2, -47.60, -3.1)

with sync_playwright() as p:
    browser = p.firefox.launch()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, accept_downloads=True)   # no cookies, no account
    page = ctx.new_page()
    errors, sent = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: sent.append((r.method, r.url, r.post_data)))

    def ready(pg):
        pg.goto(URL)
        pg.wait_for_selector('html[data-ready]', timeout=60000)

    def upload(name, data):
        page.set_input_files('#file', {'name': name, 'mimeType': 'application/octet-stream', 'buffer': data})
        page.wait_for_function("!document.getElementById('file').disabled", timeout=90000)
        return page.locator('#status').inner_text()

    def export(kind):
        with page.expect_download() as d:
            page.click(f'[data-do={kind}]')
        return Path(d.value.path()).read_text(encoding='utf-8-sig')

    state = lambda: page.evaluate('() => JSON.parse(JSON.stringify(stats))')
    ready(page)
    first = [u for _, u, _ in sent if '.bin.gz' in u]
    ok('page opens without an account and loads no analysis grid at first', not first)
    ok('no sign-in, password or key field', page.locator('input[type=password], input[type=email]').count() == 0)
    body = page.locator('main').evaluate('e => e.textContent')
    ok('page draws without broken values', not any(x in body for x in ('NaN', 'undefined', 'Infinity', 'null')))
    ok('five screens, from the answer to the details', page.locator('main > section').count() == 5)
    first = page.locator('#result').inner_text()
    want = page.evaluate('() => { const b = bestOf(meta.stats, E.defaults), q = band(meta.stats, E.defaults, b); return { id: b.id, npv: b.money.npv, gain: q.gain, p95: q.npv.p95, text: usdS(b.money.npv), ha: ha(b.ha), lo: side(q.npv.p5), hi: side(q.npv.p95), tenths: tenths(q.gain) }; }')
    ok('the first screen gives the area, the credits, the return and its likely range', all(want[k] in first for k in ('text', 'ha', 'lo', 'hi')) and f"{want['tenths']} of 10" in first and want['id'] == 'vm0048')
    rule = lambda w: 'study' if w['npv'] > 0 and w['gain'] >= .5 else 'wait' if w['p95'] > 0 else 'stop'
    ok('the verdict follows the published screening rule', page.locator('#result h1').get_attribute('class') == rule(want))
    ok('the answer and the return fit in the first screen', page.evaluate("() => document.querySelector('.strip').getBoundingClientRect().bottom < innerHeight"))
    status = page.locator('#checklist li b').all_inner_texts()
    ok('five checks, and nothing the maps cannot see is marked as a yes', len(status) == 5 and status[3:] == ['Not known', 'Not known'] and page.locator('#checks-title').inner_text().startswith(['None', 'One', 'Two', 'Three'][status.count('Yes')]))
    ok('the page says what it answers, what a credit is and how to make the file', all(x in page.locator('#check').inner_text() for x in ('Can this land earn money from forest carbon credits?', 'One credit is one metric ton', 'Google Earth')))
    ok('three next steps, the first with its value in dollars', page.locator('#next-steps li').count() == 3 and 'US$' in page.locator('#next-steps li').first.inner_text())
    best = page.evaluate('() => E.options(meta.stats, meta, E.defaults).map(o => [o.id, o.net > 0 ? usdS(o.money.npv) : "No credits", o.money.npv])')
    for i, text, _ in best:
        page.click(f'[data-pick={i}]')
        assert page.locator(f'[data-pick={i}] b').inner_text() == text, i
        assert page.locator('.rule [aria-expanded=true]').count() == 1 and page.locator('.rule.on p').first.is_visible() and page.evaluate('document.activeElement.dataset.pick') == i
    ok('one tap on each of the five rulebooks explains its own return')
    ok('every rulebook carries a likely range', page.evaluate("() => [...document.querySelectorAll('.rule .v em')].every(e => / to /.test(e.textContent))"))
    returns = page.evaluate('() => E.plans(meta.stats, meta, E.defaults).map(o => o.methods[0].money.npv)')
    ok('no other share of forest returns more', max(returns) == max(best, key=lambda b: b[2])[2])
    page.evaluate("document.querySelector('[data-deep=size]').open = true")
    page.wait_for_selector('#area-story [data-bar]')
    n_bars = page.locator('#area-story [data-bar]').count()
    for i in range(n_bars):
        page.click(f'#area-story [data-bar="{i}"]')
    ok('tapping a bar shows the return for that share of forest', page.locator('#area-story .readout .huge').inner_text() == page.evaluate(f'() => usdS({returns[n_bars - 1]})'))
    ok('bars are visible and carry a range', page.evaluate("() => [...document.querySelectorAll('#area-story .plot')].every(p => [...p.querySelectorAll('i')].reduce((a, i) => a + i.getBoundingClientRect().height, 0) > 4) && [...document.querySelectorAll('#area-story [data-bar]')].every(b => /likely range .* to /.test(b.getAttribute('aria-label')))"))
    page.evaluate("document.querySelector('[data-deep=size]').open = false")
    deep = lambda k: page.evaluate(f"() => {{ document.querySelector('[data-deep={k}]').open = true; }}")
    ok('specialist sections start closed', page.locator('.deep[open]').count() == 0)
    for k in ('size', 'risks', 'land', 'change', 'protect', 'restore', 'money', 'test', 'decide'):
        deep(k)
        page.wait_for_function(f"document.querySelector('[data-deep={k}] h3') && !document.querySelector('[data-deep={k}] h3').textContent.includes('Loading')")
        body = page.locator(f'[data-deep={k}]').evaluate('e => e.textContent')
        assert not any(x in body for x in ('NaN', 'undefined', 'Infinity')), k
    ok('all nine specialist sections open without broken values')
    words = page.evaluate("() => [...document.querySelectorAll('#checklist p, #next-steps p, .best')].map(p => p.innerText.trim().split(/\\s+/).length)")
    ok('each check and each step explains itself in 32 words or fewer', max(words) <= 32)
    ok('the risk section ranks six unknowns in dollars', page.evaluate("() => [...document.querySelectorAll('[data-deep=risks] .bars')].at(-1).children.length") == 6)
    ok('every picture in the details says how to read it', page.evaluate("() => ['size', 'change', 'protect', 'restore', 'money', 'test'].every(k => document.querySelector(`[data-deep=${k}] .key b`))"))
    ok('source agreement shows every cause found', page.locator('.causes li').count() == sum(v > 0 for v in META['stats']['agreement_ha']))
    for k in ('simple', 'screens', 'risk'):
        page.click(f'.chips [data-layer={k}]')
        page.wait_for_function(f"document.querySelector('.leaflet-image-layer').src.includes('map_{k}')")
    for k in ('overlap', 'prodes', 'gfw'):
        page.click(f'#deep [data-layer={k}]')
        page.wait_for_function(f"document.querySelector('.leaflet-image-layer').src.includes('map_{k}')")
    ok('map switches between all six layers')

    # Accepted boundaries
    upload('one.kml', kml(poly(A)))
    one = state()['pixels']
    ok('one polygon is analyzed', one > 100000)
    s = state()
    ok('land classes add up to the pixels counted', abs(sum(s['land_ha']) - s['pixels'] * .09) < .1)
    o = s['overlap_ha']
    ok('agreement causes add up to both sources', abs(sum(s['agreement_ha']) - (o['prodes'] + o['gfw'] - o['both'])) < .1)
    area = page.evaluate('() => { const b = bestOf(stats, params), q = band(stats, params, b); return { id: b.id, npv: b.money.npv, gain: q.gain, p95: q.npv.p95, text: usdS(b.money.npv) }; }')
    ok('the verdict, checks, rulebooks and next steps follow the uploaded area', page.locator('.where').inner_text().startswith('one') and page.locator('#result h1').get_attribute('class') == rule(area) and area['text'] in page.locator('#result').inner_text() and page.locator('[data-pick]').count() == 5 and page.locator('#raise .ways li small').count() == 3 and page.locator('#next-steps li').count() == (2 if rule(area) == 'stop' else 3))
    upload('hole.kml', kml(poly(A, HOLE)))
    ok('a hole is removed from the count', abs(state()['pixels'] / one - .64) < .001)
    msg = upload('twice.kml', kml(poly(A), poly(A)))
    ok('a duplicate polygon counts once and is reported', state()['pixels'] == one and 'duplicate' in msg)
    upload('overlap.kml', kml(poly(A), poly(B)))
    ok('overlapping polygons count the shared land once', abs(state()['pixels'] / one - 1.5) < .001)
    upload('zipped.kmz', kmz(doc=kml(poly(A))))
    ok('KMZ gives the same count as KML', state()['pixels'] == one)
    msg = upload('small.kml', kml(poly(box(-47.700, -3.150, -47.698, -3.148))))
    ok('a small polygon gets an error warning', state()['pixels'] < 100 * 11 and 'relative error' in msg)
    upload('one.kml', kml(poly(A)))

    # Rejected boundaries keep the previous result
    cases = {
        'outside the municipality': ('x.kml', kml(poly(box(-60, -3, -59.9, -2.9))), 'outside Paragominas'),
        'less than one map cell': ('x.kml', kml(poly(box(-47.7000, -3.1500, -47.69998, -3.14998))), 'smaller than one'),
        'crossed lines': ('x.kml', kml(poly('-47.75,-3.2 -47.65,-3.1 -47.65,-3.2 -47.75,-3.1 -47.75,-3.2')), 'crosses itself'),
        'open ring': ('x.kml', kml(poly('-47.75,-3.2 -47.65,-3.2 -47.65,-3.1 -47.75,-3.1')), 'not closed'),
        'invalid coordinates': ('x.kml', kml(poly('-47.75,-3.2 abc,-3.2 -47.65,-3.1 -47.75,-3.2')), 'invalid coordinates'),
        'point only': ('x.kml', b'<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Point><coordinates>-47,-3</coordinates></Point></Placemark></kml>', 'no polygons'),
        'broken file': ('x.kml', b'<kml><Placemark>', 'damaged'),
        'external entity': ('x.kml', b'<!DOCTYPE a [<!ENTITY b SYSTEM "file:///etc/passwd">]><kml/>', 'external entities'),
        'broken KMZ': ('x.kmz', b'not a zip', 'damaged'),
        'KMZ with several files': ('x.kmz', kmz(a=kml(poly(A)), b=kml(poly(B))), 'several KML'),
        'other format': ('x.geojson', b'{}', 'Choose a KML'),
        'more than 20,000 points': ('x.kml', kml(poly(' '.join(f'{-47.7 + i / 1e6},-3.1' for i in range(20001)) + ' -47.7,-3.1')), '20,000 points'),
        'more than 10 MB': ('x.kml', b' ' * 10485761, '10 MB'),
        'KMZ that expands past 25 MB': ('x.kmz', kmz(doc=b' ' * 26214401), '25 MB'),
    }
    for n, (f, d, want) in cases.items():
        got = upload(f, d)
        ok(f'rejected with a reason: {n}', want in got and state()['pixels'] == one)

    # Assumptions and exports
    volumes = lambda: page.evaluate('() => allMethods().map(m => m.net)')
    base = volumes()
    page.locator('.adjust summary').first.click()
    page.locator('[data-p=effect]').first.fill('10')
    page.keyboard.press('Tab')
    page.wait_for_timeout(300)
    ok('changing an assumption changes the result', volumes() != base)
    page.locator('[data-p=effect]').first.fill('900')
    page.keyboard.press('Tab')
    page.wait_for_timeout(200)
    ok('an impossible assumption is refused with a message', 'Enter a value' in page.locator('.adjust .error-text').first.inner_text())
    page.locator('[data-do=defaults]').first.click()
    ok('defaults come back', volumes() == base)
    ok('open sections stay open after a change', page.locator('.adjust').first.get_attribute('open') is not None)
    page.select_option('[data-p=source]', 'gfw')
    page.wait_for_timeout(300)
    ok('switching the clearing record changes the baseline', volumes() != base)
    page.locator('[data-do=defaults]').first.click()
    raw = export('json')
    doc = json.loads(raw)
    text = json.dumps(doc).lower()
    ok('JSON export has sources, assumptions and limits', all(k in text for k in ('sources', 'assumptions', 'limits')))
    ok('JSON export carries the likely range of the plan and of each method', doc['best_plan']['likely_range_p5_p95']['npv']['p5'] < doc['best_plan']['likely_range_p5_p95']['npv']['p95'] and all('npv' in x['likely_range_p5_p95'] for x in doc['methods']))
    ok('JSON export leaves out the boundary', '-47.75' not in raw and '"coordinates"' not in raw)
    table = export('csv')
    ok('CSV export has annual rows for both sources and the agreement causes', 'source agreement 2016-2025' in table and '2025' in table and 'PRODES' in table)

    # Municipal boundary through the upload path
    g = META['boundary'].get('geometry', META['boundary'])
    parts = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    line = lambda r: ' '.join(f'{x},{y}' for x, y in r)
    upload('municipality.kml', kml(*[poly(line(r[0]), *[line(h) for h in r[1:]]) for r in parts]))
    m, r = state(), META['stats']
    gap = max([abs(a - b) for k in ('land_ha', 'agreement_ha') for a, b in zip(m[k], r[k])] + [abs(m['overlap_ha'][k] - r['overlap_ha'][k]) for k in ('prodes', 'gfw', 'both')])
    print('largest gap, hectares:', round(gap, 2))
    ok('uploading the municipal boundary gives the municipal totals', gap < 1)

    # Privacy
    site = URL.split('/')[2]
    ok('nothing was sent: only GET requests, no body', all(a == 'GET' and not c for a, _, c in sent))
    hosts = {u.split('/')[2] for _, u, _ in sent if u.startswith('http')}
    ok('outside requests go only to OpenStreetMap tiles', all(h == site or h.endswith('openstreetmap.org') for h in hosts))

    # Phone
    phone = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True).new_page()
    phone.on('pageerror', lambda e: errors.append(str(e)))
    ready(phone)
    assert phone.evaluate('document.documentElement.scrollWidth') <= 390
    phone.click('#sample')
    phone.wait_for_function("document.querySelector('.where')?.textContent.startsWith('Example area')", timeout=60000)
    phone.evaluate("document.querySelectorAll('.deep').forEach(d => d.open = true)")
    phone.wait_for_timeout(1200)
    assert phone.evaluate('document.documentElement.scrollWidth') <= 390
    ok('phone: no sideways scrolling, even with every section open, and the sample area works')

    # Memory: twelve analyses in a row
    for _ in range(12):
        upload('one.kml', kml(poly(A)))
    ok('twelve more uploads in a row keep the same count', state()['pixels'] == one)
    ok('no page errors ' + '; '.join(errors), not errors)
    browser.close()
if OUT:
    OUT.write_text(json.dumps({'url': URL, 'date': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'passed': len(checks), 'checks': checks, 'independent_review': False}, indent=1) + '\n')
print(len(checks), 'browser checks passed')
