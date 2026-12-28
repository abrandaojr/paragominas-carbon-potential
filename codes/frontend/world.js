/* Measures any area in the tropics from the public Hansen tree cover maps, 30 m, 2000-2025. The browser asks the
   source server only for the map rows it needs. A local risk model comes from the same maps: how fast forest near
   recent clearing was lost, against forest far from it. */
const HANSEN = 'https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/Hansen_GFC-2025-v1.13_';
const N = 40000, STEP = 0.00025, RING = 5, EDGE = [4, 11, 34, 101], CLASSES = 5;   // distance classes end near 120 m, 330 m, 1 km and 3 km
const HEAD = 218, COUNTS = 218, OFFSETS = 160218;                                  // every tile has one row per strip and this layout
let world = null;
const tell = text => postMessage({ type: 'progress', text });
async function bytes(url, a, b) {
  let r; for (let k = 0; k < 3; k++) { try { r = await fetch(url, { headers: { Range: `bytes=${a}-${b}` } }); if (r.status === 206) break; } catch (e) { r = null; } }
  if (r && r.status === 404) return null;
  if (!r || r.status !== 206) throw Error('The satellite maps did not load. Check the connection and try again.');
  return new Uint8Array(await r.arrayBuffer());
}
/* LZW as written in TIFF files: codes of 9 to 12 bits, most significant bit first */
function lzw(src, out, at) {
  const prefix = lzw.p || (lzw.p = new Uint16Array(4097)), suffix = lzw.s || (lzw.s = new Uint8Array(4097)), size = lzw.n || (lzw.n = new Uint16Array(4097));
  let next = 258, width = 9, old = -1, bits = 0, have = 0, i = 0, w = at; const end = at + N;
  for (let k = 0; k < 256; k++) { suffix[k] = k; size[k] = 1; }
  const put = c => { let n = size[c], p = w + n; w = p; while (n--) { p--; if (p < end) out[p] = suffix[c]; c = prefix[c]; } return out[w - size[c] >= at ? w : at]; };
  const first = c => { while (size[c] > 1) c = prefix[c]; return suffix[c]; };
  while (w < end) {
    while (have < width) { if (i >= src.length) return; bits = (bits << 8 | src[i++]) >>> 0; have += 8; }
    const code = bits >>> (have - width) & (1 << width) - 1; have -= width; bits &= (1 << have) - 1;
    if (code === 257) return;
    if (code === 256) { next = 258; width = 9; old = -1; continue; }
    if (old < 0) { put(code); old = code; continue; }
    prefix[next] = old; size[next] = size[old] + 1; suffix[next] = code < next ? first(code) : first(old); next++;
    put(code); old = code;
    if (next + 1 >= 1 << width && width < 12) width++;
  }
}
const tileName = (row, col) => { const lat = 90 - row * 10, lon = col * 10 - 180; return `${String(Math.abs(lat)).padStart(2, '0')}${lat < 0 ? 'S' : 'N'}_${String(Math.abs(lon)).padStart(3, '0')}${lon < 0 ? 'W' : 'E'}.tif`; };
/* Rows r0..r1 and columns c0..c1 of the whole world grid */
async function windowOf(layer, r0, r1, c0, c1, onRow) {
  const H = r1 - r0 + 1, W = c1 - c0 + 1, out = new Uint8Array(W * H), jobs = [];
  for (let tr = Math.floor(r0 / N); tr <= Math.floor(r1 / N); tr++) for (let tc = Math.floor(c0 / N); tc <= Math.floor(c1 / N); tc++) jobs.push([tr, tc]);
  for (const [tr, tc] of jobs) {
    const url = HANSEN + layer + '_' + tileName(tr, tc), a = Math.max(r0, tr * N) - tr * N, b = Math.min(r1, tr * N + N - 1) - tr * N;
    const head = await bytes(url, 0, HEAD - 1); if (!head) continue;                                // open sea has no tile
    const v = new DataView(head.buffer); if (v.getUint32(4, true) !== 8 || v.getUint32(8 + 2 + 5 * 12 + 8, true) !== OFFSETS) throw Error('The satellite map format changed. Report this on GitHub.');
    const [cb, ob] = await Promise.all([bytes(url, COUNTS + a * 4, COUNTS + b * 4 + 3), bytes(url, OFFSETS + a * 4, OFFSETS + b * 4 + 3)]);
    const n = new Uint32Array(cb.buffer), o = new Uint32Array(ob.buffer), line = new Uint8Array(N), PART = 160;
    const x0 = Math.max(c0, tc * N), x1 = Math.min(c1, tc * N + N - 1), parts = []; for (let k = 0; k < n.length; k += PART) parts.push(k);
    const work = async () => { for (let k; (k = parts.shift()) !== undefined;) {
      const last = Math.min(n.length, k + PART) - 1, d = await bytes(url, o[k], o[last] + n[last] - 1);
      for (let j = k; j <= last; j++) { line.fill(0); lzw(d.subarray(o[j] - o[k], o[j] - o[k] + n[j]), line, 0); out.set(line.subarray(x0 - tc * N, x1 - tc * N + 1), (a + j + tr * N - r0) * W + x0 - c0); }
      onRow(last - k + 1);
    } };
    await Promise.all([work(), work(), work(), work()]);
  }
  return out;
}
/* Distance to the nearest marked cell, in cells, two passes, capped at 200 */
function distance(mark, W, H) {
  const d = new Float32Array(W * H), F = 1.4142; for (let i = 0; i < d.length; i++) d[i] = mark(i) ? 0 : 200;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - W] + 1); if (x) v = Math.min(v, d[i - W - 1] + F); if (x < W - 1) v = Math.min(v, d[i - W + 1] + F); } d[i] = v; }
  for (let y = H - 1, i = d.length - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) { let v = d[i]; if (x < W - 1) v = Math.min(v, d[i + 1] + 1); if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + F); if (x) v = Math.min(v, d[i + W - 1] + F); } d[i] = v; }
  return d;
}
const classOf = d => { let k = 0; while (k < EDGE.length && d > EDGE[k]) k++; return k; };           // 0 is nearest to clearing
const spans = (polys, y) => { const s = polys.flatMap(p => spansAt(p, y)).sort((a, b) => a[0] - b[0]), m = []; for (const q of s) { const l = m[m.length - 1]; if (l && q[0] <= l[1]) l[1] = Math.max(l[1], q[1]); else m.push(q.slice()); } return m; };
async function coarse(lat, lon) {                                                                    // 0.1 degree summary made by codes/build_world.py
  if (!world) { const r = await fetch('data/world.bin.gz'); if (!r.ok) throw Error('The world summary did not load. Check the connection and try again.'); let a = new Uint8Array(await r.arrayBuffer()); if (a[0] === 31 && a[1] === 139) a = new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); world = a; }
  const W = 3600, H = 600, i = Math.min(H - 1, Math.floor((30 - lat) * 10)) * W + Math.min(W - 1, Math.floor((lon + 180) * 10)), at = k => world[k * W * H + i];
  return { biomass: at(0) * 2, biomass_sd: at(1) / 100, cause: at(2), clearing: at(3) / 200, farms: at(4) / 200, wildfire: at(5) / 200 };
}
/* Humid tropical primary forest in 2001, one bit per 0.001 degree, made by codes/build_primary.py */
let tiles = null;
async function primaryOf(r0, r1, c0, c1) {
  if (!tiles) { const r = await fetch('data/primary/tiles.json'); if (!r.ok) throw Error('The primary forest map did not load. Check the connection and try again.'); tiles = await r.json(); }
  const W = c1 - c0 + 1, H = r1 - r0 + 1, out = new Uint8Array(W * H); let any = 0;
  for (let tr = Math.floor(r0 / N); tr <= Math.floor(r1 / N); tr++) for (let tc = Math.floor(c0 / N); tc <= Math.floor(c1 / N); tc++) {
    const n = tileName(tr, tc).replace('.tif', ''); if (!tiles.includes(n)) continue;
    const r = await fetch('data/primary/' + n + '.bin.gz'); if (!r.ok) throw Error('The primary forest map did not load. Check the connection and try again.');
    let a = new Uint8Array(await r.arrayBuffer()); if (a[0] === 31 && a[1] === 139) a = new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    for (let y = Math.max(r0, tr * N); y <= Math.min(r1, tr * N + N - 1); y++) for (let x = Math.max(c0, tc * N); x <= Math.min(c1, tc * N + N - 1); x++) { const k = ((y - tr * N) >> 2) * 10000 + ((x - tc * N) >> 2); if (a[k >> 3] >> (7 - (k & 7)) & 1) { out[(y - r0) * W + x - c0] = 1; any++; } }
  }
  return { out, any };
}
async function measure(polys) {
  let w = 180, e = -180, s = 90, n = -90; for (const p of polys) for (const r of p) for (const [x, y] of r) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  const lat = (n + s) / 2, f = lat * Math.PI / 180, ky = 111.132954 - .559822 * Math.cos(2 * f) + .001175 * Math.cos(4 * f), kx = 111.41284 * Math.cos(f) - .0935 * Math.cos(3 * f) + .000118 * Math.cos(5 * f);
  const row = y => Math.floor((90 - y) / STEP), col = x => Math.floor((x + 180) / STEP), dy = RING / ky, dx = RING / kx;
  const r0 = row(n + dy), r1 = row(s - dy), c0 = Math.max(0, col(w - dx)), c1 = Math.min(1439999, col(e + dx)), W = c1 - c0 + 1, H = r1 - r0 + 1, PX = STEP * ky * STEP * kx * 100;
  let done = 0; const step = k => { done += k; tell(`Reading satellite maps, ${Math.min(99, Math.round(done / H / 2 * 100))}%`); }; tell('Reading satellite maps, 0%');
  const [cover, loss, here, old] = await Promise.all([windowOf('treecover2000', r0, r1, c0, c1, step), windowOf('lossyear', r0, r1, c0, c1, step), coarse(lat, (w + e) / 2), primaryOf(r0, r1, c0, c1)]);
  tell('Measuring the area');
  const inside = new Uint8Array(W * H); let pixels = 0;
  for (let y = 0; y < H; y++) for (const [a, b] of spans(polys, 90 - (r0 + y + .5) * STEP)) for (let x = Math.max(0, Math.ceil((a + 180) / STEP - .5) - c0), z = Math.min(W - 1, Math.floor((b + 180) / STEP - .5) - c0); x <= z; x++) { inside[y * W + x] = 1; }
  /* Where the primary forest map has data, only that forest counts: loss in planted or young trees is not clearing of old forest */
  let trees = 0; for (let i = 0; i < cover.length; i++) if (cover[i] >= 30) trees++; const primary = old.any > trees * .005;
  const forest = i => cover[i] >= 30 && (!primary || old.out[i] === 1), annual = new Array(26).fill(0); let standing = 0, regrow = 0;
  for (let i = 0; i < inside.length; i++) if (inside[i]) { pixels++; if (forest(i)) { if (!loss[i]) standing++; else { annual[loss[i]]++; if (loss[i] <= 15) regrow++; } } }
  /* Yearly loss by distance to earlier clearing, measured twice: 2016-2020 after 2011-2015, and 2021-2025 after 2016-2020 */
  const test = (from, to, a, b) => { const d = distance(i => forest(i) && loss[i] >= from && loss[i] <= to, W, H), n = Array(CLASSES).fill(0), k = Array(CLASSES).fill(0); let own = 0, lost = 0; for (let i = 0; i < d.length; i++) if (forest(i) && (!loss[i] || loss[i] >= a)) { const c = classOf(d[i]), hit = loss[i] >= a && loss[i] <= b; n[c]++; if (hit) k[c]++; if (inside[i]) { own++; if (hit) lost++; } } return { rate: n.map((q, c) => q ? k[c] / q / 5 : 0), n, own: own ? lost / own / 5 : 0 }; };
  const early = test(11, 15, 16, 20), late = test(16, 20, 21, 25), now = distance(i => forest(i) && loss[i] >= 21, W, H), bins = Array(CLASSES).fill(0), risk = new Uint8Array(W * H);
  for (let i = 0; i < now.length; i++) if (forest(i) && !loss[i]) { const c = classOf(now[i]); risk[i] = c + 1; if (inside[i]) bins[c]++; }
  const ring = [0, 0]; for (let i = 0; i < loss.length; i++) if (!inside[i] && forest(i)) { if (!loss[i] || loss[i] >= 16) ring[0]++; if (loss[i] >= 16) ring[1]++; }
  /* Picture for the map: risk class, and loss by period */
  const k = Math.max(1, Math.ceil(Math.max(W, H) / 1400)), pw = Math.floor(W / k), ph = Math.floor(H / k), pr = new Uint8Array(pw * ph), pl = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const i = (y * k + (k >> 1)) * W + x * k + (k >> 1); pr[y * pw + x] = risk[i]; pl[y * pw + x] = !forest(i) ? 0 : !loss[i] ? 1 : loss[i] <= 15 ? 2 : loss[i] <= 20 ? 3 : 4; }
  const h = v => v * PX;
  return { primary, pixels: h(pixels) / .09, area_ha: h(pixels), forest_ha: h(standing), regrow_ha: h(regrow), annual: annual.map(h), bins_ha: bins.map(h), early: early.rate, late: late.rate, own_rate: [early.own, late.own], ring_rate: ring[0] ? ring[1] / ring[0] / 10 : 0, ...here, lat, lon: (w + e) / 2,
    picture: { w: pw, h: ph, risk: pr, loss: pl, bounds: [[90 - (r0 + ph * k) * STEP, c0 * STEP - 180], [90 - r0 * STEP, (c0 + pw * k) * STEP - 180]] } };
}
