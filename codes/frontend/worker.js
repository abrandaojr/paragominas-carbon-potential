/* Reads the 30 m grids once, on the first area analysis, and clips them to the polygons sent by the page. */
importScripts('vendor/proj4.js', 'world.js' + (self.location ? self.location.search : ''));
let meta, project, grids = null;
const NAMES = { land: 'land cover', prodes: 'PRODES clearing', gfw: 'tree cover loss', flags: 'land designations', risk: 'clearing risk', biomass: 'forest biomass', strata: 'matching groups', overlap: 'source agreement' };
async function binary(name, size) {
  const r = await fetch('data/' + name + '.bin.gz');
  if (!r.ok) throw Error('The ' + NAMES[name] + ' layer did not load. Check the connection and try again.');
  let a = new Uint8Array(await r.arrayBuffer());
  if (a[0] === 31 && a[1] === 139) a = new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (a.length !== size) throw Error('The ' + NAMES[name] + ' layer is incomplete.');
  return a;
}
async function load() {
  if (grids) return;
  const g = meta.grid, full = g.width * g.height, out = {}; let done = 0;
  await Promise.all(Object.keys(NAMES).map(async n => {
    out[n] = await binary(n, n === 'biomass' ? g.biomass_width * g.biomass_height : full);
    postMessage({ type: 'progress', text: 'Loading map data, ' + (++done) + ' of 8 layers' });
  }));
  grids = out;
}
function spansAt(rings, y) {
  const xs = [];
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
  }
  xs.sort((a, b) => a - b); const s = []; for (let i = 0; i + 1 < xs.length; i += 2) s.push([xs[i], xs[i + 1]]); return s;
}
function summarize(polygons, cellSize) {
  const g = meta.grid, { land, prodes, gfw, flags, risk, biomass, strata, overlap } = grids, PX = .09;
  const c = new Array(10).fill(0), pd = new Array(26).fill(0), gf = new Array(26).fill(0), ff = Array(6).fill(0), cf = Array(6).fill(0), ag = Array(11).fill(0), af = Array(6).fill(0), ab = Array(18).fill(0);
  const sn = Array(193).fill(0), sk = Array(193).fill(0), cells = new Set(), rb = Array(22).fill(0), share = meta.risk_pixel_share;
  let pixels = 0, both = 0, wp = 0, wg = 0, gonly = 0, g16 = 0, fo = 0, co = 0, rs = 0, bs = 0, bn = 0, auth = 0, resid = 0, miss = 0, b08 = 0;
  const polys = polygons.map(p => p.map(r => r.map(q => project.forward([q[0], q[1]]))));
  let lo = Infinity, hi = -Infinity; for (const p of polys) for (const r of p) for (const q of r) { if (q[1] < lo) lo = q[1]; if (q[1] > hi) hi = q[1]; }
  const r0 = Math.max(0, Math.ceil((g.top - hi) / 30 - .5)), r1 = Math.min(g.height - 1, Math.floor((g.top - lo) / 30 - .5));
  for (let row = r0; row <= r1; row++) {
    const y = g.top - (row + .5) * 30, spans = polys.flatMap(p => spansAt(p, y)).sort((a, b) => a[0] - b[0]), merged = [];
    for (const s of spans) { const last = merged[merged.length - 1]; if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]); else merged.push(s.slice()); }
    let next = 0;
    for (const [a, b] of merged) {
      const start = Math.max(next, Math.ceil((a - g.left) / 30 - .5)), end = Math.min(g.width - 1, Math.floor((b - g.left) / 30 - .5));
      for (let col = start; col <= end; col++) {
        const i = row * g.width + col, v = land[i]; if (!v) continue;
        pixels++; c[v]++;
        const P = prodes[i], G = gfw[i], F = flags[i], ip = P >= 16 && P <= 25, ig = G >= 16 && G <= 25;
        if (P && P <= 25) pd[P]++; if (G && G <= 25) gf[G]++; if (G === 255) miss++;
        if (ip) { wp++; if (F & 64) auth++; } if (ig) wg++; if (ip && ig) both++; if (ig && !ip && (v === 1 || v === 2)) gonly++; if (overlap[i] === 7 && G === 16) g16++;
        if (overlap[i]) ag[overlap[i]]++;
        if (F & 128) resid++;
        for (let k = 0; k < 6; k++) if (F & (1 << k)) { af[k]++; if (v === 1) ff[k]++; if (v === 3) cf[k]++; }
        if (v === 1 || (P >= 8 && P <= 25)) { b08++; if (P >= 8 && P <= 25) ab[P - 8]++; cells.add(Math.floor(row / cellSize) * 1000 + Math.floor(col / cellSize)); }
        const t = strata[i]; if (t) { sn[t]++; if (P >= 20 && P <= 25) sk[t]++; }
        if (v === 1 && !(F & 7)) { fo++; rb[risk[i]]++; rs += share[risk[i]]; const q = biomass[Math.floor(row / 3) * g.biomass_width + Math.floor(col / 3)]; if (q) { bs += q * 2; bn++; } }
        if (v === 3 && !(F & 39)) co++;
      }
      next = Math.max(next, end + 1);
    }
  }
  const annual = {}; for (let y = 2001; y <= 2025; y++) annual[y] = { prodes_ha: y >= 2008 ? pd[y - 2000] * PX : null, gfw_ha: gf[y - 2000] * PX };
  const h = a => a.map(x => x * PX);
  return { land_ha: h(c), annual, overlap_ha: { prodes: wp * PX, gfw: wg * PX, both: both * PX, gfw_only_still_forest: gonly * PX, gfw_only_2016_still_forest: g16 * PX }, agreement_ha: h(ag), forest_flags_ha: h(ff), candidate_flags_ha: h(cf), flags_ha: h(af),
    forest_open_ha: fo * PX, candidate_open_ha: co * PX, risk_share_open: rs, risk_bins_open: rb, biomass_open_t_ha: bn ? bs / bn : 0, authorized_clearing_ha: auth * PX, residual_ha: resid * PX, gfw_missing_ha: miss * PX, pixels,
    forest_2008_ha: b08 * PX, annual_base: h(ab), strata_n: sn, strata_k: sk, cells: [...cells] };
}
onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') { meta = data.meta; project = proj4('EPSG:4326', meta.grid.proj4); postMessage({ type: 'ready' }); }
    if (data.type === 'world') postMessage({ type: 'world', request: data.request, stats: await measure(data.polygons) });
    if (data.type === 'analyze') { await load(); postMessage({ type: 'analysis', request: data.request, stats: summarize(data.polygons, data.cellSize) }); }
  } catch (e) { postMessage({ type: 'error', request: data.request, message: e.message }); }
};
