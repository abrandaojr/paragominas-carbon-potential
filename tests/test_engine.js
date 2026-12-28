// Accounting rules checked by hand-written arithmetic, without calling the engine for the expected value.
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../codes/frontend/engine.js'), D = path.join(__dirname, '../outputs/site/dist/data');
const m = JSON.parse(fs.readFileSync(D + '/pilot.json')), t = JSON.parse(fs.readFileSync(D + '/counterfactuals.json')), p = E.defaults;
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), a + ' vs ' + b);
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
const s = m.stats, r = E.compute(s, m, p), by = Object.fromEntries([...r.conservation.methods, ...r.restoration.methods].map(x => [x.id, x]));
ok('emission factor', () => near(r.conservation.ef, s.biomass_open_t_ha * .47 * 1.221 * 44 / 12 - 16.1 * .47 * 44 / 12));
ok('VM0048 order of deductions', () => { const U = (133.9 - 88.7) / 2 / (s.biomass_open_t_ha * .47), b = r.conservation.base, a = b * .47 * (1 - U * .4307 / 1.6449); near(by.vm0048.net, a - b * .47 * .43 - a * .2); });
ok('M002 leaves nothing at a 90% market factor and something at 10%', () => { assert.equal(by.m002.net, 0); assert(E.compute(s, m, { ...p, market: 10 }).conservation.methods[1].net > 0); });
ok('VM0047, Equation 32', () => { const g = r.restoration.gross, k = g * .9 * (1 - m.natural_regrowth[0].share); near(by.vm0047.net, k - r.restoration.leak - k * .2); });
ok('Gold Standard, Equation 1 and 20% buffer', () => near(by.gold.net, (r.restoration.gross - r.restoration.leak) * .8));
ok('methods in one family give different results', () => assert.equal(new Set(['vm0047', 'gold', 'isometric'].map(k => Math.round(by[k].net))).size, 3));
ok('certified and marketable volumes stay empty', () => { assert.equal(r.certified_units, null); assert.equal(r.marketable_units, null); });
ok('sales equal units times price', () => near(by.gold.money.sales, by.gold.net * p.rPrice));
ok('break-even price gives zero net present value', () => { for (const x of [by.vm0048, by.vm0047, by.gold]) { const k = x.id === 'vm0048' ? 'cPrice' : 'rPrice', q = E.compute(s, m, { ...p, [k]: x.money.breakEven }), y = [...q.conservation.methods, ...q.restoration.methods].find(z => z.id === x.id); assert(Math.abs(y.money.npv) < 1); } });
ok('volumes never go below zero', () => { const z = E.compute(s, m, { ...p, grazing: 100, displaced: 100 }); for (const x of [...z.conservation.methods, ...z.restoration.methods]) assert(x.net >= 0); });
ok('PRODES and Global Forest Watch change the clearing rate', () => assert(E.compute(s, m, { ...p, source: 'gfw' }).conservation.rate > r.conservation.rate));
ok('direction of each assumption', () => { const f = q => E.compute(s, m, { ...p, ...q }); assert(f({ effect: 60 }).conservation.methods[0].net > by.vm0048.net); assert(f({ displaced: 50 }).conservation.methods[0].net < by.vm0048.net); assert(f({ growth: 1.8 }).restoration.methods[0].net > by.vm0047.net); assert(f({ grazing: 20 }).restoration.methods[0].net < by.vm0047.net); });
ok('invalid values are rejected', () => { for (const q of [{ effect: 101 }, { cYears: 0 }, { growth: -1 }, { rPrice: '' }, { source: 'x' }, { rYears: 21 }, { plant: NaN }]) assert.throws(() => E.compute(s, m, { ...p, ...q })); });
ok('empty area gives no credits and no crash', () => { const z = E.compute({ ...s, forest_open_ha: 0, candidate_open_ha: 0, risk_share_open: 0, biomass_open_t_ha: 0 }, m, p); for (const x of [...z.conservation.methods, ...z.restoration.methods]) { assert.equal(x.net, 0); assert.equal(x.maturity, 'Insufficient evidence'); assert.equal(x.money.breakEven, null); assert.equal(x.money.cost, 0); } });
ok('simulation is repeatable and ordered', () => { assert.deepEqual(E.simulate(s, m, p), E.simulate(s, m, p)); for (const x of Object.values(by)) assert(x.range.p5 <= x.range.p50 && x.range.p50 <= x.range.p95); });
ok('synthetic control rebuilds a known mix', () => { const d = t.cells.slice(0, 80).map(c => c.s.slice(0, 12)), y = d[3].map((v, i) => .6 * v + .4 * d[40][i]), w = E.synthetic(y, d, 3000), fit = y.map((_, i) => w.reduce((a, x, j) => a + x * d[j][i], 0)); near(w.reduce((a, b) => a + b, 0), 1, 1e-9); assert(Math.sqrt(y.reduce((a, v, i) => a + (v - fit[i]) ** 2, 0)) < .02); });
ok('risk shares add to the whole municipality', () => { let a = 0; m.risk_bins_pixels.forEach((c, i) => a += c * m.risk_pixel_share[i + 1]); near(a, 1, .02); });
const P = E.plans(s, m, p), all = P[P.length - 1].methods[0], best = E.options(s, m, p)[0];
ok('protecting every hectare gives the full-area VM0048 result', () => { near(all.net, by.vm0048.net, .002); near(all.money.npv, by.vm0048.money.npv, .002); });
ok('best plan by hand: volume, costs and net present value', () => {
  let px = 0, sh = 0; for (let i = 21; px * .09 < best.ha - .05; i--) { px += s.risk_bins_open[i]; sh += s.risk_bins_open[i] * m.risk_pixel_share[i]; }
  const q = m.quantity.prodes, ef = r.conservation.ef, base = q.mean_ha_yr * q.share_on_ten_year_forest * sh * 6 * ef, av = base * .47, U = (133.9 - 88.7) / 2 / (s.biomass_open_t_ha * .47), kept = av * (1 - U * .4307 / 1.6449), net = kept * .8 - av * .43;
  near(best.net, net, 1e-4); const a = (1 - 1.1 ** -6) / .1, up = 333.07 / 229.59, cost = 27500 * up + 5250 + Math.min(150000, 10000 + .25 * best.ha) + (30000 * up + 5000) / 1.1 ** 5 + (20000 * up + 5000) / 1.1 ** 6 + (6.96 * best.ha + 750) * a; near(best.money.npv, net / 6 * a * (5.66 - .23) - cost, 1e-3);
});
const band = E.band(s, m, p, 'vm0048', best.ha);
ok('ranges repeat, stay ordered and hold nine of ten cases around the middle estimate', () => {
  assert.deepStrictEqual(band, E.band(s, m, p, 'vm0048', best.ha));
  for (const o of E.options(s, m, p)) { const q = E.band(s, m, p, o.id, o.ha); for (const k of ['npv', 'net', 'breakEven', 'part']) assert(q[k].p5 <= q[k].p50 && q[k].p50 <= q[k].p95, o.id + k); assert(q.npv.p5 <= o.money.npv && o.money.npv <= q.npv.p95, o.id); assert(q.gain >= 0 && q.gain <= 1); }
});
ok('a fixed price narrows the range', () => { const q = E.band(s, m, { ...p, fixed: ['cPrice'] }, 'vm0048', best.ha); assert(q.npv.p95 - q.npv.p5 < band.npv.p95 - band.npv.p5); });
ok('a small area carries the measured local error and gets a wider range', () => { const z = { ...s, pixels: 5000 / .09 }, q = E.band(z, m, p, 'vm0048', best.ha); assert.equal(E.local(s, m).length, 1); assert.equal(E.local(z, m).length, 41); assert(q.rate.p95 / q.rate.p50 > band.rate.p95 / band.rate.p50); });
ok('old costs are in 2026 dollars', () => { near(E.AUDIT.validation, 27500 * 333.07 / 229.59); near(p.protect, 4.5 * 333.07 / 215.30, .001); });
ok('clearing shares match the test on unseen years, not the fitted scores', () => {
  const N = m.risk_bins_pixels, sh = N.map((c, i) => c * m.risk_pixel_share[i + 1]), sum = sh.reduce((a, b) => a + b, 0);
  near(sh.slice(17).reduce((a, b) => a + b, 0) / sum, m.risk_test.test.ai_model.share_of_clearing_in_top_tenth, .01);
  for (const w of m.risk_pixel_share_draws) for (let i = 2; i < 22; i++) assert(w[i] >= w[i - 1] * .99);
});
ok('value of knowing: never above knowing everything, and repeatable', () => { const w = E.worth(s, m, p, best.ha), z = E.worth(s, m, p, best.ha); assert.deepStrictEqual(w, z); for (const v of Object.values(w.each)) assert(v >= 0 && v <= w.all); assert(w.all > 0); });
ok('a project can fail: about 8 in 44 cases prevent no clearing', () => assert(band.none >= 8 / 44 - .03));
const X = E.mix(s, m, p, 'vm0048', best.ha), cell = (x, k) => X.rows.find(r => r.k === k).steps[x].mean;
ok('choices simulation: repeatable, every case counted, ranked by the money it moves', () => {
  assert.deepStrictEqual(X, E.mix(s, m, p, 'vm0048', best.ha)); assert.equal(X.cases, 10000); assert.equal(X.rows.length, 5);
  for (let i = 1; i < 5; i++) assert(X.rows[i - 1].swing >= X.rows[i].swing);
  for (const r of X.rows) { assert.equal(r.steps.length, 5); near(r.steps.reduce((a, q) => a + q.mean, 0) / 5, X.mean, .05); for (const q of r.steps) assert(q.p5 <= q.p50 && q.p50 <= q.p95); }
});
ok('choices move money the right way: price up, displacement, reserve and shared sales down', () => { assert(cell(4, 'cPrice') > cell(0, 'cPrice')); for (const k of ['displaced', 'buffer', 'share']) assert(cell(4, k) < cell(0, k), k); });
ok('choices simulation also covers new forest', () => { const o = E.options(s, m, p).find(x => x.k === 'r'), z = E.mix(s, m, p, o.id, o.ha); assert.equal(z.rows.length, 5); assert(z.rows.every(r => r.steps.every(q => Number.isFinite(q.mean)))); });
ok('sharing sales costs exactly that share', () => { const a = E.money('c', 'vm0048', 1000, 500, p), b = E.money('c', 'vm0048', 1000, 500, { ...p, share: 30 }); near(b.cost - a.cost, .3 * a.sales, 1e-9); assert(b.breakEven > a.breakEven); });
const far = { primary: true, area_ha: 20000, forest_ha: 15000, regrow_ha: 2000, annual: new Array(26).fill(50), bins_ha: [1000, 2000, 3000, 4000, 5000], early: [.08, .04, .01, .004, .001], late: [.06, .03, .02, .002, .001], clearing: .8, farms: .7, wildfire: .1, cause: 3, biomass: 200, biomass_sd: .2, lon: 25, lat: 0, pixels: 20000 / .09 };
ok('land outside the case: rate by hand, cut to the government record, and African growth', () => {
  const w = E.place(far, m), r2 = E.compute(w.stats, w.meta, w.params), hand = far.bins_ha.reduce((a, h, i) => a + h * (far.early[i] + far.late[i]) / 2, 0) * .8 * .52;
  near(r2.conservation.rate, hand, 1e-6); near(w.params.growth, 2.9 * .47, 1e-3); near(w.stats.candidate_open_ha, 1400, 1e-9);
  const o = E.options(w.stats, w.meta, w.params)[0], q = E.band(w.stats, w.meta, w.params, o.id, o.ha); assert(q.npv.p5 < q.npv.p95); assert(E.place({ ...far, primary: false }, m).meta.map_fit[1] < .52);
});
console.log(n + ' engine checks passed');
