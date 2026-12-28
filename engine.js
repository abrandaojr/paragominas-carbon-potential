/* CarbonWorth AI accounting. Pure functions: the browser, the tests and the exports use the same code. */
(function (root) {
  'use strict';
  const CO2 = 44 / 12, CF = 0.47, ROOT = 0.221, PASTURE = 16.1 * 0.47 * CO2;
  const T90 = 1.6449, T67 = 0.4307, Z40 = 0.2533;
  const FIELD = { burned: 88.7, logged: 133.9 };            // Mg C/ha, plots in Paragominas
  const FEES = { listing: 1500, registration: 3750, verification: 5000, account: 750, levy: 0.23, padaBase: 10000, padaHa: 0.25, padaCap: 150000 };
  /* Older costs in 2026 dollars: US consumer price index (BLS series CUUR0000SA0), yearly averages, 2026 through November. */
  const CPI = { 2008: 215.30, 2012: 229.59, 2026: 333.07 }, now = (v, y) => v * CPI[2026] / CPI[y];
  const AUDIT = { validation: now(27500, 2012), first: now(30000, 2012), later: now(20000, 2012) };
  const defaults = {
    source: 'prodes', cYears: 6, effect: 47, displaced: 43, market: 90, buffer: 20,
    rYears: 20, enrolled: 25, growth: 1.3, grazing: 10,
    cPrice: 5.66, rPrice: 18.14, protect: 6.96, plant: 608, discount: 10, share: 0
  };
  const limits = {
    cYears: [1, 10], effect: [0, 100], displaced: [0, 100], market: [10, 100], buffer: [0, 60],
    rYears: [5, 20], enrolled: [0, 100], growth: [0, 6], grazing: [0, 100],
    cPrice: [0, 500], rPrice: [0, 500], protect: [0, 500], plant: [0, 20000], discount: [0, 40], share: [0, 90]
  };
  const ranges = { effect: [24, 47, 68], displaced: [0, 43, 53], growth: [0.8, 1.3, 1.8], grazing: [0, 10, 25], market: [70, 90], cPrice: [3.56, 5.66, 7.75], rPrice: [12.8, 18.14, 23.47], protect: [4.5, 6.96, 9.42], plant: [191, 608, 1024] };

  function validate(p) {
    if (!['prodes', 'gfw'].includes(p.source)) throw Error('Choose PRODES or Global Forest Watch as the source.');
    for (const k in limits) {
      const v = Number(p[k]), [a, b] = limits[k];
      if (p[k] === '' || p[k] === null || !Number.isFinite(v) || v < a || v > b) throw Error('Enter a value from ' + a + ' to ' + b + ' for "' + (labels[k] || k) + '".');
    }
  }
  const labels = {
    cYears: 'Conservation period', effect: 'Clearing the project prevents', displaced: 'Prevented clearing that moves elsewhere', market: 'Market leakage factor', buffer: 'Buffer pool share',
    rYears: 'Restoration period', enrolled: 'Candidate pasture enrolled', growth: 'Forest regrowth', grazing: 'Grazing that moves and clears forest',
    cPrice: 'Conservation credit price', rPrice: 'Restoration credit price', protect: 'Protection cost', plant: 'Restoration cost', discount: 'Discount rate', share: 'Sales shared with communities'
  };
  const density = agb => agb * CF * (1 + ROOT) * CO2;       // tCO2e per hectare, above and below ground
  const uncertainty = (agb, m) => m && m.biomass_error ? m.biomass_error * 100 : (FIELD.logged - FIELD.burned) / 2 / (agb * CF) * 100;

  function conservation(s, m, p, o = {}) {
    const q = m.quantity[p.source], level = o.quantity || 'mean_ha_yr', agb = (s.biomass_open_t_ha || 0) * (o.biomass || 1);
    const allocated = q[level] * (o.mult || 1) * q.share_on_ten_year_forest * s.risk_share_open;
    const rate = o.rate !== undefined ? o.rate : allocated;
    const ha = Math.min(s.forest_open_ha, rate * p.cYears), ef = Math.max(0, density(agb) - PASTURE);
    const base = ha * ef, avoided = base * p.effect / 100, U = agb ? uncertainty(agb, m) : 0;
    const df = U > 10 ? U / 100 * T67 / T90 : 0;
    const kept = avoided * (1 - df), leakV = avoided * p.displaced / 100, bufV = kept * p.buffer / 100;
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

  function restoration(s, m, p, o = {}) {
    const ha = s.candidate_open_ha * p.enrolled / 100, perHa = p.growth * (1 + ROOT) * CO2, gross = ha * perHa * p.rYears;
    const pb = o.natural !== undefined ? o.natural : m.natural_regrowth[0].share, stock = density(m.stats.biomass_open_t_ha * (o.biomass || 1)), leak = ha * p.grazing / 100 * stock;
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
    const kept = 1 - (p.share || 0) / 100, sales = net * price, shared = area > 0 ? sales * (1 - kept) : 0, cost = area > 0 ? fieldTotal + fixed + levy * net + shared : 0;
    return { sales, fieldCost: area > 0 ? fieldTotal : 0, programCost: area > 0 ? fixed + levy * net : 0, cost, balance: sales - cost,
      npv: area > 0 ? pvUnits * (price * kept - levy) - pvCost : 0, breakEven: pvUnits > 0 ? (pvCost / pvUnits + levy) / kept : null };
  }

  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function tri(u, a, c, b) { if (b <= a) return c; const f = (c - a) / (b - a); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); }
  /* Ranges move with the user's central value and keep the published spread. */
  function span(k, v) { const [a, c, b] = ranges[k]; return [Math.max(0, v - (c - a)), v, Math.min(limits[k][1], v + (b - c))]; }
  const FAIL = 8 / 44;
  const cons = id => id === 'vm0048' || id === 'm002';
  const at = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];
  const three = a => { if (!a.length) a = [0]; a.sort((x, y) => x - y); return { p5: at(a, .05), p50: at(a, .5), p95: at(a, .95) }; };
  /* Clearing share of the riskiest `area` hectares, for one set of shares by risk bin */
  function shareOf(s, w, area) { let left = area / .09, sh = 0; for (let i = s.risk_bins_open.length - 1; i > 0 && left > .5; i--) { const k = Math.min(left, s.risk_bins_open[i]); sh += k * w[i]; left -= k; } return sh; }
  /* Observed over expected clearing in test blocks close in size to the area; 1 for the whole municipality */
  function local(s, m) {
    if (s.pixels > m.stats.pixels * .5) return [1];
    const km = Math.sqrt(s.pixels * .0009); return m.risk_local_error.reduce((a, b) => Math.abs(Math.log(b.km / km)) < Math.abs(Math.log(a.km / km)) ? b : a).ratio;
  }
  /* One simulated case. The same seed serves every plan, so plans face the same futures. */
  function drawer(s, m, p, area) {
    const r = rng(20261228), q = m.quantity[p.source], c0 = m.stats.biomass_open_t_ha * CF, loc = local(s, m), regrown = m.natural_regrowth.map(b => b.share);
    const shares = (s.risk_bins_open ? m.risk_pixel_share_draws : []).map(w => shareOf(s, w, area));
    return () => {
      const d = { ...p }; for (const k of ['effect', 'displaced', 'growth', 'grazing', 'cPrice', 'rPrice', 'protect', 'plant']) { const u = r(); d[k] = (p.fixed || []).includes(k) ? p[k] : tri(u, ...(k === 'growth' && m.growth_range && p[k] === m.growth_range[1] ? m.growth_range : span(k, p[k]))); }
      /* 8 of 44 evaluated projects did not reduce clearing; the others are scaled so the average stays the same */
      if (r() < FAIL) d.effect = 0; else d.effect = Math.min(100, d.effect / (1 - FAIL));
      const u = r(); if (p.market === 90) d.market = u < .5 ? 70 : 90;
      const ha = tri(r(), ...q.forecast_ha_yr), sh = shares.length ? shares[Math.floor(r() * shares.length)] : (r(), s.risk_share_open), near = loc[Math.floor(r() * loc.length)];
      return { d, rate: ha * q.share_on_ten_year_forest * sh * near * (m.map_fit ? tri(r(), ...m.map_fit) / m.map_fit[1] : 1), biomass: m.biomass_error ? tri(r(), 1 - m.biomass_error, 1, 1 + m.biomass_error) : tri(r(), FIELD.burned / c0, 1, FIELD.logged / c0), natural: Math.min(...regrown) + r() * (Math.max(...regrown) - Math.min(...regrown)) };
    };
  }
  /* Range of credits, dollars and break-even price for one plan. Nine of ten cases fall between p5 and p95. */
  function band(s, m, p, id, area, n = 2000, keep = false) {
    const next = drawer(s, m, p, area), more = { rate: [], ef: [], base: [], perHa: [] }, cut = [], net = [], npv = [], be = [], part = [], st = cons(id) ? { ...s, forest_open_ha: area } : s;
    for (let i = 0; i < n; i++) {
      const { d, rate, biomass, natural } = next(), all = cons(id) ? conservation(st, m, d, { rate, biomass }) : restoration(s, m, d, { biomass, natural }), x = all.methods.find(y => y.id === id), $ = money(cons(id) ? 'c' : 'r', id, x.net, area, d);
      for (const k in more) if (all[k] !== undefined) more[k].push(all[k]);
      if (x.gross > 0) x.steps.forEach(([, v], j) => (cut[j] = cut[j] || []).push(v / x.gross));
      net.push(x.net); npv.push($.npv); be.push($.breakEven === null ? Infinity : $.breakEven); if (x.gross > 0) part.push(x.net / x.gross);
    }
    const none = net.filter(x => x <= 0).length / n, gain = npv.filter(x => x > 0).length / n;
    return { ...(keep ? { all: npv, mean: mean(npv) } : {}), net: three(net), npv: three(npv), breakEven: three(be), part: three(part), none, gain, cases: n, steps: cut.map(three), ...Object.fromEntries(Object.entries(more).filter(([, v]) => v.length).map(([k, v]) => [k, three(v)])) };
  }
  /* Choices a project makes by degree, not by yes or no. `levels` for the area run from the riskiest forest outward. */
  function choices(s, m, p, id, area) {
    const c = cons(id), price = c ? 'cPrice' : 'rPrice', move = c ? 'displaced' : 'grazing', near = (a, v) => a.reduce((x, y) => Math.abs(y - v) < Math.abs(x - v) ? y : x);
    let levels; if (c) { const a = plans(s, m, p).map(o => o.ha), i = a.indexOf(near(a, area)), from = Math.max(0, Math.min(i - 2, a.length - 5)); levels = a.slice(from, from + 5); } else levels = [.05, .1, .25, .4, .5].map(k => k * s.candidate_open_ha);
    return [{ k: 'area', levels, now: near(levels, area) }, { k: price, lo: ranges[price][0], hi: ranges[price][2], now: p[price] }, { k: move, lo: ranges[move][0], hi: ranges[move][2], now: p[move] }, { k: 'buffer', lo: 12, hi: 60, now: p.buffer }, { k: 'share', lo: 0, hi: 50, now: p.share || 0 }];
  }
  /* Monte Carlo over choices and unknowns together. Every case draws each choice evenly over its range and each unknown from
     its evidence. The average money left in five steps of one choice shows how much that choice matters. */
  function mix(s, m, p, id, area, n = 10000) {
    const c = cons(id), list = choices(s, m, p, id, area), r = rng(20270101), sets = list[0].levels.map(a => ({ a, next: drawer(s, m, p, a) })), rows = list.map(x => ({ ...x, cells: Array.from({ length: x.levels ? x.levels.length : 5 }, () => []) })), all = [];
    for (let i = 0; i < n; i++) {
      const at_ = list.map(() => r()), g = Math.min(sets.length - 1, Math.floor(at_[0] * sets.length)), { d, rate, biomass, natural } = sets[g].next(), a = sets[g].a;
      list.forEach((x, k) => { if (k) d[x.k] = x.lo + (x.hi - x.lo) * at_[k]; });
      const x = (c ? conservation({ ...s, forest_open_ha: a }, m, d, { rate, biomass }) : restoration({ ...s, candidate_open_ha: a, }, m, { ...d, enrolled: 100 }, { biomass, natural })).methods.find(y => y.id === id), v = money(c ? 'c' : 'r', id, x.net, a, d).npv;
      all.push(v); rows.forEach((x, k) => x.cells[k ? Math.min(4, Math.floor(at_[k] * 5)) : g].push(v));
    }
    const out = rows.map(({ cells, ...x }) => { const steps = cells.map((v, i) => ({ value: x.levels ? x.levels[i] : x.lo + (x.hi - x.lo) * (i + .5) / 5, mean: v.length ? mean(v) : 0, gain: v.length ? v.filter(q => q > 0).length / v.length : 0, ...three(v) })), w = steps.map(q => q.mean); return { ...x, steps, swing: Math.max(...w) - Math.min(...w) }; });
    return { cases: n, gain: all.filter(v => v > 0).length / n, mean: mean(all), npv: three(all), rows: out.sort((a, b) => b.swing - a.swing) };
  }
  /* What is worth finding out first. For each unknown: how much better the go or no-go choice pays, on average, once that
     unknown is known (expected value of partial perfect information). A random input measures the noise and is subtracted. */
  function worth(s, m, p, area, n = 12000, bins = 20) {
    const next = drawer(s, m, p, area), st = { ...s, forest_open_ha: area }, npv = [], x = { effect: [], displaced: [], clearing: [], carbon: [], price: [], cost: [], noise: [] }, r = rng(7);
    for (let i = 0; i < n; i++) {
      const { d, rate, biomass } = next(), y = conservation(st, m, d, { rate, biomass }).methods[0];
      npv.push(money('c', 'vm0048', y.net, area, d).npv); x.effect.push(d.effect + r() * 1e-6); x.displaced.push(d.displaced); x.clearing.push(rate + r() * 1e-9); x.carbon.push(biomass); x.price.push(d.cPrice); x.cost.push(d.protect); x.noise.push(r());
    }
    const go = a => a.reduce((t, v) => t + Math.max(0, v), 0) / a.length, now = Math.max(0, mean(npv)), out = {};
    for (const k in x) {
      const o = npv.map((_, i) => i).sort((a, b) => x[k][a] - x[k][b]), c = [];
      for (let b = 0; b < bins; b++) c.push(mean(o.slice(Math.round(b * n / bins), Math.round((b + 1) * n / bins)).map(i => npv[i])));
      out[k] = go(c) - now;
    }
    const base = out.noise; delete out.noise; for (const k in out) out[k] = Math.max(0, out[k] - base);
    return { each: out, all: go(npv) - now, mean: mean(npv) };
  }
  function simulate(s, m, p, n = 2000) {
    const rHa = s.candidate_open_ha * p.enrolled / 100, out = {};
    for (const id of ['vm0048', 'm002', 'vm0047', 'gold', 'isometric']) out[id] = band(s, m, p, id, cons(id) ? s.forest_open_ha : rHa, n);
    return out;
  }

  function tornado(s, m, p, id) {
    const find = (d, o) => (['vm0048', 'm002'].includes(id) ? conservation(s, m, d, o) : restoration(s, m, d)).methods.find(x => x.id === id).net, rows = [];
    const add = (k, text) => { const [a, , b] = span(k, p[k]); rows.push({ text, low: find({ ...p, [k]: a }), high: find({ ...p, [k]: b }), from: a, to: b }); };
    if (id === 'vm0048') {
      add('effect', 'Clearing the project prevents'); add('displaced', 'Prevented clearing that moves elsewhere');
      const q = m.quantity[p.source]; rows.push({ text: 'Municipal clearing rate', low: find(p, { mult: q.forecast_ha_yr[0] / q.mean_ha_yr }), high: find(p, { mult: q.forecast_ha_yr[2] / q.mean_ha_yr }), from: q.forecast_ha_yr[0], to: q.forecast_ha_yr[2] });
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
    c.methods = c.methods.map(x => ({ ...x, range: { ...sim[x.id].net, zero: sim[x.id].none }, sim: sim[x.id], money: money('c', x.id, x.net, s.forest_open_ha, p), maturity: maturity('c', s) }));
    r.methods = r.methods.map(x => ({ ...x, range: { ...sim[x.id].net, zero: sim[x.id].none }, sim: sim[x.id], money: money('r', x.id, x.net, r.ha, p), maturity: x.id === 'isometric' && maturity('r', s) !== 'Insufficient evidence' ? 'Exploratory scenario' : maturity('r', s) }));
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
  /* Yearly growth of young tropical forest by continent, metric tons of biomass per hectare (Requena Suarez and others, 2019).
     Start: the lowest median among the main lowland zones. Range: from the lowest 95% limit to the highest median. */
  const GROWTH = { Americas: [2.0, 3.1, 5.0], Africa: [1.5, 2.9, 3.5], Asia: [0.5, 2.1, 2.4] };
  const continent = lon => lon < -30 ? 'Americas' : lon < 60 ? 'Africa' : 'Asia';
  /* Turns the measurements of world.js into the same inputs the Paragominas case uses. Classes run from the slowest to the
     fastest yearly loss. Only the share of loss caused by clearing counts; wildfire, logging and storms do not. */
  /* Clearing PRODES mapped over clearing this method gives, for 13 squares of Paragominas, 2016-2025 (codes/world_check.py).
     Low: median square. Middle: all squares together. High: nine in ten squares fall below. Without the primary forest map
     the total was 0.33, because loss in planted and young trees also counts. */
  const FIT = { primary: [.2, .52, .92], other: [.1, .33, .92] };
  function place(w, base) {
    const PX = .09, k = w.bins_ha.map((v, i) => ({ ha: v, e: w.early[i] * w.clearing, l: w.late[i] * w.clearing, zone: i })).sort((a, b) => a.e + a.l - b.e - b.l), bins = Array(22).fill(0), low = Array(22).fill(0), mid = Array(22).fill(0), high = Array(22).fill(0);
    k.forEach((c, i) => { bins[i + 1] = c.ha / PX; mid[i + 1] = (c.e + c.l) / 2 * PX; low[i + 1] = c.e * PX; high[i + 1] = c.l * PX; });
    const past = base.fire.starts.map(x => x.ratio), zone = continent(w.lon), g = GROWTH[zone].map(x => x * CF), fit = w.primary ? FIT.primary : FIT.other;
    const stats = { ...w, land_ha: [0, w.forest_ha, 0, w.regrow_ha, 0, 0, Math.max(0, w.area_ha - w.forest_ha - w.regrow_ha), 0, 0, 0], forest_open_ha: w.forest_ha, candidate_open_ha: w.regrow_ha * w.farms, biomass_open_t_ha: w.biomass,
      risk_bins_open: bins, risk_share_open: bins.reduce((a, n, i) => a + n * mid[i], 0), annual: Object.fromEntries(w.annual.map((v, i) => [2000 + i, { prodes_ha: null, gfw_ha: v }]).slice(1)), zones: k };
    const meta = { ...base, stats: { ...base.stats, biomass_open_t_ha: w.biomass }, biomass_error: Math.min(.6, w.biomass_sd * T90), growth_range: g, continent: zone,
      quantity: { prodes: { mean_ha_yr: 1, low_ha_yr: Math.min(...past), high_ha_yr: Math.max(1, ...past, 1.26), forecast_ha_yr: [Math.min(...past), 1, 1.26], share_on_ten_year_forest: fit[1] } }, map_fit: fit,
      risk_pixel_share: mid, risk_pixel_share_draws: [low, mid, high], fate_of_clearing_2016_2022: { 15: w.farms } };
    return { stats, meta, params: { ...defaults, growth: +g[1].toFixed(4) } };
  }
  const api = { choices, mix, place, worth, plans, options, band, now, local, shareOf, defaults, limits, ranges, labels, validate, compute, conservation, restoration, money, simulate, tornado, counterfactuals, synthetic, density, uncertainty, span, FEES, AUDIT, FIELD, PASTURE };
  root.CarbonWorth = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
