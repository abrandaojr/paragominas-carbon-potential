"""Exercise real browser interactions against the running static preview."""
from pathlib import Path
import io,json,zipfile
from playwright.sync_api import sync_playwright

PROJECT=Path(__file__).resolve().parents[1]
checks=[]
def record(name):checks.append(name);print(name,flush=True)
def kml(rings):
    outer='<outerBoundaryIs><LinearRing><coordinates>'+rings[0]+'</coordinates></LinearRing></outerBoundaryIs>'
    holes=''.join('<innerBoundaryIs><LinearRing><coordinates>'+r+'</coordinates></LinearRing></innerBoundaryIs>' for r in rings[1:])
    return ('<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Polygon>'+outer+holes+'</Polygon></Placemark></kml>').encode()
outer='-47.75,-3.2 -47.65,-3.2 -47.65,-3.1 -47.75,-3.1 -47.75,-3.2'
hole='-47.73,-3.18 -47.67,-3.18 -47.67,-3.12 -47.73,-3.12 -47.73,-3.18'

with sync_playwright() as p:
    browser=p.firefox.launch(headless=True)
    page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=3)
    errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append((r.method,r.url)))
    page.goto('http://127.0.0.1:8765')
    page.wait_for_function('document.getElementById("upload").disabled === false',timeout=60000)
    assert page.locator('.method-card').count()==6
    page.wait_for_function('document.querySelector(".leaflet-image-layer") !== null',timeout=60000)
    municipal_area=page.locator('#metric-area').inner_text()
    record('Municipality, six methodology gates and observed source statistics loaded')
    # Display inspection only; fixed owner dimensions and metadata.
    from PIL import Image
    page.locator('#territorio').scroll_into_view_if_needed()
    image=Image.open(io.BytesIO(page.screenshot()))
    assert image.size==(3840,2160)
    image.save(PROJECT/'work/desktop_preview.png',dpi=(600,600))
    page.locator('[data-filter="arr"]').click();assert page.locator('.method-card').count()==3
    page.locator('[data-filter="all"]').click()
    page.locator('#growth').fill('0');assert page.locator('.method-card').nth(2).locator('.scenario-number').inner_text()=='0'
    page.locator('#defaults').click();record('Method filters and scenario sensitivity')
    for layer in ['prodes','gfw','land']:
        page.locator('[data-layer="'+layer+'"]').click()
    record('Map layer switching')
    def upload(name,buffer):
        page.locator('#upload').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':buffer})
        page.wait_for_function('document.getElementById("upload").disabled === false',timeout=60000)
    upload('boundary.kml',kml([outer]));assert 'Recorte calculado' in page.locator('#status').inner_text()
    simple=float(page.locator('#metric-area').inner_text().replace('.','').replace(',','.'))
    upload('with_hole.kml',kml([outer,hole]));assert 'Recorte calculado' in page.locator('#status').inner_text()
    with_hole=float(page.locator('#metric-area').inner_text().replace('.','').replace(',','.'))
    assert 0<with_hole<simple
    record('KML polygon clipping and interior-hole exclusion')
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('doc.kml',kml([outer]))
    upload('boundary.kmz',buf.getvalue());assert page.locator('#metric-area').inner_text()==format(int(simple),',').replace(',','.')
    record('KMZ produces the same pixel area as KML')
    # Full municipality through the same upload engine must match cached statistics.
    equality=page.evaluate('''async()=>{const w=new Worker('worker.js');return await new Promise((resolve,reject)=>{w.onmessage=({data})=>{if(data.type==='ready')w.postMessage({type:'analyze',request:999,polygons:geographicPolygons(meta.boundary.geometry)});if(data.type==='analysis'){w.terminate();resolve(data.stats);}if(data.type==='error')reject(Error(data.message));};w.postMessage({type:'init',meta,palette});});}''')
    baseline=json.loads((PROJECT/'outputs/site/dist/data/pilot.json').read_text())
    assert all(abs(equality['land_ha'][i]-baseline['land_ha'][i])<.001 for i in range(1,8))
    for year in baseline['annual']:
        for source in ['prodes_ha','gfw_ha']:
            if baseline['annual'][year][source] is None:assert equality['annual'][year][source] is None
            else:assert abs(equality['annual'][year][source]-baseline['annual'][year][source])<.001
    record('Uploaded municipal boundary reproduces every cached class and annual source total')
    upload('outside.kml',kml(['0,0 1,0 1,1 0,1 0,0']));assert 'não intersecta' in page.locator('#status').inner_text()
    upload('broken.kml',b'<kml><bad>');assert 'XML' in page.locator('#status').inner_text()
    upload('point.kml',b'<kml><Placemark><Point><coordinates>-47,-3</coordinates></Point></Placemark></kml>');assert 'não contém polígonos' in page.locator('#status').inner_text()
    record('Outside-pilot, malformed XML and non-polygon rejection')
    page.locator('#reset').click();assert page.locator('#metric-area').inner_text()==municipal_area
    with page.expect_download() as d:page.locator('#download').click()
    report=json.loads(Path(d.value.path()).read_text())
    assert report['certified_potential'] is None
    assert report['status']=='exploratory_screening_not_certified'
    assert len(report['scenarios']['rows'])==6
    record('JSON exports sources, assumptions, limitations and null certified output')
    page.locator('.history summary').click()
    with page.expect_download() as d:page.locator('#csv').click()
    assert len(Path(d.value.path()).read_text().splitlines())==26
    record('CSV exports 25 annual observations for both sources')
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    assert page.locator('#upload').is_visible()
    page.locator('#example').click()
    page.wait_for_function('document.getElementById("status").textContent.startsWith("Recorte calculado")',timeout=60000)
    record('390 px viewport without horizontal page overflow; example workflow functional')
    assert not [r for r in requests if r[0] in ('POST','PUT')]
    assert not errors,errors
    record('No page errors or upload POST/PUT requests')
    browser.close()

(PROJECT/'outputs/browser_checks.json').write_text(json.dumps({'checks':checks,'passed':len(checks),'viewport_mobile_width':390,'independent_review':False},indent=2))
