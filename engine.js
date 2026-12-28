/* CarbonWorth AI accounting. Pure functions: the browser, the tests and the exports use the same code. */
(function (root) {
  'use strict';
  const CO2 = 44 / 12, CF = 0.47, ROOT = 0.221, PASTURE = 16.1 * 0.47 * CO2;
  const T90 = 1.6449, T67 = 0.4307, Z40 = 0.2533;
  const FIELD = { burned: 88.7, logged: 133.9 };            // Mg C/ha, plots in Paragominas
  const FEES = { listing: 1500, registration: 3750, verification: 5000, account: 750, levy: 0.23, padaBase: 10000, padaHa: 0.25, padaCap: 150000 };
  const AUDIT = { validation: 27500, first: 30000, later: 20000 };
  const defaults = {
    source: 'prodes', cYears: 6, effect: 47, displaced: 20, market: 90, buffer: 20,
    rYears: 20, enrolled: 25, growth: 1.3, grazing: 10,
    cPrice: 5.66, rPrice: 18.14, protect: 4.5, plant: 608, discount: 10
  };
  const limits = {
    cYears: [1, 10], effect: [0, 100], displaced: [0, 100], market: [10, 100], buffer: [0, 60],
    rYears: [5, 20], enrolled: [0, 100], growth: [0, 6], grazing: [0, 100],
    cPrice: [0, 500], rPrice: [0, 500], protect: [0, 500], plant: [0, 20000], discount: [0, 40]
  };
  const ranges = { effect: [24, 47, 68], displaced: [0, 20, 40], growth: [0.8, 1.3, 1.8], grazing: [0, 10, 25], market: [70, 90], cPrice: [3.56, 5.66, 7.75], rPrice: [12.8, 18.14, 23.47] };

  function validate(p) {
    if (!['prodes', 'gfw'].includes(p.source)) throw Error('Choose PRODES or Global Forest Watch as the source.');
    for (const k in limits) {
      const v = Number(p[k]), [a, b] = limits[k];
      if (p[k] === '' || p[k] === null || !Number.isFinite(v) || v < a || v > b) throw Error('Enter a value from ' + a + ' to ' + b + ' for "' + (labels[k] || k) + '".');
    }
  }
  const labels = {
    cYears: 'Conservation period', effect: 'Clearing the project prevents', displaced: 'Clearing that moves elsewhere', market: 'Market leakage factor', buffer: 'Buffer pool share',
    rYears: 'Restoration period', enrolled: 'Candidate pasture enrolled', growth: 'Forest regrowth', grazing: 'Grazing that moves and clears forest',
    cPrice: 'Conservation credit price', rPrice: 'Restoration credit price', protect: 'Protection cost', plant: 'Restoration cost', discount: 'Discount rate'
  };
  const density = agb => agb * CF * (1 + ROOT) * CO2;       // tCO2e per hectare, above and below ground
  const uncertainty = agb => (FIELD.logged - FIELD.burned) / 2 / (agb * CF) * 100;

  function conservation(s, m, p, o = {}) {
    const q = m.quantity[p.source], level = o.quantity || 'mean_ha_yr', agb = (s.biomass_open_t_ha || 0) * (o.biomass || 1);
    const allocated = q[level] * q.share_on_ten_year_forest * s.risk_share_open;
    const rate = o.rate !== undefined ? o.rate : allocated;
    const ha = Math.min(s.forest_open_ha, rate * p.cYears), ef = Math.max(0, density(agb) - PASTURE);
    const base = ha * ef, avoided = base * p.effect / 100, U = agb ? uncertainty(agb) : 0;
    const df = U > 10 ? U / 100 * T67 / T90 : 0;
    const kept = avoided * (1 - df), leakV = base * p.displaced / 100, bufV = kept * p.buffer / 100;
    const f = m.fate_of_clearing_2016_2022, known = [15, 20, 21, 30, 39, 41].reduce((a, k) => a + (f[k] || 0), 0);
    const mk = known * p.market / 100 + (1 - known), leakM = avoided * 0.10, marketM = avoided * mk;
    const left = avoided - leakM - marketM, un = Math.max(0, left) * U / 100 / T90 * Z40, buf = Math.max(0, left - un) * 0.20;
    return {
      rate, ha, ef, base, avoided, uncertainty: U, known, marketShare: mk,
      methods: [
        { id: 'vm0048', gross: avoided, net: Math.max(0, kept - leakV - bufV), raw: kept - leakV - bufV,
          steps: [['Uncertainty in carbon stocks', avoided - kept], ['Clearing moved elsewhere', leakV], ['Buffer pool', bufV]] },
        { id: 'm002', gross: avoided, net: Math.max(0, left - un - buf), raw: left - un - buf,
          steps: [['Clearing moved elsewhere, fixed 10%', leakM], ['Market leakage', marketM], ['Uncertainty, 40th percentile', un], ['Buffer pool, fixed 20%', buf]] }
      ]
    };
  }

  function restoration(s, m, p) {
    const ha = s.candidate_open_ha * p.enrolled / 100, perHa = p.growth * (1 + ROOT) * CO2, gross = ha * perHa * p.rYears;
    const pb = m.natural_regrowth[0].share, stock = density(m.stats.biomass_open_t_ha), leak = ha * p.grazing / 100 * stock;
    const vA = gross * 0.10, vB = gross * 0.90 * pb, vk = gross - vA - vB, vBuf = vk * p.buffer / 100;
    const gBuf = Math.max(0, gross - leak) * 0.20, iB = gross * pb, iBuf = Math.max(0, gross - iB - leak) * 0.20;
    return {
      ha, perHa, gross, naturalShare: pb, leak,
      methods: [
        { id: 'vm0047', gross, raw: vk - leak - vBuf, steps: [['Uncertainty, 10% minimum before validation', vA], ['Regrowth without the project', vB], ['Clearing caused by moved cattle', leak], ['Buffer pool', vBuf]] },
        { id: 'gold', gross, raw: gross - leak - gBuf, steps: [['Clearing caused by moved cattle, all in year 1', leak], ['Buffer pool, 20%', gBuf]] },
        { id: 'isometric', gross, raw: gross - iB - leak - iBuf, steps: [['Regrowth without the project', iB], ['Clearing caused by moved cattle', leak], ['Buffer pool, flat 20% option', iBuf]] }
      ].map(x => ({ ...x, net: Math.max(0, x.raw) }))
    };
  }

  const annuity = (r, n) => r ? (1 - Math.pow(1 + r, -n)) / r : n;
  function money(kind, id, net, area, p) {
    const years = kind === 'c' ? p.cYears : p.rYears, r = p.discount / 100, a = annuity(r, years), price = kind === 'c' ? p.cPrice : p.rPrice;
    const checks = Math.ceil(years / 5), verra = id.startsWith('vm');
    let field = 0, setup = AUDIT.validation, field0 = 0;
    if (kind === 'c') field = p.protect * area; else field0 = p.plant * area;
    if (verra) setup += FEES.listing + FEES.registration;
    if (id === 'vm0048') setup += Math.min(FEES.padaCap, FEES.padaBase + FEES.padaHa * area);
    let audit = 0, auditPv = 0;
    for (let k = 1; k <= checks; k++) { const c = (k === 1 ? AUDIT.first : AUDIT.later) + (verra ? FEES.verification : 0); audit += c; auditPv += c / Math.pow(1 + r, Math.min(years, k * 5)); }
    const yearly = (verra ? FEES.account : 0), levy = verra ? FEES.levy : 0;
    const fieldTotal = field0 + field * years, fixed = setup + audit + yearly * years;
    const pvCost = setup + auditPv + field0 + (field + yearly) * a, pvUnits = net / years * a;
    const sales = net * price, cost = area > 0 ? fieldTotal + fixed + levy * net : 0;
    return { sales, fieldCost: area > 0 ? fieldTotal : 0, programCost: area > 0 ? fixed + levy * net : 0, cost, balance: sales - cost,
      npv: area > 0 ? pvUnits * (price - levy) - pvCost : 0, breakEven: pvUnits > 0 ? pvCost / pvUnits + levy : null };
  }

  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function tri(u, a, c, b) { if (b <= a) return c; const f = (c - a) / (b - a); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); }
  /* Ranges move with the user's central value and keep the published spread. */
  function span(k, v) { const [a, c, b] = ranges[k]; return [Math.max(0, v - (c - a)), v, Math.min(limits[k][1], v + (b - c))]; }
  function simulate(s, m, p, n = 2000) {
    const r = rng(20261228), out = {}, q = m.quantity[p.source];
    const bl = FIELD.burned / (m.stats.biomass_open_t_ha * CF), bh = FIELD.logged / (m.stats.biomass_open_t_ha * CF);
    for (let i = 0; i < n; i++) {
      const d = { ...p }; for (const k of ['effect', 'displaced', 'growth', 'grazing']) d[k] = tri(r(), ...span(k, p[k]));
      const mult = tri(r(), q.low_ha_yr, q.mean_ha_yr, q.high_ha_yr) / q.mean_ha_yr, base = q.mean_ha_yr * q.share_on_ten_year_forest * s.risk_share_open;
      const c = conservation(s, m, d, { rate: base * mult, biomass: tri(r(), bl, 1, bh) }), t = restoration(s, m, d);
      for (const x of [...c.methods, ...t.methods]) (out[x.id] = out[x.id] || []).push(x.net);
    }
    for (const k in out) { const a = out[k].sort((x, y) => x - y); out[k] = { p5: a[Math.floor(n * .05)], p50: a[n >> 1], p95: a[Math.floor(n * .95)], zero: a.filter(x => x <= 0).length / n }; }
    return out;
  }

  function tornado(s, m, p, id) {
    const find = (d, o) => (['vm0048', 'm002'].includes(id) ? conservation(s, m, d, o) : restoration(s, m, d)).methods.find(x => x.id === id).net, rows = [];
    const add = (k, text) => { const [a, , b] = span(k, p[k]); rows.push({ text, low: find({ ...p, [k]: a }), high: find({ ...p, [k]: b }), from: a, to: b }); };
    if (id === 'vm0048') {
      add('effect', 'Clearing the project prevents'); add('displaced', 'Clearing that moves elsewhere');
      const q = m.quantity[p.source]; rows.push({ text: 'Municipal clearing rate', low: find(p, { quantity: 'low_ha_yr' }), high: find(p, { quantity: 'high_ha_yr' }), from: q.low_ha_yr, to: q.high_ha_yr });
      const c = m.stats.biomass_open_t_ha * CF; rows.push({ text: 'Forest carbon stock', low: find(p, { biomass: FIELD.burned / c }), high: find(p, { biomass: FIELD.logged / c }), from: FIELD.burned, to: FIELD.logged });
    } else { add('growth', 'Forest regrowth'); add('grazing', 'Grazing that moves and clears forest'); }
    return rows.sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low));
  }

  /* Counterfactual methods, same arithmetic as codes/counterfactuals.py. Values in percent of forest cleared per year. */
  function simplex(v) { const u = [...v].sort((a, b) => b - a); let c = 0, t = 0; for (let k = 0; k < u.length; k++) { c += u[k]; if (u[k] + (1 - c) / (k + 1) > 0) t = (1 - c) / (k + 1); } return v.map(x => Math.max(x + t, 0)); }
  function synthetic(pre, donors, steps = 400) {
    const n = donors.length, T = pre.length; let lip = 0, v = Array(T).fill(1);
    for (let it = 0; it < 60; it++) { const x = donors.map(d => { let a = 0; for (let t = 0; t < T; t++) a += d[t] * v[t]; return a; }); const w = Array(T).fill(0); donors.forEach((d, i) => { for (let t = 0; t < T; t++) w[t] += d[t] * x[i]; }); lip = Math.hypot(...w); v = w.map(a => a / (lip || 1)); }
    lip = lip * 1.0001 + 1e-12; let w = Array(n).fill(1 / n), z = w, q = 1;
    for (let it = 0; it < steps; it++) {
      const e = pre.map((y, t) => { let a = -y; for (let i = 0; i < n; i++) a += donors[i][t] * z[i]; return a; });
      const nw = simplex(z.map((x, i) => { let g = 0; for (let t = 0; t < T; t++) g += donors[i][t] * e[t]; return x - g / lip; })), s = (1 + Math.sqrt(1 + 4 * q * q)) / 2;
      z = nw.map((x, i) => x + (q - 1) / s * (x - w[i])); w = nw; q = s;
    }
    return w;
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  function trend(ref, start) { const n = ref.length, y0 = start - n, mx = mean(ref.map((_, i) => y0 + i)), my = mean(ref); let a = 0, b = 0; ref.forEach((v, i) => { a += (y0 + i - mx) * (v - my); b += (y0 + i - mx) ** 2; }); const k = a / b; return mean([0, 1, 2, 3, 4, 5].map(i => Math.max(0, my + k * (start + i - mx)))); }
  function counterfactuals(s, table) {
    const base = s.forest_2008_ha; if (!(base > 0) || !s.strata_n) return null;
    const series = []; for (let y = 2008; y <= 2025; y++) series.push(s.annual_base[y - 2008] / base * 100);
    const touched = new Set(s.cells), donors = table.cells.filter(c => !touched.has(c.id)).map(c => c.s), seen = [];
    const size = s.strata_n.reduce((a, b) => a + b, 0), scale = size * .09 / base; let alloc = 0, match = 0, matched = 0;
    s.strata_n.forEach((n, i) => { if (!n) return; alloc += n * table.pre_rate[i]; const N = table.n[i] - n; if (N > 0) { match += n * (table.k[i] - s.strata_k[i]) / N / 6 * 100; matched += n; } });
    const out = { observed: mean(series.slice(12)), historical_mean: mean(series.slice(2, 12)), linear_trend: trend(series.slice(2, 12), 2020), risk_allocation: size ? alloc / size * scale : 0 };
    if (matched >= size * .9 && matched) out.matched_pixels = match / matched * scale;
    if (donors.length >= 50) {
      const w = synthetic(series.slice(0, 12), donors.map(d => d.slice(0, 12)));
      out.synthetic_control = mean([12, 13, 14, 15, 16, 17].map(t => w.reduce((a, x, i) => a + x * donors[i][t], 0)));
      const dm = t => mean(donors.map(d => d[t])), avg = (a, b) => mean(Array.from({ length: b - a }, (_, i) => dm(a + i)));
      out.difference_in_differences = Math.max(0, mean(series.slice(6, 12)) + avg(12, 18) - avg(6, 12));
    }
    for (const k in out) out[k] = out[k] * base / 100;       // hectares per year
    return { forest: base, donors: donors.length, series, ha_yr: out, seen };
  }

  function maturity(kind, s) {
    if (!s.pixels || s.pixels * .09 < 10) return 'Insufficient evidence';
    if (kind === 'c') return s.forest_open_ha > 0 ? 'Exploratory scenario' : 'Insufficient evidence';
    return s.candidate_open_ha > 0 ? 'Preliminary methodological calculation' : 'Insufficient evidence';
  }
  function compute(s, m, p) {
    validate(p); p = { ...p }; for (const k in limits) p[k] = Number(p[k]);
    const c = conservation(s, m, p), r = restoration(s, m, p), sim = simulate(s, m, p);
    c.methods = c.methods.map(x => ({ ...x, range: sim[x.id], money: money('c', x.id, x.net, s.forest_open_ha, p), maturity: maturity('c', s) }));
    r.methods = r.methods.map(x => ({ ...x, range: sim[x.id], money: money('r', x.id, x.net, r.ha, p), maturity: x.id === 'isometric' && maturity('r', s) !== 'Insufficient evidence' ? 'Exploratory scenario' : maturity('r', s) }));
    return { parameters: p, conservation: c, restoration: r, certified_units: null, marketable_units: null };
  }
  /* Return-seeking plan: protect the forest at highest modeled risk first and stop where the net present value peaks. */
  function plans(s, m, p, factor = 1) {
    const n = s.risk_bins_open, w = m.risk_pixel_share, out = []; let px = 0, share = 0;
    if (!n) return out;
    for (let i = n.length - 1; i >= 0; i--) {
      if (!n[i]) continue; px += n[i]; share += n[i] * w[i] * factor;
      const area = px * .09, c = conservation({ ...s, forest_open_ha: area, risk_share_open: share }, m, p);
      out.push({ ha: area, part: 0, methods: c.methods.map(x => ({ ...x, money: money('c', x.id, x.net, area, p) })) });
    }
    out.forEach(o => { o.part = o.ha / (px * .09); });
    return out;
  }
  /* Best return each rulebook can reach on this land */
  function options(s, m, p, factor = 1) {
    const all = plans(s, m, p, factor), top = k => all.reduce((a, o) => !a || o.methods[k].money.npv > a.methods[k].money.npv ? o : a, null), r = restoration(s, m, p);
    const c = ['vm0048', 'm002'].map((id, k) => { const o = top(k); return o && { ...o.methods[k], k: 'c', ha: o.ha, part: o.part }; }).filter(Boolean);
    return [...c, ...r.methods.map(x => ({ ...x, k: 'r', ha: r.ha, part: p.enrolled / 100, money: money('r', x.id, x.net, r.ha, p) }))];
  }
  /* Share of simulated cases in which a fixed VM0048 plan earns more than it costs; price varies too. */
  function odds(s, m, p, area, n = 2000) {
    const plan = plans(s, m, p).find(o => Math.abs(o.ha - area) < .05); if (!plan) return null;
    const w = m.risk_pixel_share; let left = area / .09, share = 0; for (let i = 21; i >= 0 && left > .5; i--) { share += s.risk_bins_open[i] * w[i]; left -= s.risk_bins_open[i]; }
    const st = { ...s, forest_open_ha: area, risk_share_open: share }, r = rng(20261228), q = m.quantity[p.source], a = [], bl = FIELD.burned / (m.stats.biomass_open_t_ha * CF), bh = FIELD.logged / (m.stats.biomass_open_t_ha * CF);
    for (let i = 0; i < n; i++) {
      const d = { ...p }; for (const k of ['effect', 'displaced', 'cPrice']) d[k] = tri(r(), ...span(k, p[k]));
      const rate = tri(r(), q.low_ha_yr, q.mean_ha_yr, q.high_ha_yr) * q.share_on_ten_year_forest * share, x = conservation(st, m, d, { rate, biomass: tri(r(), bl, 1, bh) }).methods[0];
      a.push(money('c', 'vm0048', x.net, area, d).npv);
    }
    a.sort((x, y) => x - y); return { p5: a[Math.floor(n * .05)], p50: a[n >> 1], p95: a[Math.floor(n * .95)], gain: a.filter(x => x > 0).length / n };
  }
  const api = { plans, options, odds, defaults, limits, ranges, labels, validate, compute, conservation, restoration, money, simulate, tornado, counterfactuals, synthetic, density, uncertainty, span, FEES, AUDIT, FIELD, PASTURE };
  root.CarbonWorth = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
