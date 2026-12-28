// Accounting rules checked by hand-written arithmetic, without calling the engine for the expected value.
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../codes/frontend/engine.js'), D = path.join(__dirname, '../outputs/site/dist/data');
const m = JSON.parse(fs.readFileSync(D + '/pilot.json')), t = JSON.parse(fs.readFileSync(D + '/counterfactuals.json')), p = E.defaults;
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), a + ' vs ' + b);
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
const s = m.stats, r = E.compute(s, m, p), by = Object.fromEntries([...r.conservation.methods, ...r.restoration.methods].map(x => [x.id, x]));
ok('emission factor', () => near(r.conservation.ef, s.biomass_open_t_ha * .47 * 1.221 * 44 / 12 - 16.1 * .47 * 44 / 12));
ok('VM0048 order of deductions', () => { const U = (133.9 - 88.7) / 2 / (s.biomass_open_t_ha * .47), b = r.conservation.base, a = b * .47 * (1 - U * .4307 / 1.6449); near(by.vm0048.net, a - b * .2 - a * .2); });
ok('M002 leaves nothing at a 90% market factor and something at 10%', () => { assert.equal(by.m002.net, 0); assert(E.compute(s, m, { ...p, market: 10 }).conservation.methods[1].net > 0); });
ok('VM0047, Equation 32', () => { const g = r.restoration.gross, k = g * .9 * (1 - m.natural_regrowth[0].share); near(by.vm0047.net, k - r.restoration.leak - k * .2); });
ok('Gold Standard, Equation 1 and 20% buffer', () => near(by.gold.net, (r.restoration.gross - r.restoration.leak) * .8));
ok('methods in one family give different results', () => assert.equal(new Set(['vm0047', 'gold', 'isometric'].map(k => Math.round(by[k].net))).size, 3));
ok('certified and marketable volumes stay empty', () => { assert.equal(r.certified_units, null); assert.equal(r.marketable_units, null); });
ok('sales equal units times price', () => near(by.gold.money.sales, by.gold.net * p.rPrice));
ok('break-even price gives zero net present value', () => { for (const x of [by.vm0048, by.vm0047, by.gold]) { const k = x.id === 'vm0048' ? 'cPrice' : 'rPrice', q = E.compute(s, m, { ...p, [k]: x.money.breakEven }), y = [...q.conservation.methods, ...q.restoration.methods].find(z => z.id === x.id); assert(Math.abs(y.money.npv) < 1); } });
ok('volumes never go below zero', () => { const z = E.compute(s, m, { ...p, grazing: 100, displaced: 100 }); for (const x of [...z.conservation.methods, ...z.restoration.methods]) assert(x.net >= 0); });
ok('PRODES and Global Forest Watch change the clearing rate', () => assert(E.compute(s, m, { ...p, source: 'gfw' }).conservation.rate > r.conservation.rate));
ok('direction of each assumption', () => { const f = q => E.compute(s, m, { ...p, ...q }); assert(f({ effect: 60 }).conservation.methods[0].net > by.vm0048.net); assert(f({ displaced: 30 }).conservation.methods[0].net < by.vm0048.net); assert(f({ growth: 1.8 }).restoration.methods[0].net > by.vm0047.net); assert(f({ grazing: 20 }).restoration.methods[0].net < by.vm0047.net); });
ok('invalid values are rejected', () => { for (const q of [{ effect: 101 }, { cYears: 0 }, { growth: -1 }, { rPrice: '' }, { source: 'x' }, { rYears: 21 }, { plant: NaN }]) assert.throws(() => E.compute(s, m, { ...p, ...q })); });
ok('empty area gives no credits and no crash', () => { const z = E.compute({ ...s, forest_open_ha: 0, candidate_open_ha: 0, risk_share_open: 0, biomass_open_t_ha: 0 }, m, p); for (const x of [...z.conservation.methods, ...z.restoration.methods]) { assert.equal(x.net, 0); assert.equal(x.maturity, 'Insufficient evidence'); assert.equal(x.money.breakEven, null); assert.equal(x.money.cost, 0); } });
ok('simulation is repeatable and ordered', () => { assert.deepEqual(E.simulate(s, m, p), E.simulate(s, m, p)); for (const x of Object.values(by)) assert(x.range.p5 <= x.range.p50 && x.range.p50 <= x.range.p95); });
ok('synthetic control rebuilds a known mix', () => { const d = t.cells.slice(0, 80).map(c => c.s.slice(0, 12)), y = d[3].map((v, i) => .6 * v + .4 * d[40][i]), w = E.synthetic(y, d, 3000), fit = y.map((_, i) => w.reduce((a, x, j) => a + x * d[j][i], 0)); near(w.reduce((a, b) => a + b, 0), 1, 1e-9); assert(Math.sqrt(y.reduce((a, v, i) => a + (v - fit[i]) ** 2, 0)) < .02); });
ok('risk shares add to the whole municipality', () => { let a = 0; m.risk_bins_pixels.forEach((c, i) => a += c * m.risk_pixel_share[i + 1]); near(a, 1, .02); });
const P = E.plans(s, m, p), all = P[P.length - 1].methods[0], best = E.options(s, m, p)[0];
ok('protecting every hectare gives the full-area VM0048 result', () => { near(all.net, by.vm0048.net, .002); near(all.money.npv, by.vm0048.money.npv, .002); });
ok('best plan by hand: volume, costs and net present value', () => {
  let px = 0, sh = 0; for (let i = 21; px * .09 < best.ha - .05; i--) { px += s.risk_bins_open[i]; sh += s.risk_bins_open[i] * m.risk_pixel_share[i]; }
  const q = m.quantity.prodes, ef = r.conservation.ef, base = q.mean_ha_yr * q.share_on_ten_year_forest * sh * 6 * ef, av = base * .47, U = (133.9 - 88.7) / 2 / (s.biomass_open_t_ha * .47), kept = av * (1 - U * .4307 / 1.6449), net = kept * .8 - base * .2;
  near(best.net, net, 1e-4); const a = (1 - 1.1 ** -6) / .1, cost = 27500 + 5250 + Math.min(150000, 10000 + .25 * best.ha) + 35000 / 1.1 ** 5 + 25000 / 1.1 ** 6 + (4.5 * best.ha + 750) * a; near(best.money.npv, net / 6 * a * (5.66 - .23) - cost, 1e-3);
});
ok('simulated odds repeat and stay between 0 and 1', () => { const a = E.odds(s, m, p, best.ha), b = E.odds(s, m, p, best.ha); assert.deepStrictEqual(a, b); assert(a.gain > 0 && a.gain < 1 && a.p5 < a.p50 && a.p50 < a.p95); });
console.log(n + ' engine checks passed');
