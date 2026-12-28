'use strict';
const $ = id => document.getElementById(id), E = CarbonWorth, C = Charts, esc = C.esc;
const num = (n, d = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n);
const sig = n => { const a = Math.abs(n); if (a < 1000) return Math.round(n); const k = Math.pow(10, Math.floor(Math.log10(a)) - 2); return Math.round(n / k) * k; };
const short = n => { const a = Math.abs(n); return a >= 1e6 ? num(n / 1e6, a >= 1e7 ? 1 : 2) + ' million' : a >= 1e4 ? num(sig(n)) : num(n, a < 10 && a > 0 ? 1 : 0); };
const area = n => n > 0 && n < 10 ? num(n, 2) : n < 1000 ? num(n, n < 100 ? 1 : 0) : num(sig(n)), ha = n => area(n) + ' hectares';
const usd = (n, d = 0) => (n < 0 ? '−' : '') + 'US$' + num(Math.abs(n), d), two = n => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.abs(n) || 1)) - 1)); return Math.round(n / k) * k; }, usdS = n => (Math.round(n) < 0 ? '−' : '') + 'US$' + short(two(Math.abs(n))), price = n => 'US$' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const pct = (n, d = 1) => num(n * 100, d) + '%';
const GREEN = '#173C34', ORANGE = '#B4500F', SAGE = '#8FAFA5';
/* Ranges. A likely range holds nine of ten simulated cases; a 95% interval comes from resampling 10 km blocks of the map. */
const to = (a, b, f) => f(a) === f(b) ? f(a) : f(a) + ' to ' + f(b), usdR = q => to(q.p5, q.p95, usdS), shortR = q => to(q.p5, q.p95, x => short(two(x))), pctCI = (a, d = 0) => to(a[0] * 100, a[1] * 100, x => num(x, d)) + '%';
const costR = q => Number.isFinite(q.p95) ? to(q.p5, q.p95, price) : Number.isFinite(q.p5) ? `from ${price(q.p5)} to no credits at all` : 'no credits at all', tenths = g => g > 0 && g < .05 ? 'fewer than 1' : g < 1 && g > .95 ? 'more than 9' : num(g * 10);
const seen = new WeakMap();
function band(st, p, x) { if (!seen.has(st)) seen.set(st, new Map()); const c = seen.get(st), k = JSON.stringify([p, x.id, Math.round(x.ha * 100)]); if (!c.has(k)) c.set(k, E.band(st, meta, p, x.id, x.ha)); return c.get(k); }
/* Says what each mark in a picture means, before the reader meets it */
const key = (lead, items = []) => `<p class="key"><b>${lead}</b>${items.map(([k, c, t]) => `<span><i class="k-${k}" style="--c:${c}"></i>${t}</span>`).join('')}</p>`;
/* One line from loss to gain, with zero marked */
const side = x => usdS(Math.abs(x)) + (x < 0 ? ' loss' : ' gain');
function strip(q, v) {
  const a = Math.min(q.p5, 0, v), b = Math.max(q.p95, 0, v), at = x => (x - a) / (b - a || 1) * 100, z = at(0);
  return `<div class="strip" role="img" aria-label="Likely range ${usdR(q)}, base estimate ${usdS(v)}"><i style="left:${at(q.p5)}%;width:${Math.max(0, Math.min(z, at(q.p95)) - at(q.p5))}%;background:${ORANGE}"></i><i style="left:${Math.max(z, at(q.p5))}%;width:${Math.max(0, at(q.p95) - Math.max(z, at(q.p5)))}%;background:#1F8D49"></i><u style="left:${z}%"></u><s style="left:${at(v)}%"></s><p><span>${side(q.p5)}</span><span>${side(q.p95)}</span></p></div>`;
}
const METHODS = {
  vm0048: { name: 'Verra VM0048 with module VMD0055', version: 'VM0048 v1.0; VMD0055 v1.1 and v1.2 (active since December 9, 2026)', unit: 'Verified Carbon Units (VCUs)', ccp: 'VM0048 v1.0 is approved under the Core Carbon Principles. VMD0055 v1.2 is still under assessment.',
    why: 'Uses the stock uncertainty discount, ex ante leakage and buffer order in VMD0055. The clearing rate comes from the CarbonWorth risk model, not from Verra.', gap: 'Verra allocates the official clearing rate to each project after a paid request. Without that number, this stays an exploratory scenario.', url: 'https://verra.org/methodologies-main/vmd0055-jurisdictional-data-table/' },
  m002: { name: 'Equitable Earth M002', version: 'v1.1, November 25, 2026', unit: 'Equitable Carbon Units (ECUs)', ccp: 'Version 1.1 is approved under the Core Carbon Principles.',
    why: 'Uses the 10% leakage deduction, the market leakage classes in Appendix A, the 40th percentile rule and the 20% buffer.', gap: 'The program sets the baseline and the commodity risk class. Avoided forest degradation, which M002 can credit, is not measured here.', url: 'https://docs.eq-earth.com/m002-methodology-for-terrestrial-forest-conservation-v1.1.pdf' },
  vm0047: { name: 'Verra VM0047', version: 'v1.1, area-based approach', unit: 'Verified Carbon Units (VCUs)', ccp: 'Versions 1.0 and 1.1 are approved under the Core Carbon Principles.',
    why: 'Follows the ex ante estimate in Section 8.7: modeled growth, a performance benchmark for regrowth without the project, leakage and a 10% minimum uncertainty deduction.', gap: 'A project needs matched control plots, field plots and the leakage module VMD0054.', url: 'https://verra.org/methodologies/vm0047-afforestation-reforestation-and-revegetation-v1-1/' },
  gold: { name: 'Gold Standard Afforestation/Reforestation', version: 'v2.1', unit: 'Gold Standard Verified Emission Reductions (GSVERs)', ccp: 'Assessment under the Core Carbon Principles is in progress.',
    why: 'Follows Equation 1: removals minus existing biomass, minus all leakage in year 1. The program then holds 20% in its buffer.', gap: 'The crediting period runs 30 to 50 years, so 20 years is a partial view. Land cleared in the last 10 years needs a case review.', url: 'https://globalgoals.goldstandard.org/standards/403_V2.1_LUF_AR-Methodology-GHGs-emission-reduction-and-Sequestration-Methodology.pdf' },
  isometric: { name: 'Isometric Reforestation', version: 'v1.2, with v1.1 approved under the Core Carbon Principles', unit: 'Isometric credits', ccp: 'Version 1.1 is approved. Version 1.2 is under assessment.',
    why: 'Deducts regrowth measured on comparable pasture, leakage and the flat 20% buffer option.', gap: 'The protocol asks for a project-specific uncertainty analysis. No number is applied here, so the volume may be too high.', url: 'https://registry.isometric.com/protocol/reforestation/1.2' }
};
const BASE = { historical_mean: ['Historical average', '2010–2019 average carried forward, as in earlier project baselines'], linear_trend: ['Linear trend', '2010–2019 trend extended'], risk_allocation: ['Risk allocation', 'Clearing rates of 2014–2019 by risk group, the logic behind VM0048'], matched_pixels: ['Matched pixels', 'Clearing on similar forest elsewhere in the municipality'], synthetic_control: ['Synthetic control', 'Weighted mix of other areas with the same clearing history'], difference_in_differences: ['Difference in differences', 'Past clearing plus the change seen elsewhere'] };
const LAYERS = {
  simple: { t: 'What is on the land in 2025', k: [[1, 'Forest 10 years or older'], [2, 'Young or damaged forest'], [3, 'Old pasture that was once forest']], x: 'No color: farms, towns, water and other land' },
  land: { t: 'Land cover in 2025', k: [[1, 'Forest standing at least 10 years'], [2, 'Younger or recently disturbed forest'], [3, 'Pasture cleared at least 10 years ago'], [4, 'Pasture with recent forest'], [5, 'Pasture, no forest record'], [6, 'Crops and other uses'], [7, 'Other native vegetation'], [8, 'Water']] },
  prodes: { t: 'Clearing mapped by PRODES', k: [[1, '2008–2013'], [2, '2014–2019'], [3, '2020–2025']] }, gfw: { t: 'Tree cover loss, Global Forest Watch', k: [[1, '2001–2007'], [2, '2008–2015'], [3, '2016'], [4, '2017–2025']] },
  overlap: { t: 'Where the sources agree, 2016–2025', k: [[1, 'Both, dates within one year'], [2, 'Both, dates further apart'], [3, 'PRODES only'], [4, 'Global Forest Watch only, cleared before 2016'], [5, 'Global Forest Watch only, still forest in 2025'], [6, 'Global Forest Watch only, other causes']] },
  risk: { t: 'Where forest is most likely to be cleared next (model, after 2025)', k: [[1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Very high']] },
  screens: { t: 'Areas that need a rights or legal check', k: [[5, 'Conservation unit'], [4, 'Indigenous land'], [1, 'Rural settlement'], [2, 'Undesignated public forest'], [3, 'Federal embargo']] }
};
let meta, stats, result, table = null, params = { ...E.defaults }, story, layer = 'simple', map, outline, picked, image, worker, request = 0, geometry = null, name = 'Paragominas', upload = null, cf = null, libs = null;
const whole = () => geometry === null, total = () => stats.land_ha.reduce((a, b) => a + b, 0);
const say = (t, bad = false) => { $('status').textContent = t; $('status').classList.toggle('error', bad); };
const width = () => Math.max(290, Math.min(720, $('deep').clientWidth - 2 || 340));

const everyMethod = () => [...result.conservation.methods.map(x => ({ ...x, k: 'c' })), ...result.restoration.methods.map(x => ({ ...x, k: 'r' }))];
/* Best plan for the land, in today's dollars after the costs counted here */
const bestOf = (st, p) => E.options(st, meta, p).filter(x => x.net > 0).sort((a, b) => b.money.npv - a.money.npv)[0];
const planText = b => b.k === 'c' ? `protect ${ha(b.ha)} of forest at the highest risk` : `grow forest back on ${ha(b.ha)} of old pasture`;
function verdict() {
  const b = bestOf(stats, params);
  return !b ? ['No return', 'The public maps leave no credits to sell here.'] : b.money.npv > 0 ? [usdS(b.money.npv), `Base estimate for the best plan: ${planText(b)} under ${RULES[b.id][0]}.`] : band(stats, params, b).npv.p95 <= 0 ? ['No return', 'No plan pays on this land. Audits and fees cost more than the credits would earn, even in the best likely case.'] : ['No return', `The best plan loses ${usdS(-b.money.npv)} at the base estimate. A credit costs ${price(b.money.breakEven)} and sells for ${price(params[b.k + 'Price'])}.`];
}
const trio = a => '<div class="trio">' + a.map(([v, t]) => `<div><strong>${v}</strong><span>${t}</span></div>`).join('') + '</div>';
const fig = (svg, cap) => `<figure>${svg}<figcaption>${cap}</figcaption></figure>`;
const COLORS = () => meta.colors.land;

const drive = key('The longer the bar, the more that assumption matters.', [['bar', '#D9A679', 'Credits from the lowest to the highest value'], ['mark2', '#173C34', 'Current value']]);
/* Technical detail, closed until the reader opens it */
const DEEP = {
  land() {
    const l = stats.land_ha, c = COLORS(), t = total(), f = stats.forest_flags_ha, d = stats.candidate_flags_ha, labels = ['Conservation unit', 'Indigenous land', 'Quilombola territory (Afro-Brazilian community land)', 'Rural settlement', 'Undesignated public forest', 'Federal environmental embargo'];
    return `<h2>${t ? pct((l[1] + l[2]) / t, 0) : '0%'} of the area is forest, and ${pct(t ? l[1] / t : 0, 0)} meets a ten-year forest test</h2>
    ${fig(C.share(width(), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => ({ v: l[i], c: c[i] || '#C9CCCA', t: ['', 'Forest standing at least 10 years', 'Younger or recently disturbed forest', 'Pasture cleared at least 10 years ago', 'Pasture with forest in the last 10 years', 'Pasture with no forest record', 'Crops and other uses', 'Other native vegetation', 'Water', 'No data'][i] })), t || 1, area), `Hectares in 2025. ${ha(t)} counted on a 30 m grid. MapBiomas Collection 11, 1985–2025, and PRODES, 2008–2025. These are counts of map cells. No field sample covers this municipality, so no error range can be given.`)}
    <p>Conservation methods credit forest that has stood for at least 10 years. Restoration methods exclude land cleared recently, so that nobody clears forest to sell its regrowth. Native grassland, savanna and wetland stay out of the restoration count.</p>
    <h3>Land designations that change who decides</h3>
    <div class="scroll"><table class="stack"><thead><tr><th>Designation</th><th class="n">Ten-year forest (hectares)</th><th class="n">Candidate pasture (hectares)</th></tr></thead><tbody>${labels.map((x, i) => `<tr><th scope="row">${x}</th><td class="n" data-h="Ten-year forest, hectares">${area(f[i])}</td><td class="n" data-h="Candidate pasture, hectares">${area(d[i])}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">Categories can overlap. Conservation, Indigenous and quilombola land is left out of the carbon volumes: a project there starts with the consent of the people or agency in charge. Embargoed land is also left out of restoration. Private registrations and carbon rights are not checked.</p>`;
  },
  change() {
    const o = stats.overlap_ha, g = stats.agreement_ha, either = o.prodes + o.gfw - o.both, w = width(), a = stats.annual, t = meta.source_timing, c = meta.colors.overlap, top = Math.max(...g, 1e-9);
    const row = ([v, k, title, why]) => `<li><div class="why"><b>${title}</b><strong>${area(v)}</strong></div><div class="track"><i style="width:${v / top * 100}%;background:${c[k]}"></i></div><p>${why}</p></li>`;
    const list = r => '<ul class="causes">' + r.filter(x => x[0] > 0).map(row).join('') + '</ul>';
    const po = o.prodes - o.both, go_ = o.gfw - o.both;
    return `<h2>${either > 0 ? `PRODES and Global Forest Watch agree on ${pct(o.both / either, 0)} of the loss that either one maps` : 'Neither source maps forest loss here since 2016'}</h2>
    ${trio([[area(o.both), 'hectares mapped by both, 2016–2025'], [area(po), 'hectares only in PRODES'], [area(go_), 'hectares only in Global Forest Watch']])}
    <div class="actions">${[['overlap', 'Map where they agree'], ['prodes', 'Map PRODES'], ['gfw', 'Map Global Forest Watch']].map(([k, x]) => `<button type="button" data-layer="${k}">${x}</button>`).join('')}</div>
    ${either > 0 ? `<p>Most of what PRODES maps is also in Global Forest Watch${o.prodes > 0 ? ` (${pct(o.both / o.prodes, 0)})` : ''}. The reverse does not hold${o.gfw > 0 ? ` (${pct(o.both / o.gfw, 0)})` : ''}, because the two maps record different events.</p>
    ${o.both > 0 ? `<h3>Where they agree (hectares)</h3>${list([[g[1], 1, 'Same place, dates within one year', 'Both saw the clearing at about the same time.'], [g[2], 2, 'Same place, dates further apart', 'Global Forest Watch keeps one loss date per map cell. PRODES dates the clearing. A fire or logging can come years before the clearing, so the first date can be older.']])}` : ''}
    ${po > 0 ? `<h3>Only in PRODES, and why (hectares)</h3>${list([[g[3], 3, 'Loss recorded before 2016', 'Global Forest Watch had already used its single date for that cell, often for damage before the clearing.'], [g[4], 3, 'Edges of shared clearings', 'PRODES polygons are drawn by analysts and pass slightly beyond the 30 m cells.'], [g[5], 3, 'No cause found', 'Includes cells with less than 30% tree cover in 2000, which this comparison leaves out of Global Forest Watch.']])}` : ''}
    ${go_ > 0 ? `<h3>Only in Global Forest Watch, and why (hectares)</h3>${list([[g[6], 4, 'Land PRODES had mapped as cleared before 2016', 'PRODES counts old-growth clearing once and then masks the land. Global Forest Watch also counts the loss of regrowth or planted trees.'], [g[7], 5, 'Still forest in 2025', `MapBiomas shows standing forest, which fits fire, logging or storm damage without conversion.${o.gfw_only_2016_still_forest > 0 ? ` Of this area, ${ha(o.gfw_only_2016_still_forest)} are dated 2016.` : ''}`], [g[8], 6, 'Edges of PRODES clearings', 'Cells within 60 m of a PRODES polygon.'], [g[9], 6, 'Small or late clearings', 'Patches under 6.25 hectares, below the PRODES mapping size, or clearings that INPE lists in separate files.'], [g[10], 6, 'No cause found', 'Larger patches that need a check on satellite images.']])}` : ''}
    <p class="call"><b>What this means for a buyer.</b> PRODES fits a baseline for clearing. Global Forest Watch adds a warning about fire and degradation, which PRODES leaves out. Using all its loss as clearing would inflate a conservation baseline.</p>
    <p class="small">Causes come from map overlays, tested in a fixed order, and are not field findings. ${whole() ? `Across the shared area, ${pct(t.within_one_year, 0)} of dates fall within one year; PRODES is later by two years or more in ${pct(t.prodes_later_by_2_or_more, 0)}.` : ''} PRODES years run from August to July. Global Forest Watch uses calendar years.</p>` : ''}
    ${key('Each bar is one year of loss.', [['box', C.colors.P, 'PRODES'], ['box', C.colors.V, 'Global Forest Watch']])}
    <figure>${C.years(w, a, x => area(x), 'prodes_ha', C.colors.P, 'Clearing, PRODES (hectares)')}${C.years(w, a, x => area(x), 'gfw_ha', C.colors.V, 'Tree cover loss, Global Forest Watch (hectares)')}<figcaption>The two charts use different vertical scales. PRODES is the clearing monitor of Brazil’s National Institute for Space Research (INPE).</figcaption></figure>
    <details><summary>What each number leaves out</summary><ul><li>PRODES areas are mapped polygons, not the official annual rate, which adjusts for cloud and other gaps.</li><li>PRODES has no annual polygons here before 2008. Those years are blank, not zero.</li><li>${ha(stats.residual_ha)} appear in PRODES as residual clearing, found after the year it happened. They are not assigned to a year.</li><li>${ha(stats.authorized_clearing_ha)} of 2016–2025 clearing fall inside areas with a federal clearing permit record. Permitted clearing is not unplanned clearing.</li><li>Agreement between maps is not accuracy. No field sample supports these areas, so they carry no error range.</li></ul></details>
    <details><summary>Annual table</summary><div class="scroll"><table><thead><tr><th>Year</th><th class="n">PRODES (hectares)</th><th class="n">Global Forest Watch (hectares)</th></tr></thead><tbody>${Object.keys(a).reverse().map(y => `<tr><td>${y}</td><td class="n">${a[y].prodes_ha === null ? 'No data' : num(a[y].prodes_ha, 1)}</td><td class="n">${num(a[y].gfw_ha, 1)}</td></tr>`).join('')}</tbody></table></div></details>`;
  },
  protect() {
    const c = result.conservation, t = meta.risk_test.test, w = width(), m2 = c.methods[1], q = c.methods[0].sim;
    return `<h2>${c.rate > 0 ? `Without a project, the model expects ${ha(c.rate)} of clearing a year (likely range ${to(q.rate.p5, q.rate.p95, area)})` : 'The model finds no forest exposed to clearing here'}</h2>
    ${trio([[ha(stats.forest_open_ha), 'forest that could enter a project'], [num(c.ef) + ' tCO₂e', 'released per hectare cleared (metric tons of carbon dioxide equivalent); likely range ' + to(q.ef.p5, q.ef.p95, x => num(x))], [short(c.base) + ' tCO₂e', `expected emissions in ${params.cYears} years; likely range ${shortR(q.base)}`]])}
    ${key('Read each method from top to bottom.', [['bar', SAGE, 'Carbon the project keeps'], ['bar', '#D9A679', 'Discounts'], ['bar', GREEN, 'Credits left'], ['line', ORANGE, 'Likely range of credits']])}
    ${cards('conservation')}
    ${m2.net <= 0 && c.base > 0 ? `<p class="call"><b>Market leakage decides the M002 result.</b> Of the land cleared in 2016–2022, ${pct(c.known, 0)} had become pasture, crops or mining by 2025. The method assumes that much of the avoided beef and soy is produced elsewhere. With a ${params.market}% factor nothing remains; a project must document lower leakage or offset lost production.</p>` : ''}
    <h3>How good is the risk model?</h3>
    <p>The model learned from 2014–2019 and was tested on 2020–2025. The riskiest tenth of the forest held ${pct(t.ai_model.share_of_clearing_in_top_tenth, 0)} of the actual clearing (95% interval ${pctCI(t.ai_model.top_tenth_95)}), against ${pct(t.edge_benchmark.share_of_clearing_in_top_tenth, 0)} (${pctCI(t.edge_benchmark.top_tenth_95)}) for a rule based only on distance to the forest edge. The clearing assigned to each risk group is the share observed in this test, not the share the model fitted. That group held ${pct(t.aging.years_1_2[0], 0)} of the clearing in 2020–2021 and ${pct(t.aging.years_5_6[0], 0)} in 2024–2025. The map may lose accuracy with age, but the drop is not certain (95% interval ${to(t.aging.drop_95[0] * 100, t.aging.drop_95[1] * 100, x => num(x))} points). At the scale of 1 km the match with real clearing is weak (correlation ${t.ai_model.correlation_1km}), so small areas carry more error. ${whole() ? 'An uploaded area gets a wider range for this reason.' : `In test blocks close to this size, half of the expected clearing fell where the observed amount was below ${num(E.local(stats, meta)[20], 1)} times the forecast; in the highest 5% it was above ${num(E.local(stats, meta)[38], 1)} times. The ranges include this error.`}</p>
    <details><summary>What drives the volume</summary>${drive}${fig(C.tornado(w, E.tornado(stats, meta, params, 'vm0048'), c.methods[0].net, short, spread), 'Credits under VM0048 when one assumption changes and the others stay; t means metric tons, per hectare.')}</details>${inputs(['source', 'cYears', 'effect', 'displaced', 'market', 'buffer'])}`;
  },
  restore() {
    const r = result.restoration, b = meta.natural_regrowth, w = width(), q = r.methods[0].sim.perHa, wood = E.density(meta.stats.biomass_open_t_ha);
    return `<h2>${stats.candidate_open_ha > 0 ? `${ha(stats.candidate_open_ha)} of pasture pass the first restoration screens` : 'No pasture here passes the first restoration screens'}</h2>
    ${trio([[ha(r.ha), `enrolled, ${params.enrolled}% of the candidate pasture`], [num(r.perHa, 1) + ' tCO₂e', 'removed per hectare a year as forest regrows; likely range ' + to(q.p5, q.p95, x => num(x, 1))], [to(Math.min(...b.map(x => x.share)) * 100, Math.max(...b.map(x => x.share)) * 100, x => num(x, 1)) + '%', 'of comparable pasture regrew without a carbon project, in two periods']])}
    <p>Candidate land is pasture in 2025, was once forest and shows no forest or clearing in 2016–2025. That does not make it available: owners, cattle and food production are already there.</p>
    ${key('Read each method from top to bottom.', [['bar', SAGE, 'Carbon the project adds'], ['bar', '#D9A679', 'Discounts'], ['bar', GREEN, 'Credits left'], ['line', ORANGE, 'Likely range of credits']])}
    ${cards('restoration')}
    <p class="call"><b>Moved cattle can cancel the gain.</b> One hectare of standing forest stores as much carbon as ${num(wood / r.perHa, 0)} years of regrowth on one hectare (likely range ${to(wood / q.p95, wood / q.p5, x => num(x))}). The current scenario assumes that ${params.grazing}% of the enrolled pasture reappears as new clearing. No local survey supports that value, so it is the first evidence to request.</p>
    <details><summary>What drives the volume</summary>${drive}${fig(C.tornado(w, E.tornado(stats, meta, params, 'vm0047'), r.methods[0].net, short, spread), 'Credits under VM0047 when one assumption changes and the others stay; t means metric tons, per hectare.')}</details>
    <details><summary>How regrowth without a project was measured</summary><p>Pasture mapped as pasture in every year from ${b[0].pasture_years.replace('-', ' to ')} covered ${ha(b[0].pasture_ha)}; ${pct(b[0].share)} was forest in ${b[0].forest_in}. For ${b[1].pasture_years.replace('-', '–')} pasture, ${pct(b[1].share)} was forest in ${b[1].forest_in}. This municipal share stands in for the matched control plots that VM0047 and Isometric require.</p></details>${inputs(['rYears', 'enrolled', 'growth', 'grazing', 'buffer'])}`;
  },
  test() {
    const w = width(), p = table && table.placebo;
    if (!p) return '<h2>Loading the stress test</h2>';
    const a = p[0], b = p[1], f = area, rowsOf = q => Object.entries(q.methods).map(([k, v]) => ({ t: BASE[k][0], v: v.baseline_ha_yr, lo: q.observed_ha_yr * (1 + v.net_bias_95[0] / 100), hi: q.observed_ha_yr * (1 + v.net_bias_95[1] / 100) })), sure = (q, up) => Object.entries(q.methods).filter(([, v]) => up ? v.net_bias_95[0] > 0 : v.net_bias_95[1] < 0).map(([k]) => BASE[k][0].toLowerCase()), join = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
    const look = key('A dot right of the orange bar means false credits.', [['bar', ORANGE, 'What really happened'], ['dot', GREEN, 'What the method predicted'], ['line', GREEN, '95% interval']]);
    let own = '';
    if (!whole()) {
      if (cf) { const rows = Object.keys(BASE).filter(k => cf.ha_yr[k] !== undefined).map(k => ({ t: BASE[k][0], v: cf.ha_yr[k] })), obs = cf.ha_yr.observed, worst = rows.filter(r => r.v > obs).sort((x, y) => y.v - x.v)[0], ef = result.conservation.ef;
        own = `<h3>Your area as a project that changed nothing, 2020–2025</h3>${key('A dot right of the orange bar means false credits.', [['bar', ORANGE, 'What really happened'], ['dot', GREEN, 'What the method predicted']])}${fig(C.dots(w, rows, obs, x => num(x, 1), 'Observed'), 'Hectares cleared per year, predicted by each method for your boundary. The orange mark is what PRODES mapped. One area alone cannot give an interval; the tests below show how far each method can miss.')}<p>${worst ? `${worst.t} would have credited ${short((worst.v - obs) * 6 * ef)} tCO₂e over six years with no project effect, about ${usdS((worst.v - obs) * 6 * ef * params.cPrice)} at the current price.` : 'No method would have credited this area without a real effect in this period.'}</p>${stats.forest_2008_ha < 500 ? '<p class="small">Your area has less than 500 hectares of forest, below the size used in the test. Read these values as indicative.</p>' : ''}`; }
      else own = '<p>The boundary holds no forest to test.</p>';
    }
    const claim = result.conservation, hist = meta.quantity.prodes.mean_ha_yr * meta.quantity.prodes.share_on_ten_year_forest * stats.risk_share_open * claim.ef * params.cYears;
    return `<h2>When clearing was falling, a historical average overstated it by ${num(a.methods.historical_mean.net_bias_percent)}% (95% interval ${to(...a.methods.historical_mean.net_bias_95, x => num(x))}%)</h2>
    <p>Researchers who questioned REDD+ credits (payments for reducing forest clearing) asked one thing: what would have happened without the project? This test applies their methods to ${num(a.cells)} blocks of 5 km in Paragominas, each treated as a project that did nothing. Any predicted clearing above the observed amount would have become false credits.</p>${own}
    <h3>Test 1, 2014–2019: clearing had fallen</h3>${look}
    ${fig(C.dots(w, rowsOf(a), a.observed_ha_yr, f, 'Observed'), `Clearly too high: ${join(sure(a, true))}. Hectares per year, all blocks together. Reference years ${a.reference.replace('-', '–')}. Intervals resample ${num(a.bootstrap.blocks)} areas of 10 km.`)}
    <h3>Test 2, 2020–2025: clearing rose</h3>${look}
    ${fig(C.dots(w, rowsOf(b), b.observed_ha_yr, f, 'Observed'), `Clearly too low: ${join(sure(b, false))}. The intervals of the other methods include what happened. Hectares per year, all blocks together. Reference years ${b.reference.replace('-', '–')}.`)}
    <h3>The right total can still pay the wrong place</h3>
    <div class="scroll"><table class="stack"><thead><tr><th>Method</th><th class="n">False credits, start 2014</th><th class="n">False credits, start 2020</th></tr></thead><tbody>${Object.keys(BASE).map(k => `<tr><th scope="row">${BASE[k][0]}<br><span class="small">${BASE[k][1]}</span></th>${[a, b].map(q => `<td class="n" data-h="Start ${q.start}">${q.methods[k] ? `${pct(q.methods[k].false_credit_share_of_baseline, 0)} (${pctCI(q.methods[k].false_credit_share_95)})` : 'Not run'}</td>`).join('')}</tr>`).join('')}</tbody><caption>Share of each baseline above observed clearing, summed over blocks, with its 95% interval. The 2014 risk allocation needs clearing dates before 2008, which PRODES does not have here.</caption></table></div>
    <h3>What published studies would imply here</h3>
    <div class="scroll"><table class="stack"><thead><tr><th>Study and finding</th><th class="n">Real reductions (tCO₂e)</th><th class="n">Value</th></tr></thead><tbody>${[['A claim that stops all expected clearing', 1, ''], ['Probst and others, 2024: 25% of avoided-deforestation credits were real', .25, 'https://doi.org/10.1038/s41467-024-53645-z'], ['Swinfield and others, 2026: claims were 10.7 times the supported effect (95% interval 5.4 to 26.5)', 1 / 10.7, 'https://doi.org/10.1038/s41467-026-71552-3'], ['West and others, 2023: 7% of expected offsets', 6.4 / 90.5, 'https://doi.org/10.1126/science.ade3535']].map(([t, k, u]) => `<tr><th scope="row">${u ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t}</th><td class="n" data-h="Real reductions, tCO₂e">${short(hist * k)}</td><td class="n" data-h="Value">${usdS(hist * k * params.cPrice)}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">These ratios describe older projects in several countries and are not forecasts for Paragominas. The West 2023 study is disputed: <a href="https://arxiv.org/abs/2312.06793" target="_blank" rel="noopener">Mitchard and others</a> report errors in its data and matching. The estimate for conservation assumes a 47% effect, the average in <a href="https://doi.org/10.1111/cobi.13970" target="_blank" rel="noopener">Guizar-Coutiño and others, 2022</a>.</p>
    <details><summary>Studies behind each test</summary><ul><li><a href="https://doi.org/10.1073/pnas.2004334117" target="_blank" rel="noopener">West, Börner, Sills and Kontoleon, 2020</a>: synthetic controls for 12 projects in the Brazilian Amazon.</li><li><a href="https://doi.org/10.1016/j.gloenvcha.2024.102863" target="_blank" rel="noopener">West, Bomfim and Haya, 2024</a>: the choice of baseline method changed the baseline of the same project.</li><li><a href="https://doi.org/10.1111/cobi.13970" target="_blank" rel="noopener">Guizar-Coutiño and others, 2022</a>: matched pixels for 40 projects in 9 countries.</li><li><a href="https://doi.org/10.1093/ajae/aay028" target="_blank" rel="noopener">Simonet and others, 2019</a>: difference in differences for a project in Pará.</li></ul><p>CarbonWorth applies the family of each method to PRODES data. It does not reproduce the original studies, their covariates or their project boundaries.</p></details>`;
  },
  money() {
    const all = [...result.conservation.methods.map(x => ({ ...x, k: 'c' })), ...result.restoration.methods.map(x => ({ ...x, k: 'r' }))], w = width(), tg = bestOf(stats, params), tr = tg && band(stats, params, tg);
    const ok = all.filter(x => x.money.breakEven && x.money.breakEven <= E.ranges[x.k + 'Price'][2]).length;
    return `<h2>${ok ? `${ok} of 5 methods break even at 2026 prices, at the base estimate` : 'At the base estimate, no method breaks even at 2026 prices'}</h2>
    ${key('Can a credit sell for what it costs?', [['bar', SAGE, 'Average prices buyers paid in 2026'], ['dot', ORANGE, 'Price each credit needs to cover costs'], ['line', '#111', 'Likely range of that price']])}
    ${fig(C.price(w, all.map(x => ({ t: METHODS[x.id].name.replace(' with module VMD0055', '').replace('Afforestation/Reforestation', 'A/R*'), v: x.money.breakEven, lo: E.ranges[x.k + 'Price'][0], hi: E.ranges[x.k + 'Price'][2], b: x.sim.breakEven.p5 < Infinity ? [x.sim.breakEven.p5, x.sim.breakEven.p95] : null })), price), `US dollars per credit, ${params.discount}% discount rate. If the dot sits right of the bar, the plan loses money. Prices run from low- to high-rated credits, third quarter of 2026 (Sylvera, cited by Kyroq). *A/R: afforestation and reforestation.`)}
    <div class="scroll"><table class="stack"><thead><tr><th>Method</th><th class="n">Potentially creditable units</th><th class="n">Sales if every unit sells</th><th class="n">Costs</th><th class="n">Net present value</th></tr></thead><tbody>${all.map(x => `<tr><th scope="row">${METHODS[x.id].name}</th><td class="n" data-h="Potentially creditable units"><span>${short(x.net)}<br><span class="small">${shortR(x.sim.net)}</span></span></td><td class="n" data-h="Sales if every unit sells">${usdS(x.money.sales)}</td><td class="n" data-h="Costs">${usdS(x.money.cost)}</td><td class="n" data-h="Net present value"><span>${usdS(x.money.npv)}<br><span class="small">${usdR(x.sim.npv)}</span></span></td></tr>`).join('')}</tbody><caption>Conservation: ${params.cYears} years at ${price(params.cPrice)} per credit. Restoration: ${params.rYears} years at ${price(params.rPrice)}. Second lines give the likely range, nine of ten simulated cases. Methods are alternatives. Do not add them.</caption></table></div>
    ${tg && tg.id === 'vm0048' && tg.part < .999 ? `<p class="call"><b>The table protects all the older forest.</b> The plan with the best return protects ${ha(tg.ha)}, the ${pct(tg.part, 0)} at highest risk, and lowers the VM0048 break-even price from ${price(all[0].money.breakEven)} to ${price(tg.money.breakEven)} per credit. Its net present value is ${usdS(tg.money.npv)} (likely range ${usdR(tr.npv)}).</p>` : ''}
    <h3>From carbon in the field to credits a buyer can purchase</h3>
    <ol class="list"><li><b>Physical potential:</b> the effect of the project before deductions, shown in the first bar of each method.</li><li><b>Potentially creditable:</b> what remains after leakage, uncertainty and buffer. A verifier has not confirmed it.</li><li><b>Marketable:</b> not established. It needs land and carbon rights, registration, verified issuance and a signed purchase commitment.</li></ol>
    <p class="small">Protection, validation and verification costs come from 2008 and 2012 studies, raised to 2026 dollars with the US consumer price index. Costs cover field work, validation, verification and published Verra fees. Gold Standard, Isometric and Equitable Earth program fees are not included. Land purchase, lost farm income, taxes, community payments and financing are also missing, so true break-even prices are higher.</p>${inputs(['cPrice', 'rPrice', 'protect', 'plant', 'discount'])}`;
  },
  decide() {
    const f = meta.stats.land_ha[1] + meta.stats.land_ha[2], c = result.conservation.methods, r = result.restoration.methods;
    return `<h2>The evidence supports paying for a project study, not for credits</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Question</th><th>Status here</th><th>What to request next</th></tr></thead><tbody>${[
      ['Where are the forest and candidate pasture?', 'Territorial screening', 'Surveyed boundary and field check'],
      ['How much would be cleared without a project?', c[0].maturity, 'Official VMD0055 allocation from Verra'],
      ['How much could conservation credit?', c[0].maturity, 'Forest plots, agents of clearing, leakage plan'],
      ['How much could restoration credit?', r[0].maturity, 'Growth plots, control plots, cattle survey'],
      ['Who holds the land and the carbon?', 'Insufficient evidence', 'Title chain, overlap search, legal opinion'],
      ['Did affected communities agree?', 'Insufficient evidence', 'Record of free, prior and informed consent and benefit sharing'],
      ['Is biodiversity protected?', 'Insufficient evidence', 'Native species plan and habitat baseline'],
      ['Will credits be issued and sold?', 'Insufficient evidence', 'Registration, verification and purchase agreement']].map(q => `<tr><th scope="row">${q[0]}</th><td>${q[1]}</td><td>${q[2]}</td></tr>`).join('')}</tbody></table></div>
    <h3>State-level credits follow a different path</h3>
    <p>ART TREES 3.0, approved in June 2026, credits countries, states and recognized Indigenous territories. A state-level area needs at least 2.5 million hectares of forest. Paragominas has ${num(f / 1e6, 2)} million and is a municipality, so it cannot register on its own. The state of Pará had its 2023–2027 registration document accepted for validation in February 2026. Its 2024 purchase agreement covers up to 12 million credits for US$180 million, or US$15 each, and federal prosecutors asked for its cancellation. A project in Paragominas must show that the same reduction is not sold twice.</p>
    <p class="small"><a href="https://www.artredd.org/wp-content/uploads/2026/06/TREES-3.0-Final-Version-English.pdf" target="_blank" rel="noopener">TREES 3.0, Section 3.1.1</a> · <a href="https://www.artredd.org/art-accepts-trees-documents-submitted-by-para-brazil/" target="_blank" rel="noopener">Pará documents</a> · <a href="https://carbon-pulse.com/388756/" target="_blank" rel="noopener">Prosecutors’ request</a></p>`;
  }
};
/* One hundred squares: the same picture explains land and credits */
function share100(v) {
  const sum = v.reduce((a, b) => a + b, 0) || 1, n = v.map(x => Math.floor(x / sum * 100)), rest = v.map((x, k) => [x / sum * 100 - n[k], k]).sort((a, b) => b[0] - a[0]);
  for (let k = 0, left = 100 - n.reduce((a, b) => a + b, 0); k < left; k++) n[rest[k][1]]++;
  return n;
}
function hundred(items, label) {
  const n = share100(items.map(i => i.v));
  let q = 0; const cells = items.flatMap((i, k) => Array.from({ length: n[k] }, () => `<i class="${i.c ? '' : 'empty'}" style="${i.c ? 'background:' + i.c + ';' : ''}animation-delay:${q++ * 6}ms"></i>`)).join('');
  return `<figure class="hundred"><div class="squares" role="img" aria-label="${esc(label + ': ' + items.map((i, k) => n[k] + ' ' + i.t.replace(/<[^>]+>/g, '')).join(', '))}">${cells}</div><ul>${items.map((i, k) => i.v > 0 ? `<li><i class="${i.c ? '' : 'empty'}" style="${i.c ? 'background:' + i.c : ''}"></i><b>${n[k] || '<1'}</b><span>${i.t}</span></li>` : '').join('')}</ul></figure>`;
}
const bars = (rows, f) => { const top = Math.max(...rows.map(x => x.v), 1e-9); return `<div class="bars">${rows.map(x => `<div><p><span>${x.t}</span><b>${f(x.v)}</b></p><i style="width:${Math.max(.5, x.v / top * 100)}%;background:${x.c}"></i></div>`).join('')}</div>`; };

/* The story always describes the whole municipality with the starting assumptions */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function tell() {
  const m = E.compute(meta.stats, meta, E.defaults), v = m.conservation.methods[0], g = m.restoration.methods, f = story.forest_ha, l = meta.stats.land_ha, c = COLORS(), t = l.reduce((a, b) => a + b, 0);
  $('forest-text').innerHTML = `<b>${num(sig(f[0] - f[40]))} hectares</b> are gone since 1985.`;
  const q0 = meta.quantity.prodes, field = x => x / 365 / .714;
  $('forest-now').innerHTML = `Between <b>${num(field(q0.low_ha_yr))} and ${num(field(q0.high_ha_yr))} soccer fields</b> of older forest fell every day, 2016–2025.`;
  $('land-squares').innerHTML = key('Each square is 1 of every 100 hectares.') + hundred([{ v: l[1], c: c[1], t: '<b>Protect:</b> forest at least 10 years old' }, { v: l[3], c: c[3], t: '<b>Grow back:</b> old pasture that was once forest' }, { v: l[2], c: c[2], t: 'young or damaged forest' }, { v: t - l[1] - l[2] - l[3], t: 'farms, towns, water and other land' }], 'Of every 100 hectares') + '<p class="cap">Paragominas, 2025. MapBiomas and PRODES.</p>';
  // The walk: one hundred tons lose their discounts in two stops
  const s = v.steps.map(q => q[1]), n = share100([v.net, s[0], s[2], s[1]]), left = [100, 100 - n[3], n[0]];
  const kind = i => i < n[0] ? 0 : i < n[0] + n[1] ? 3 : i < n[0] + n[1] + n[2] ? 2 : 1;
  $('walk-squares').innerHTML = Array.from({ length: 100 }, (_, i) => `<i data-k="${kind(i)}"></i>`).join('');
  const vb = v.sim, tons = q => to(q.p5 * 100, q.p95 * 100, x => num(x));
  $('walk-steps').innerHTML = [
    ['<p class="count">Step 3 of 7</p><h2>Protect 100 tons of carbon</h2>', 'Each square is one ton that stays in the trees.'],
    [`<h3>${n[3]} tons are lost elsewhere</h3>`, `Stop clearing here and part of it moves elsewhere. Likely range: ${tons(vb.steps[1])} tons.`],
    [`<h3>Only ${n[0]} tons become credits</h3>`, `The other ${n[1] + n[2]} are held back for fires and doubt. Likely range of credits: ${tons(vb.part)}. Rulebook: Verra VM0048.`]].map(([h, p], i) => `<div data-step="${i}">${h}<p>${p}</p></div>`).join('');
  const labels = ['tons protected', 'tons left', 'become credits'];
  const at = i => { $('walk-squares').dataset.at = [0, 1, 4][i]; $('left').textContent = left[i]; $('left-label').textContent = labels[i]; document.querySelectorAll('[data-step]').forEach(d => d.classList.toggle('on', +d.dataset.step === i)); };
  at(0); const eye = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && at(+e.target.dataset.step)), { rootMargin: innerWidth > 900 ? '-55% 0px -40%' : '-62% 0px -34%' }); document.querySelectorAll('[data-step]').forEach(d => eye.observe(d));
  rulebooks($('rules-story'), meta.stats, E.defaults, 'Paragominas');
  const st = meta.stats, d = E.defaults, best = bestOf(st, d), rg = band(st, d, best), every = E.plans(st, meta, d).at(-1), all = band(st, d, { id: 'vm0048', ha: every.ha });
  const near = q => { const o = E.plans(st, meta, q).reduce((a, o) => Math.abs(o.ha - best.ha) < Math.abs(a.ha - best.ha) ? o : a), x = { id: 'vm0048', ha: o.ha }; return [o.methods[0].money.npv, band(st, q, x).npv]; };
  $('hero-money').textContent = `From a ${usdS(-rg.npv.p5)} loss to a ${usdS(rg.npv.p95)} gain`;
  $('hero-how').innerHTML = `Likely range of the best plan after costs, over ${d.cYears} years. Base estimate: <b>${usdS(best.money.npv)}</b>.`;
  $('price-title').textContent = `Protecting the right ${pct(best.part, 0)} may pay. Protecting everything loses`;
  $('price-text').innerHTML = `Credits come only from forest that would have been cleared. Most of this forest is not at risk.`;
  $('price-all').innerHTML = `Protecting all ${num(sig(every.ha))} hectares lost money in every likely case: ${usdS(-all.npv.p95)} to ${usdS(-all.npv.p5)}.`;
  $('price-more').innerHTML = '<h3>To earn more</h3><ul class="ways">' + [['Halve the clearing that moves elsewhere', { ...d, displaced: d.displaced / 2 }], ['Reach the best credit rating', { ...d, cPrice: E.ranges.cPrice[2], fixed: ['cPrice'] }]].map(([t, q]) => { const [v, g] = near(q); return `<li><span>${t}<small>Likely range ${usdR(g)}</small></span><b>${usdS(v)}</b></li>`; }).join('') + '</ul>';
  $('price-risk').innerHTML = `<b>Not counted:</b> payments to owners for lost farm income. The base estimate leaves only ${usd(best.money.npv / best.ha)} per protected hectare to cover them.`;
  areaBars($('area-story'), st, d);
  const x = story.forecast_ha_yr, o = story.observed_ha_yr, block = k => `<div class="squares">${'<i></i>'.repeat(Math.round(k / 100))}</div>`;
  $('forecast-title').textContent = `The forecast can be wrong. Here it was ${num(x / o, 1)} times too high`;
  const off = E.plans(st, meta, d, o / x).reduce((a, q) => Math.abs(q.ha - best.ha) < Math.abs(a.ha - best.ha) ? q : a).methods[0].money.npv;
  $('forecast-text').innerHTML = `If a forecast is too high, buyers pay to save trees that nobody was going to cut.`;
  $('forecast-more').innerHTML = `Credits depend on how much forest would fall without the project. An error of this size would turn the ${usdS(best.money.npv)} gain into a loss of <b>${usdS(-off)}</b>. The test covers ${num(story.areas)} areas with no project. Drawing other groups of areas gives an error of ${to(...story.forecast_ratio_95, x => num(x, 1))} times (95% interval). We repeated the forecast from ${meta.fire.starts.length} start years, ${meta.fire.starts[0].start} to ${meta.fire.starts.at(-1).start}. What happened ranged from ${num(Math.min(...meta.fire.starts.map(x => x.ratio)) * 100)}% to ${num(Math.max(...meta.fire.starts.map(x => x.ratio)) * 100)}% of the forecast, and our ranges now include that error.`;
  const fr = meta.fire, burn = v => Math.round(v * 100), grid = v => `<div class="squares">${Array.from({ length: 100 }, (_, i) => `<i style="background:${i < burn(v) ? ORANGE : '#1F8D49'}"></i>`).join('')}</div>`;
  $('fire-title').textContent = 'The forest that could pay most also burns most';
  $('fire-text').innerHTML = `In 2015, fire reached <b>${burn(fr.riskiest_2015)} of every 100 hectares</b> at highest risk, against ${burn(fr.all_2015)} in the forest as a whole.`;
  $('fire-squares').innerHTML = key('Each square is 1 of every 100 hectares.', [['box', ORANGE, 'Burned in 2015'], ['box', '#1F8D49', 'Not burned']]) + `<div class="versus two"><div><h3>Highest risk</h3>${grid(fr.riskiest_2015)}</div><div><h3>All older forest</h3>${grid(fr.all_2015)}</div></div><p class="cap">Forest still standing in 2025. Satellite burned area, MODIS MCD64A1, 500 m cells.</p>`;
  const spare = best.steps.find(([t]) => /^Buffer/.test(t))[1];
  $('fire-more').innerHTML = `From ${fr.years[0]} to ${fr.years[1]}, fire reached ${num(fr.riskiest_per_year * 100, 1)}% of the highest-risk forest in an average year, against ${num(fr.all_per_year * 100, 1)}% of all older forest. A fire takes about 13.9 (± 2.9) metric tons of carbon per hectare. Over ${d.cYears} average years that is ${short(two(best.ha * fr.riskiest_per_year * d.cYears * 11 * 44 / 12))} to ${short(two(best.ha * fr.riskiest_per_year * d.cYears * 16.8 * 44 / 12))} tons of carbon dioxide, and the reserve holds ${short(two(spare))}. The returns shown here do not deduct fire. Large map cells mix forest with burned pasture beside it, so the true share may be lower.`;
  const W = E.worth(st, meta, d, best.ha), ask = { effect: ['Can the project really stop clearing?', 'First, find out if the project can stop clearing'], clearing: ['How much forest would fall without it?', 'First, find out how much forest is at risk'], displaced: ['How much clearing moves elsewhere?', 'First, find out where the clearing would go'], price: ['What will buyers pay?', 'First, find a buyer and a price'], carbon: ['How much carbon do the trees hold?', 'First, measure the trees'], cost: ['What does protection cost?', 'First, price the protection'] }, order = Object.entries(W.each).sort((a, b) => b[1] - a[1]), most = order[0][1] || 1;
  $('worth-title').textContent = ask[order[0][0]][1];
  $('worth-bars').innerHTML = order.map(([k, v]) => `<div><p><span>${ask[k][0]}</span><b>${v < 1000 ? 'Close to US$0' : usdS(v)}</b></p><i style="width:${Math.max(.6, v / most * 100)}%"></i></div>`).join('');
  $('worth-more').innerHTML = `Each amount compares two choices for the best plan: investing on today’s evidence, or knowing that one answer first and walking away when it is bad. Knowing everything would be worth ${usdS(W.all)}. A study that costs more than its bar does not pay for itself. The first bar is long because 8 of 44 evaluated projects did not reduce clearing.`;
  $('forecast-squares').innerHTML = key('Each square is 100 hectares cleared in a year.') + `<div class="versus"><div class="exp"><h3>Forecast</h3><p class="big">${num(sig(x))}</p>${block(x)}</div><div class="obs"><h3>What happened</h3><p class="big">${num(sig(o))}</p>${block(o)}</div></div><p class="cap">Yearly average, 2014–2019. The forecast is the 2008–2013 average. PRODES.</p>`;
}
/* Return against the amount of forest protected, highest risk first. Each bar is a button. */
function areaBars(box, st, p) {
  const all = E.plans(st, meta, p), npv = o => o.methods[0].money.npv, top = all.reduce((a, o, i) => npv(o) > npv(all[a]) ? i : a, 0);
  if (!all.length) { box.innerHTML = '<p>There is no older forest to protect here.</p>'; return; }
  const from = Math.max(0, Math.min(top - 3, all.length - 6)), shown = all.slice(from, from + 6), rs = shown.map(o => band(st, p, { id: 'vm0048', ha: o.ha })), hi = Math.max(...rs.map(q => q.npv.p95), 0), lo = Math.min(...rs.map(q => q.npv.p5), 0), at = x => (hi - x) / (hi - lo || 1) * 100, zero = at(0);
  const seg = (a, b, c) => b - a > .05 ? `<i style="top:${a}%;height:${b - a}%;background:${c}"></i>` : '';
  box.innerHTML = `<div class="readout" aria-live="polite"></div>${key('Tap a bar to protect more or less forest.', [['box', '#1F8D49', 'Likely gain'], ['box', ORANGE, 'Likely loss'], ['mark', '#111', 'Base estimate']])}<div class="columns" role="group" aria-label="Forest protected, highest risk first" style="--zero:${zero}%">${shown.map((o, i) => { const v = npv(o), q = rs[i].npv; return `<button type="button" data-bar="${i}" aria-label="Protect ${pct(o.part, 0)}: return ${usdS(v)}, likely range ${usdR(q)}"><span class="plot">${seg(at(q.p95), Math.min(zero, at(q.p5)), '#1F8D49')}${seg(Math.max(zero, at(q.p95)), at(q.p5), ORANGE)}<s style="top:${at(v)}%"></s></span><b>${pct(o.part, 0)}</b></button>`; }).join('')}</div><p class="cap">Percentages are shares of the older forest, starting where clearing is most likely. Likely range: nine of ten simulated cases. Verra VM0048, ${price(p.cPrice)} per credit, ${p.cYears} years, ${p.discount}% discount rate.</p>`;
  const pick = i => { const o = shown[i], v = npv(o), q = rs[i]; box.querySelectorAll('[data-bar]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.bar === i)); box.querySelector('.readout').innerHTML = `<p class="huge ${v < 0 ? 'loss' : ''}">${usdS(v)}</p><p>if you protect ${ha(o.ha)}. Gain in <b>${tenths(q.gain)} of 10</b> cases.${from + i === top ? (v > 0 ? ' <b>Best return.</b>' : ' <b>Smallest loss.</b>') : ''}</p><p class="small">Base estimate. Likely range: ${usdR(q.npv)}.</p>`; };
  box.onclick = ev => { const b = ev.target.closest('[data-bar]'); if (b) pick(+b.dataset.bar); }; pick(top - from);
}

/* One tap changes the methodology: same land, same project, other discounts */
const RULES = {
  vm0048: ['Verra VM0048', 'It takes off clearing that moves elsewhere. We use 43%, the lowest share found for soy in Brazil.'],
  m002: ['Equitable Earth M002', 'It assumes other land will supply most of the beef and soy lost here, so almost nothing is left.'],
  vm0047: ['Verra VM0047', 'It takes off the most: moved cattle, forest that would grow back anyway, doubt, and a reserve.'],
  gold: ['Gold Standard', 'It takes off moved cattle and a reserve. In our calculation, nothing comes off for doubt or natural regrowth.'],
  isometric: ['Isometric', 'It takes off natural regrowth, moved cattle and a reserve, but no fixed share for doubt.']
};
const LOSS = [['moved', '#D9A679', 'move to other land'], ['kept', '#8FAFA5', 'go into a reserve'], ['doubt', '#B9C4C0', 'come off for doubt'], ['anyway', '#EDDE8E', 'would grow back anyway']];
const lossOf = t => /^Uncertainty/.test(t) ? 'doubt' : /^Buffer/.test(t) ? 'kept' : /^Regrowth/.test(t) ? 'anyway' : 'moved';
let chosen = 'vm0048', level = 1; const pickers = new Map();
function rulebooks(box, st, p, place) {
  let all; const at = () => level === 1 ? p : { ...p, cPrice: E.ranges.cPrice[level], rPrice: E.ranges.rPrice[level], fixed: ['cPrice', 'rPrice'] };
  const load = () => { all = E.options(st, meta, at()).map(x => { const d = { moved: 0, kept: 0, doubt: 0, anyway: 0 }; x.steps.forEach(([t, v]) => { d[lossOf(t)] += v; }); return { x, q: band(st, at(), x), k: x.k, n: x.gross > 0 ? share100([x.net, ...LOSS.map(l => d[l[0]])]) : [0, 0, 0, 0, 0] }; }); };
  const money = x => x.net > 0 ? usdS(x.money.npv) : 'No sales';
  load(); if (!all.length || !all.some(o => o.x.gross > 0)) { box.innerHTML = '<p>There are no credits to compare here.</p>'; pickers.delete(box); return; }
  if (!all.some(o => o.x.id === chosen)) chosen = all[0].x.id;
  const row = o => `<button type="button" role="radio" data-pick="${o.x.id}"><span>${RULES[o.x.id][0]}<em></em></span><b></b></button>`, of = k => all.filter(o => o.k === k).map(row).join('');
  box.innerHTML = `<div class="pick"><div class="levels" role="group" aria-label="Price buyers pay"><p>Price buyers pay</p>${['Low', 'Middle', 'High'].map((t, i) => `<button type="button" data-level="${i}">${t}</button>`).join('')}</div><div role="radiogroup" aria-label="Rulebook">${of('c') ? '<p>Protect forest: return after costs</p>' + of('c') : ''}<p>Grow forest back: return after costs</p>${of('r')}</div></div>
  <div class="shown" aria-live="polite"><div>${key('Each square is 1 of 100 tons protected.')}<div class="squares" aria-hidden="true">${'<i></i>'.repeat(100)}</div></div><div class="said"></div></div>
  <details class="cap"><summary>How these numbers are made</summary><p>${esc(place)}. Numbers under each name are the likely range, nine of ten simulated cases. Each rulebook gets the area with its best return; restoration uses ${p.enrolled}% of the old pasture. Today’s dollars at a ${p.discount}% discount rate. Not included: land purchase, lost farm income, taxes and payments to communities. How much clearing and cattle move is our assumption.</p></details>`;
  const paint = () => {
    load(); const top = all.reduce((a, o) => o.x.net > 0 && o.x.money.npv > a.x.money.npv ? o : a, all.find(o => o.x.net > 0) || all[0]), o = all.find(q => q.x.id === chosen), m = o.x, be = m.money.breakEven, sold = at()[o.k + 'Price'], cells = o.n.flatMap((q, i) => Array(q).fill(i ? LOSS[i - 1][1] : GREEN));
    box.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === level));
    box.querySelectorAll('[data-pick]').forEach(b => { const on = b.dataset.pick === chosen, q = all.find(z => z.x.id === b.dataset.pick); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; b.querySelector('b').textContent = money(q.x); b.querySelector('em').textContent = usdR(q.q.npv); b.classList.toggle('top', q === top && q.x.money.npv > 0); });
    box.querySelectorAll('.squares i').forEach((i, k) => { i.style.background = cells[k] || 'transparent'; });
    box.querySelector('.said').innerHTML = `<p class="huge ${m.net > 0 && m.money.npv > 0 ? '' : 'loss'}">${m.net > 0 ? usdS(m.money.npv) : 'No sales'}</p><p>${m.net > 0 ? '' : 'No credits are left at the base estimate. '}Gain in <b>${tenths(o.q.gain)} of 10</b> cases.</p>${strip(o.q.npv, m.money.npv)}<ul><li><i style="background:${GREEN}"></i><b>${o.n[0]}</b> of 100 tons become credits</li>${LOSS.map((l, i) => o.n[i + 1] ? `<li><i style="background:${l[1]}"></i><b>${o.n[i + 1]}</b> ${l[2]}</li>` : '').join('')}</ul><p class="why">${RULES[chosen][1]}</p><details class="cost"><summary>See the numbers</summary><p>Area: ${ha(m.ha)}. Of 100 tons, the likely range of credits is ${to(o.q.part.p5 * 100, o.q.part.p95 * 100, x => num(x))}.${be ? ` One credit costs <b>${price(be)}</b> and sells for <b>${price(sold)}</b>. Likely range of the cost: ${costR(o.q.breakEven)}.` : ''}</p></details>`;
  };
  pickers.set(box, paint); const choose = (id, focus) => { chosen = id; pickers.forEach(f => f()); if (focus) box.querySelector(`[data-pick=${id}]`).focus({ preventScroll: true }); };
  box.onclick = ev => { const b = ev.target.closest('[data-pick]'), l = ev.target.closest('[data-level]'); if (l) { level = +l.dataset.level; pickers.forEach(f => f()); } if (b) choose(b.dataset.pick, true); };
  box.onkeydown = ev => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key]; if (!d || !ev.target.closest('[data-pick]')) return; ev.preventDefault(); choose(all[(all.findIndex(o => o.x.id === chosen) + d + all.length) % all.length].x.id, true); };
  paint();
}

/* Forty-one years of forest, one bit per 300 m block; each year stores only what changed */
async function timeline() {
  const r = await fetch('data/forest_years.bin.gz'); if (!r.ok) return; const W = story.width, H = story.height, B = Math.ceil(W * H / 8);
  const raw = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), bit = (a, o, i) => a[o + (i >> 3)] >> (7 - (i & 7)) & 1;
  const years = []; let last = new Uint8Array(B); for (let y = 0; y < 41; y++) { const now = raw.slice(B * (y + 1), B * (y + 2)); for (let i = 0; i < B; i++) now[i] ^= last[i]; years.push(now); last = now; }
  const cv = $('years'), cx = cv.getContext('2d'); cv.width = W; cv.height = H; const im = cx.createImageData(W, H), px = new Uint32Array(im.data.buffer);
  const rgb = (a, b, c) => (255 << 24 | c << 16 | b << 8 | a) >>> 0, F = rgb(31, 141, 73), G = rgb(237, 222, 142), O = rgb(59, 90, 83);
  const paint = y => { const k = y - 1985; for (let i = 0; i < W * H; i++) px[i] = !bit(raw, 0, i) ? 0 : bit(years[k], 0, i) ? F : bit(years[0], 0, i) ? G : O; cx.putImageData(im, 0, 0); $('year').textContent = y; $('year-ha').textContent = num(sig(story.forest_ha[k])) + ' hectares of forest'; $('slider').value = y; $('slider').setAttribute('aria-valuetext', `${y}, ${$('year-ha').textContent}`); };
  let timer = null, touched = false; const stop = () => { clearInterval(timer); timer = null; $('play').textContent = +$('slider').value === 2025 ? 'Play again' : 'Play'; };
  const play = () => { if (timer) return stop(); let y = +$('slider').value; if (y === 2025) paint(y = 1985); $('play').textContent = 'Pause'; timer = setInterval(() => { paint(++y); if (y >= 2025) stop(); }, 170); };
  $('play').onclick = play; $('slider').oninput = e => { touched = true; if (timer) stop(); paint(+e.target.value); if (!timer) stop(); }; paint(reduced ? 2025 : 1985); stop(); cv.dataset.ready = '1';
  if (!reduced) { const eye = new IntersectionObserver(es => { if (es[0].isIntersecting) { eye.disconnect(); if (!touched) play(); } }, { threshold: .6 }); eye.observe(cv); }
}

/* The best return again, with one thing improved at a time */
function ways(st, p) {
  const top = { cPrice: Math.max(p.cPrice, E.ranges.cPrice[2]), rPrice: Math.max(p.rPrice, E.ranges.rPrice[2]), fixed: ['cPrice', 'rPrice'] }, less = { displaced: p.displaced / 2, grazing: p.grazing / 2 }, b = bestOf(st, p); if (!b) return '';
  const fixed = b.money.programCost - (b.id.startsWith('vm') ? E.FEES.levy * b.net : 0);
  return `<h4>What would raise it, with the likely range</h4><ul class="ways">${[['Reach the best credit rating', top], ['Halve the clearing and cattle that move elsewhere', less], ['Do both', { ...top, ...less }]].map(([t, q]) => { const n = { ...p, ...q }, x = bestOf(st, n), v = x.money.npv; return `<li><span>${t}<small>${usdR(band(st, n, x).npv)}</small></span><b class="${v < 0 ? 'loss' : ''}">${usdS(v)}</b></li>`; }).join('')}</ul><p>Audits and fees cost about ${usdS(fixed)} before any credit is sold. Joining neighboring land shares that cost.</p>`;
}

/* The result for the selected area */
function answer() {
  if (whole()) return `<h3>What you will get</h3><ul class="get"><li>The best plan in dollars after costs, from its likely loss to its likely gain</li><li>How much forest to protect to reach it</li><li>Which rulebook pays more</li></ul><p class="small">The map now shows all of Paragominas. Outside the municipality there are no data yet. OpenStreetMap supplies the background and sees only the region in view.</p>`;
  const l = stats.land_ha, c = COLORS(), t = total() || 1, w = verdict(), b = bestOf(stats, params), q = b && band(stats, params, b);
  return `<p class="where">${esc(name)}, ${ha(t)}</p><h3 class="verdict ${w[0][0] === 'N' ? 'loss' : ''}">${w[0]}</h3><p>${w[1]}</p>${q ? (q.npv.p95 > 0 ? strip(q.npv, b.money.npv) : '') + `<p>Gain in <b>${tenths(q.gain)} of 10</b> cases.</p><details><summary>How sure is this?</summary><p>We simulate 2,000 cases. The line holds nine of every ten. ${stats.pixels < meta.stats.pixels * .5 && b.k === 'c' ? (l => `In test areas of similar size, clearing was between ${num(l[2], 1)} and ${num(l[38], 1)} times the forecast, and the line includes that error.`)(E.local(stats, meta)) : ''}</p></details>` : ''}
  ${b ? ways(stats, params) : ''}
  <div class="mini">${[[l[1], c[1], 'forest at least 10 years old'], [l[3], c[3], 'old pasture that was once forest']].map(([x, k, q]) => `<p><i style="background:${k}"></i><b>${pct(x / t, 0)}</b> ${q}</p>`).join('')}</div>
  <p><a class="button" href="#more-area">Compare plans for this area</a></p>
  <p class="small">This is prospecting: it shows where a field study may be worth its cost. It does not predict income, certify credits or give investment advice. Land purchase, lost farm income, taxes and payments to communities are not included. <a href="#evidence">See the details and change the assumptions</a>.</p>`;
}
const SECTIONS = [['land', 'Land types and protected areas'], ['change', 'Why two satellite maps disagree'], ['protect', 'Protecting forest: methods and assumptions'], ['restore', 'Growing forest back: methods and assumptions'], ['money', 'Costs, sales and prices'], ['test', 'Testing the forecasts behind forest credits'], ['decide', 'Full checklist and the Pará state program']];
function fill(d) {
  const box = d.lastElementChild, open = [...box.querySelectorAll('details')].map(x => x.open);
  box.innerHTML = DEEP[d.dataset.deep]().replace(/<h3/g, '<h4').replace(/h3>/g, 'h4>').replace(/<h2/g, '<h3').replace(/h2>/g, 'h3>');
  box.querySelectorAll('details').forEach((x, i) => { if (open[i]) x.open = true; });
}
function draw() {
  $('result').innerHTML = answer(); $('more-area').hidden = whole();
  if (!whole()) { areaBars($('area-pick'), stats, params); rulebooks($('rules-pick'), stats, params, name); }
  $('evidence-note').textContent = `Every number for ${whole() ? 'all of Paragominas' : 'your selected area'}, with the rules, sources and doubts behind it.`;
  document.querySelectorAll('#deep > details[open]').forEach(fill);
}
function spread(r) { const d = r.to > 1000 ? 0 : 1; return num(r.from, d) + ' to ' + num(r.to, d) + (r.text.startsWith('Forest regrowth') ? ' t of carbon a year' : r.text.startsWith('Forest carbon') ? ' t of carbon' : r.text.startsWith('Municipal') ? ' hectares a year' : '%'); }
function cards(kind) {
  return result[kind].methods.map(x => { const m = METHODS[x.id], z = x.range;
    return `<article class="method"><header><h3>${m.name}</h3><span class="state ${x.maturity[0] === 'I' ? 'low' : ''}">${x.maturity}</span></header><p class="big">${short(x.net)} <small>${x.net === 1 ? 'credit' : 'credits'}</small></p><p class="small">Likely range: ${shortR(z)}, nine of ten simulated cases. ${z.zero > .005 ? pct(z.zero, 0) + ' leave nothing to credit. ' : ''}${x.net ? usdS(x.money.sales) + ' in sales at ' + price(kind === 'conservation' ? params.cPrice : params.rPrice) + ' per credit.' : ''}</p>${x.gross > 0 ? C.fall(width(), x.gross, x.steps, x.net, short, z) : ''}<details><summary>Rules applied and evidence missing</summary><ul><li>${m.why}</li><li>${m.gap}</li><li>Version: ${m.version}. Unit: ${m.unit}.</li><li>${m.ccp} Status checked December 28, 2026.</li><li><a href="${m.url}" target="_blank" rel="noopener">Official document</a></li></ul></details></article>`; }).join('') + `<p class="small">One credit equals one metric ton of carbon dioxide equivalent (tCO₂e). These methods are alternatives for the same land. Do not add them.</p>`;
}
const HELP = { source: 'Sets the municipal clearing rate', cYears: 'years; a VMD0055 baseline lasts 6', effect: '%; published average 47, interval 24–68; 8 of 44 projects had no effect', displaced: '% of the clearing prevented; 43–53 for soy in Brazil, none found within 10 km of 40 projects', market: '%; M002 uses 90 or 70 for beef and soy before mitigation', buffer: '%; Verra sets at least 12 by risk rating', rYears: 'years, up to 20', enrolled: '%; your choice', growth: 'metric tons of carbon per hectare a year above ground; published 1.3', grazing: '%; assumption; one Brazilian study reports about 12% of reforested area', cPrice: 'US$ per credit; 2026 range 3.56–7.75', rPrice: 'US$ per credit; 2026 range 12.80–23.47', protect: 'US$ per hectare a year; US$4.50 in 2008, raised to 2026 dollars; range 4.50–9.42 is an assumption', plant: 'US$ per hectare; assisted regrowth 191–1,024, planting 6,420', discount: '% a year; assumption' };
function inputs(keys) {
  return `<details class="adjust"><summary>Change the assumptions</summary><div><div class="inputs">${keys.map(k => `<label>${k === 'source' ? 'Clearing record' : E.labels[k]}${k === 'source' ? `<select data-p="source"><option value="prodes" ${params.source === 'prodes' ? 'selected' : ''}>PRODES</option><option value="gfw" ${params.source === 'gfw' ? 'selected' : ''}>Global Forest Watch</option></select>` : `<input data-p="${k}" type="number" inputmode="decimal" step="any" min="${E.limits[k][0]}" max="${E.limits[k][1]}" value="${params[k]}">`}<small>${HELP[k]}</small></label>`).join('')}</div><p class="error-text" role="alert"></p><p style="margin-top:14px"><button type="button" data-do="defaults">Restore starting values</button></p></div></details>`;
}
function compute() { result = E.compute(stats, meta, params); }
async function loadTable() { if (!table) { const r = await fetch('data/counterfactuals.json'); if (!r.ok) throw Error('The stress test did not load. Check the connection and try again.'); table = await r.json(); } if (!whole()) cf = E.counterfactuals(stats, table); }
function show(n) {
  layer = n; document.querySelectorAll('.chips [data-layer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layer === n)); const l = LAYERS[n], c = meta.colors[n], u = 'data/map_' + n + '.png';
  if (image) map.removeLayer(image);
  image = L.imageOverlay(u, meta.image_bounds, { opacity: .82, className: 'data', alt: l.t }).addTo(map); outline.bringToFront(); if (picked) picked.bringToFront();
  $('legend').innerHTML = `<b>${l.t}</b>` + l.k.map(([i, t]) => `<span><i style="background:${c[i]}"></i>${t}</span>`).join('') + (l.x ? `<span>${l.x}</span>` : '');
}

/* Boundary files */
const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(Error('A page component did not load. Check the connection and try again.')); document.head.append(s); });
const tools = () => libs || (libs = Promise.all([script('vendor/turf.js'), script('vendor/jszip.js')]).catch(e => { libs = null; throw e; }));
const polygonsOf = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
function check(g) {
  let n = 0;
  for (const p of polygonsOf(g)) for (const r of p) {
    if (r.length < 4) throw Error('A polygon ring has fewer than three corners.');
    for (const q of r) { n++; if (!Number.isFinite(q[0]) || !Number.isFinite(q[1]) || Math.abs(q[0]) > 180 || Math.abs(q[1]) > 90) throw Error('The file has invalid coordinates. Use longitude and latitude in WGS 84.'); }
    const a = r[0], b = r[r.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) throw Error('A polygon ring is not closed.');
  }
  if (n > 20000) throw Error('The boundary has more than 20,000 points. Simplify it and try again.');
  const f = turf.feature(g); if (turf.kinks(f).features.length) throw Error('The boundary crosses itself. Fix the crossing lines and try again.');
  if (!turf.booleanValid(f)) throw Error('The boundary is not a valid polygon. Check its rings and holes.');
  return f;
}
function parseKml(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('KML files with external entities are not accepted.');
  const xml = new DOMParser().parseFromString(text, 'application/xml'); if (xml.getElementsByTagName('parsererror').length) throw Error('The KML file is damaged and cannot be read.');
  const all = (e, n) => [...e.getElementsByTagNameNS('*', n)], list = all(xml, 'Polygon'); if (!list.length) throw Error('The file has no polygons. Points, lines and linked files are not analyzed.');
  const seen = new Set(), rings = [];
  for (const p of list) {
    const outer = all(p, 'outerBoundaryIs')[0]; if (!outer) throw Error('A polygon has no outer boundary.');
    const rs = [outer, ...all(p, 'innerBoundaryIs')].map(b => { const c = all(b, 'coordinates')[0]; if (!c) throw Error('A polygon ring has no coordinates.'); return c.textContent.trim().split(/\s+/).map(q => q.split(',').slice(0, 2).map(Number)); });
    const key = JSON.stringify(rs); if (!seen.has(key)) { seen.add(key); rings.push(rs); }
  }
  rings.forEach(r => check({ type: 'Polygon', coordinates: r }));
  if (rings.reduce((a, p) => a + p.reduce((b, r) => b + r.length, 0), 0) > 20000) throw Error('The boundary has more than 20,000 points. Simplify it and try again.');
  return { feature: rings.length > 1 ? turf.union(turf.featureCollection(rings.map(r => turf.polygon(r)))) : turf.polygon(rings[0]), found: list.length, dropped: list.length - rings.length };
}
async function readFile(file) {
  if (file.size > 10485760) throw Error('The file is larger than 10 MB.');
  const ext = file.name.split('.').pop().toLowerCase(); if (ext === 'kml') return parseKml(await file.text()); if (ext !== 'kmz') throw Error('Choose a KML or KMZ file.');
  let zip; try { zip = await JSZip.loadAsync(file); } catch { throw Error('The KMZ file is damaged and cannot be opened.'); }
  let size = 0; for (const f of Object.values(zip.files)) size += (f._data && f._data.uncompressedSize) || 0; if (size > 26214400) throw Error('The KMZ file expands to more than 25 MB.');
  const k = Object.values(zip.files).filter(f => !f.dir && f.name.toLowerCase().endsWith('.kml')), main = k.find(f => f.name.toLowerCase() === 'doc.kml') || (k.length === 1 ? k[0] : null);
  if (!main) throw Error(k.length ? 'The KMZ file has several KML files. Combine them into one and try again.' : 'The KMZ file has no KML inside.');
  return parseKml(await main.async('string'));
}
function busy(b) { for (const i of ['file', 'sample', 'reset']) $(i).disabled = b; }
function analyze(parsed, label) {
  const f = parsed.feature, inside = turf.intersect(turf.featureCollection([f, meta.boundary]));
  if (!inside || turf.area(inside) < 1) throw Error('The boundary is outside Paragominas. This pilot has data only for this municipality.');
  const sent = turf.area(f) / 1e4, kept = turf.area(inside) / 1e4;
  upload = { sent_ha: sent, inside_ha: kept, polygons: parsed.found, duplicates: parsed.dropped }; name = label; request++;
  worker.postMessage({ type: 'analyze', request, polygons: polygonsOf(inside.geometry), cellSize: 167 }); upload.geometry = inside;
}
async function run(job) { busy(true); say('Reading the boundary in your browser'); const before = [name, upload]; try { await tools(); await job(); } catch (e) { [name, upload] = before; say(e.message, true); busy(false); } }
const handle = f => f && run(async () => analyze(await readFile(f), f.name.replace(/\.km[lz]$/i, '')));
async function finish(s) {
  const px = s.pixels; if (!px) { say('The area is smaller than one 30 m map cell, so there is nothing to count. This does not mean it has no potential.', true); busy(false); return; }
  stats = s; geometry = upload.geometry; cf = null; if (picked) map.removeLayer(picked);
  picked = L.geoJSON(geometry, { style: { color: '#111', weight: 3, fillOpacity: 0 } }).addTo(map); map.fitBounds(picked.getBounds(), { padding: [24, 24] });
  $('reset').hidden = false; show('risk');
  const notes = []; if (upload.inside_ha / upload.sent_ha < .999) notes.push(`Only the ${pct(upload.inside_ha / upload.sent_ha, 0)} of your boundary inside Paragominas was counted.`); if (upload.duplicates) notes.push(`${upload.duplicates} duplicate ${upload.duplicates === 1 ? 'polygon was' : 'polygons were'} ignored.`); if (px * .09 < 100) notes.push('Areas under 100 hectares carry large relative error at 30 m.'); say(notes.length ? notes.join(' ') : '');
  compute(); if (table) await loadTable(); draw(); busy(false); $('result').focus({ preventScroll: innerWidth > 960 });
}
function reset() { request++; geometry = upload = cf = null; stats = meta.stats; name = 'Paragominas'; $('reset').hidden = true; show('simple'); $('file').value = ''; if (picked) { map.removeLayer(picked); picked = null; } map.fitBounds(outline.getBounds(), { padding: [10, 10] }); say(''); compute(); draw(); busy(false); }

/* Exports */
const LIMITS = ['Screening with public maps. No credit is certified and no eligibility is confirmed.', 'The clearing rate is an independent model allocation, not the official VMD0055 allocation.', 'Methods are alternatives for the same land and must not be added.', 'No local survey has measured how much clearing or grazing moves elsewhere.', 'Land title, carbon rights, consent, biodiversity and overlap with registered projects are not checked.', 'Prices and costs are scenarios. Several cost items are missing.', 'No independent human review has taken place.'];
const SOURCES = [['Municipal boundary', 'IBGE, 2024', 'https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html'], ['Land cover, 1985–2025', 'MapBiomas Collection 11', 'https://brasil.mapbiomas.org/'], ['Clearing, 2008–2025', 'INPE PRODES Amazon, version of November 19, 2026', 'https://terrabrasilis.dpi.inpe.br/'], ['Tree cover loss, 2001–2025', 'Hansen/UMD/Google/USGS/NASA v1.13, tree cover of at least 30% in 2000; the data family shown by Global Forest Watch', 'https://doi.org/10.1126/science.1244693'], ['Opening satellite image, July 3, 2026', 'Copernicus Sentinel-2, brightened for screens', 'https://registry.opendata.aws/sentinel-2-l2a-cogs/'], ['Forest biomass, 2020', 'ESA Climate Change Initiative Biomass v6.0, 100 m', 'https://climate.esa.int/en/projects/biomass/'], ['Field carbon stocks', 'Berenguer and others, 2014, plots in Paragominas', 'https://doi.org/10.1111/gcb.12627'], ['Clearing that moves elsewhere, soy in Brazil', 'Villoria and others, 2022', 'https://doi.org/10.1038/s41467-022-33213-z'], ['Project effect, 47%, and no displacement within 10 km', 'Guizar-Coutiño and others, 2022', 'https://doi.org/10.1111/cobi.13970'], ['Projects with no reduction, 8 of 44', 'Swinfield and others, 2026', 'https://doi.org/10.1038/s41467-026-71552-3'], ['Carbon lost to fire', 'Lidar study of the Arc of Deforestation, PNAS, 2024', 'https://doi.org/10.1073/pnas.2310157121'], ['Burned area, 2001–2023', 'MODIS MCD64A1 v6.1', 'https://doi.org/10.5067/MODIS/MCD64A1.061'], ['Moved cattle after reforestation', 'Silva and Nunes, 2025', 'https://www.mdpi.com/2073-445X/14/5/963'], ['Roads, mapped 2001–2012 here', 'Imazon', 'https://imazongeo.org.br/'], ['Regrowth rate', 'Heinrich and others, 2021', 'https://doi.org/10.1038/s41467-021-22050-1'], ['Root ratio and carbon fraction', 'IPCC 2019 Refinement, Volume 4, Chapter 4', 'https://www.ipcc-nggip.iges.or.jp/public/2019rf/vol4.html'], ['Conservation units, Indigenous land, settlements, quilombola land', 'CNUC/MMA, FUNAI and INCRA, 2026 files', 'https://dados.gov.br/'], ['Undesignated public forest', 'Observatório das Florestas Públicas, 2025 categories', 'https://opgt.com.br'], ['Embargoes and clearing permits', 'IBAMA, 2026 files', 'https://dadosabertos.ibama.gov.br/'], ['Credit prices, third quarter of 2026', 'Sylvera data cited by Kyroq', 'https://www.kyroq.com/insights/carbon-credit-prices-2026/'], ['Restoration cost', 'BNDES and IDB study, December 2026, cited by ESG News', 'https://esgnews.com/bndes-idb-amazon-restoration-study/'], ['Protection cost, US$4.50 per hectare a year', 'Börner and Wunder, 2008, cited by Rendón Thompson and others, 2013', 'https://eprints.whiterose.ac.uk/id/eprint/76650/'], ['Validation and verification cost', 'UNEP and Tanzania, 2012', 'https://www.uncclearn.org/wp-content/uploads/library/unep282.pdf'], ['Verra fees', 'Fee Schedule v1.2, September 15, 2026', 'https://verra.org/wp-content/uploads/2026/09/Verra-Program-Fee-Schedule-v1.2.pdf']];
function save(n, t, type) { const u = URL.createObjectURL(new Blob([t], { type })), a = document.createElement('a'); a.href = u; a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
const allMethods = () => [...result.conservation.methods, ...result.restoration.methods];
function report() {
  const { strata_n, strata_k, cells, ...obs } = stats, clean = x => ({ id: x.id, method: METHODS[x.id].name, version: METHODS[x.id].version, maturity: x.maturity, gross_tco2e: x.gross, deductions_tco2e: Object.fromEntries(x.steps), potentially_creditable_tco2e: x.net, us_dollars: x.money, likely_range_p5_p95: x.sim, missing: METHODS[x.id].gap });
  return { tool: 'CarbonWorth AI', created: new Date().toISOString(), area: name, upload: upload && { sent_ha: upload.sent_ha, inside_ha: upload.inside_ha, polygons: upload.polygons, duplicates: upload.duplicates }, status: 'exploratory_screening_not_certified', purpose: 'prospecting, not prediction', range_note: 'p5 to p95 holds nine of ten simulated cases. Null in break-even price means no credits to sell. Areas are map counts without a field sample, so they carry no error range.', certified_units: null, marketable_units: null, assumptions: params, observations: obs, clearing_rate_ha_yr: result.conservation.rate, emission_factor_tco2e_ha: result.conservation.ef, best_plan: (b => b && { method: METHODS[b.id].name, hectares: b.ha, share_of_open_forest: b.k === 'c' ? b.part : null, credits: b.net, us_dollars: b.money, likely_range_p5_p95: band(stats, params, b) })(bestOf(stats, params)), methods: allMethods().map(clean), stress_test: cf ? cf.ha_yr : null, municipal_placebo_test: table && table.placebo, risk_model_test: meta.risk_test, sources: SOURCES.map(([what, who, url]) => ({ what, who, url })), limits: LIMITS };
}
const cell = v => { let s = String(v ?? ''); if (/^[=+@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csv() {
  const r = [['section', 'item', 'measure', 'value', 'unit']], a = (...x) => r.push(x);
  a('area', name, 'mapped area', total().toFixed(2), 'hectares'); LAYERS.land.k.forEach(([i, t]) => a('land cover 2025', t, 'area', stats.land_ha[i].toFixed(2), 'hectares'));
  for (const y in stats.annual) { a('annual', y, 'PRODES clearing', stats.annual[y].prodes_ha === null ? '' : stats.annual[y].prodes_ha.toFixed(2), 'hectares'); a('annual', y, 'tree cover loss', stats.annual[y].gfw_ha.toFixed(2), 'hectares'); }
  ['', 'Both, dates within one year', 'Both, dates further apart', 'PRODES only, loss recorded before 2016', 'PRODES only, edge', 'PRODES only, no cause found', 'Global Forest Watch only, cleared before 2016', 'Global Forest Watch only, still forest in 2025', 'Global Forest Watch only, edge', 'Global Forest Watch only, small or late', 'Global Forest Watch only, no cause found'].forEach((t, i) => i && a('source agreement 2016-2025', t, 'area', stats.agreement_ha[i].toFixed(2), 'hectares'));
  for (const x of allMethods()) { const n = METHODS[x.id].name; a('method', n, 'physical effect', x.gross.toFixed(0), 'tCO2e'); x.steps.forEach(([t, v]) => a('method', n, t, v.toFixed(0), 'tCO2e')); a('method', n, 'potentially creditable', x.net.toFixed(0), 'tCO2e'); a('method', n, 'simulated 5th percentile', x.range.p5.toFixed(0), 'tCO2e'); a('method', n, 'simulated 95th percentile', x.range.p95.toFixed(0), 'tCO2e'); a('method', n, 'sales if every unit sells', x.money.sales.toFixed(0), 'US$'); a('method', n, 'costs', x.money.cost.toFixed(0), 'US$'); a('method', n, 'net present value', x.money.npv.toFixed(0), 'US$'); a('method', n, 'break-even price', x.money.breakEven === null ? '' : x.money.breakEven.toFixed(2), 'US$ per credit'); a('method', n, 'net present value, 5th percentile', x.sim.npv.p5.toFixed(0), 'US$'); a('method', n, 'net present value, 95th percentile', x.sim.npv.p95.toFixed(0), 'US$'); a('method', n, 'break-even price, 5th percentile', Number.isFinite(x.sim.breakEven.p5) ? x.sim.breakEven.p5.toFixed(2) : 'no credits', 'US$ per credit'); a('method', n, 'break-even price, 95th percentile', Number.isFinite(x.sim.breakEven.p95) ? x.sim.breakEven.p95.toFixed(2) : 'no credits', 'US$ per credit'); a('method', n, 'simulated cases with a gain', (x.sim.gain * 100).toFixed(0), '%'); a('method', n, 'maturity', x.maturity, ''); }
  for (const o of E.plans(stats, meta, params)) { const t = 'Verra VM0048, highest risk first, ' + o.ha.toFixed(1) + ' hectares', q = band(stats, params, { id: 'vm0048', ha: o.ha }), b = (k, v, u) => a('return by forest protected', t, k, v.toFixed(0), u); b('net present value', o.methods[0].money.npv, 'US$'); b('5th percentile', q.npv.p5, 'US$'); b('95th percentile', q.npv.p95, 'US$'); b('simulated cases with a gain', q.gain * 100, '%'); }
  if (cf) for (const k in cf.ha_yr) a('stress test 2020-2025', BASE[k] ? BASE[k][0] : 'Observed', 'clearing', cf.ha_yr[k].toFixed(2), 'hectares a year');
  for (const k in params) a('assumption', k === 'source' ? 'Clearing record' : E.labels[k], '', params[k], ''); LIMITS.forEach(t => a('limit', t, '', '', '')); SOURCES.forEach(s => a('source', s[0], s[1], '', s[2]));
  return r.map(x => x.map(cell).join(',')).join('\n');
}
function printReport() {
  let p = $('report'); if (!p) { p = document.createElement('article'); p.id = 'report'; document.body.prepend(p); }
  p.innerHTML = `<h1>CarbonWorth AI: ${esc(name)}</h1><p>${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}. Exploratory screening, not a certified result.</p><p>${verdict().join('. ')} ${(b => b ? `Likely range of this plan: ${usdR(band(stats, params, b).npv)}. A likely range holds nine of ten simulated cases.` : '')(bestOf(stats, params))}</p><h2>Results by method</h2><table><thead><tr><th>Method</th><th>Status</th><th class="n">Physical effect (tCO₂e)</th><th class="n">Potentially creditable</th><th class="n">Likely range</th><th class="n">Sales</th><th class="n">Costs</th><th class="n">Net present value, likely range</th><th class="n">Break-even</th></tr></thead><tbody>${allMethods().map(x => `<tr><td>${METHODS[x.id].name}</td><td>${x.maturity}</td><td class="n">${short(x.gross)}</td><td class="n">${short(x.net)}</td><td class="n">${shortR(x.range)}</td><td class="n">${usdS(x.money.sales)}</td><td class="n">${usdS(x.money.cost)}</td><td class="n">${usdR(x.sim.npv)}</td><td class="n">${x.money.breakEven === null ? 'None' : price(x.money.breakEven)}</td></tr>`).join('')}</tbody></table><h2>Assumptions</h2><table><tbody>${Object.keys(params).map(k => `<tr><td>${k === 'source' ? 'Clearing record' : E.labels[k]}</td><td>${params[k] === 'prodes' ? 'PRODES' : params[k] === 'gfw' ? 'Global Forest Watch' : params[k]}</td><td>${HELP[k]}</td></tr>`).join('')}</tbody></table><h2>Limits</h2><ul>${LIMITS.map(t => `<li>${t}</li>`).join('')}</ul><h2>Sources</h2><ul>${SOURCES.map(s => `<li>${s[0]}: ${s[1]}. ${s[2]}</li>`).join('')}</ul>`;
  print();
}
function methodsText() {
  const t = meta.risk_test.test, b = meta.biomass_percentiles_t_ha, e = E;
  return `<h2 id="methods-title">Methods and sources</h2><p>CarbonWorth AI answers one question: does the public evidence justify a paid project study? It has no login, no fee and no analytics.</p>
  <h3>Area</h3><p>Every number comes from a 30 m grid in an equal-area projection. A map cell counts when its center falls inside the boundary. Holes are left out and overlapping polygons count once.</p>
  <h3>Clearing risk model</h3><p>A gradient-boosted tree model reads ${meta.risk_test.predictors.length} public map predictors. The strongest is distance to clearing in the previous five years. Tested on 2020–2025, its area under the curve was ${t.ai_model.auc} (95% interval ${to(...t.ai_model.auc_95, x => x.toFixed(2))}), against ${t.edge_benchmark.auc} (${to(...t.edge_benchmark.auc_95, x => x.toFixed(2))}) for distance to the forest edge. Intervals resample ${t.bootstrap.blocks} blocks of 10 km. The model sets where clearing is likely. The amount comes from the 2016–2025 average, because the model alone predicted only ${pct(t.quantity_ratio_predicted_to_observed, 0)} of the clearing seen in the test years.</p>
  <h3>Forest carbon</h3><p>The European Space Agency map gives a median of ${num(b[1])} metric tons of dry biomass per hectare in ten-year forest. Carbon is 47% of biomass, and roots add 22.1%. The loss per hectare subtracts pasture biomass. Field plots in Paragominas found ${e.FIELD.burned} metric tons of carbon per hectare in logged and burned forest, ${e.FIELD.logged} in logged forest and 204.8 in undisturbed forest. The map average lies between the first two, so undisturbed forest may store about twice what this tool assumes.</p>
  <h3>Regrowth</h3><p>The starting value is 1.3 metric tons of carbon per hectare a year above ground, published for the northeastern Amazon. Disturbed stands regrow at 0.8 and southeastern stands at 1.8. The local satellite record suggests faster growth. It mixes old remnants with young forest, so the published value stays.</p>
  <h3>Ranges</h3><p>A likely range holds nine of ten of 2,000 simulated cases. Each case draws the project effect, with an 8 in 44 chance of none, leakage, municipal clearing with the error seen in past forecasts, the share held by each risk group, carbon stock, growth, natural regrowth, credit price, protection cost and restoration cost. For an uploaded area it also draws the error of the risk map in test blocks of similar size. A 95% interval comes from resampling 10 km blocks of the map.</p><p>Some numbers have no range. Forest, clearing and loss areas are counts of map cells, and no field sample covers this municipality. The ranges also leave out future policy, legal risk and costs not counted here.</p>
  <h3>Sources</h3><ul class="list">${SOURCES.map(s => `<li>${s[0]}: <a href="${s[2]}" target="_blank" rel="noopener">${s[1]}</a></li>`).join('')}</ul>
  <h3>Methods and limits in full</h3><p><a href="https://github.com/abrandaojr/paragominas-carbon-potential" target="_blank" rel="noopener">Code, tests and method record on GitHub</a>. ${LIMITS.join(' ')}</p>`;
}

async function init() {
  if (!window.Worker || !window.DecompressionStream) throw Error('This browser is too old for the analysis. Use a current version of Chrome, Edge, Firefox or Safari.');
  const r = await fetch('data/pilot.json'); if (!r.ok) throw Error('The municipal results did not load.'); meta = await r.json(); stats = meta.stats;
  const q = await fetch('data/story.json'); if (!q.ok) throw Error('The municipal results did not load.'); story = await q.json(); compute(); tell(); timeline();
  map = L.map('map', { scrollWheelZoom: false, zoomSnap: .25 }); L.control.scale().addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  outline = L.geoJSON(meta.boundary, { style: { color: '#252A2D', weight: 1.5, fillOpacity: 0 } }).addTo(map); map.fitBounds(outline.getBounds(), { padding: [10, 10] });
  $('deep').innerHTML = SECTIONS.map(([i, t]) => `<details class="deep" data-deep="${i}"><summary>${t}</summary><div></div></details>`).join(''); draw(); show('simple');
  worker = new Worker('worker.js'); worker.onmessage = ({ data }) => { if (data.type === 'progress') say(data.text); if (data.type === 'analysis' && data.request === request) finish(data.stats); if (data.type === 'error' && data.request === request) { say(data.message, true); busy(false); } };
  worker.onerror = () => { say('The local analysis stopped. Reload the page and try again.', true); busy(false); }; worker.postMessage({ type: 'init', meta });
  $('deep').addEventListener('toggle', async e => { const d = e.target; if (!d.dataset.deep || !d.open) return; if (d.dataset.deep === 'test') { fill(d); try { await loadTable(); } catch (x) { d.lastElementChild.innerHTML = `<p class="error-text">${x.message}</p>`; return; } } fill(d); }, true);
  const bar = () => { const h = document.documentElement; $('progress').style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, $('check').offsetTop - innerHeight * .5))})`; }; addEventListener('scroll', bar, { passive: true }); bar();
  document.addEventListener('click', e => { const l = e.target.closest('[data-layer]'), d = e.target.closest('[data-do]'); if (l) { show(l.dataset.layer); if (l.closest('#deep')) $('check').querySelector('.tool').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }
    if (d) ({ print: async () => { printReport(); }, json: async () => { await loadTable(); save('carbonworth_analysis.json', JSON.stringify(report(), null, 2), 'application/json'); }, csv: async () => save('carbonworth_tables.csv', '\uFEFF' + csv(), 'text/csv;charset=utf-8'), defaults: async () => { params = { ...E.defaults }; compute(); draw(); } })[d.dataset.do]().catch(x => say(x.message, true)); });
  $('deep').addEventListener('change', e => { const k = e.target.dataset.p; if (!k) return; const old = params[k], forms = () => [...$('deep').querySelectorAll('.adjust')], at = forms().indexOf(e.target.closest('.adjust')), box = forms()[at].querySelector('.error-text'); try { const v = k === 'source' ? e.target.value : e.target.value === '' ? '' : Number(e.target.value); E.validate({ ...params, [k]: v }); params = { ...params, [k]: v }; compute(); draw(); const a = forms()[at]; const f = a.querySelector(`[data-p="${k}"]`); f.focus({ preventScroll: true }); } catch (x) { box.textContent = x.message; e.target.setAttribute('aria-invalid', 'true'); params[k] = old; } });
  $('file').addEventListener('change', e => { const f = e.target.files[0]; handle(f); e.target.value = ''; }); const drop = $('drop');
  for (const t of ['dragover', 'drop']) addEventListener(t, e => e.preventDefault()); $('map').addEventListener('dragover', () => drop.classList.add('over')); for (const z of [drop, $('map')]) { z.addEventListener('dragover', () => drop.classList.add('over')); z.addEventListener('dragleave', () => drop.classList.remove('over')); z.addEventListener('drop', e => { drop.classList.remove('over'); handle(e.dataTransfer.files[0]); }); }
  $('sample').onclick = () => run(async () => analyze({ feature: turf.bboxPolygon([-47.8, -3.5, -47.52, -3.28]), found: 1, dropped: 0 }, 'Example area')); $('reset').onclick = reset;
  $('about').onclick = () => { $('methods-body').innerHTML = methodsText(); $('methods').showModal(); };
  let last = width(), timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (Math.abs(width() - last) > 12) { last = width(); draw(); } }, 150); });
  document.documentElement.dataset.ready = '1';
}
init().catch(e => { say(e.message, true); document.body.classList.add('failed'); });
