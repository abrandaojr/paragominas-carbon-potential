'use strict';
const $ = id => document.getElementById(id), E = CarbonWorth, C = Charts, esc = C.esc;
const num = (n, d = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n);
const sig = n => { const a = Math.abs(n); if (a < 1000) return Math.round(n); const k = Math.pow(10, Math.floor(Math.log10(a)) - 2); return Math.round(n / k) * k; };
const short = n => { const a = Math.abs(n); return a >= 1e6 ? num(n / 1e6, a >= 1e7 ? 1 : 2) + ' million' : a >= 1e4 ? num(sig(n)) : num(n, a < 10 && a > 0 ? 1 : 0); };
const area = n => n > 0 && n < 10 ? num(n, 2) : n < 1000 ? num(n, n < 100 ? 1 : 0) : num(sig(n)), ha = n => area(n) + ' hectares';
const usd = (n, d = 0) => (n < 0 ? '−' : '') + 'US$' + num(Math.abs(n), d), usdS = n => (n < 0 ? '−' : '') + 'US$' + short(Math.abs(n)), price = n => 'US$' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const pct = (n, d = 1) => num(n * 100, d) + '%';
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
const STEPS = [['land', 'Land'], ['risk', 'Risk'], ['credits', 'Credits'], ['money', 'Money'], ['trust', 'Trust'], ['next', 'Next step']];
const LAYERS = {
  simple: { t: 'What is on the land in 2025', k: [[1, 'Forest 10 years or older'], [2, 'Young or damaged forest'], [3, 'Old pasture that was once forest']], x: 'No color: farms, towns, water and other land' },
  land: { t: 'Land cover in 2025', k: [[1, 'Forest standing at least 10 years'], [2, 'Younger or recently disturbed forest'], [3, 'Pasture cleared at least 10 years ago'], [4, 'Pasture with recent forest'], [5, 'Pasture, no forest record'], [6, 'Crops and other uses'], [7, 'Other native vegetation'], [8, 'Water']] },
  prodes: { t: 'Clearing mapped by PRODES', k: [[1, '2008–2013'], [2, '2014–2019'], [3, '2020–2025']] }, gfw: { t: 'Tree cover loss, Global Forest Watch', k: [[1, '2001–2007'], [2, '2008–2015'], [3, '2016'], [4, '2017–2025']] },
  overlap: { t: 'Where the sources agree, 2016–2025', k: [[1, 'Both, dates within one year'], [2, 'Both, dates further apart'], [3, 'PRODES only'], [4, 'Global Forest Watch only, cleared before 2016'], [5, 'Global Forest Watch only, still forest in 2025'], [6, 'Global Forest Watch only, other causes']] },
  risk: { t: 'Where forest is most likely to be cleared next (model, after 2025)', k: [[1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Very high']] },
  screens: { t: 'Areas that need a rights or legal check', k: [[5, 'Conservation unit'], [4, 'Indigenous land'], [1, 'Rural settlement'], [2, 'Undesignated public forest'], [3, 'Federal embargo']] }
};
let meta, stats, result, table = null, params = { ...E.defaults }, step = 'land', layer = 'simple', map, outline, picked, image, worker, request = 0, geometry = null, name = 'Paragominas', upload = null, cf = null, libs = null;
const whole = () => geometry === null, total = () => stats.land_ha.reduce((a, b) => a + b, 0);
const say = (t, bad = false) => { $('status').textContent = t; $('status').classList.toggle('error', bad); };
const width = () => Math.max(290, Math.min(720, $('panel').clientWidth || 340));

const everyMethod = () => [...result.conservation.methods.map(x => ({ ...x, k: 'c' })), ...result.restoration.methods.map(x => ({ ...x, k: 'r' }))];
const pays = x => x.net > 0 && x.money.breakEven && x.money.breakEven <= E.ranges[x.k + 'Price'][2];
function headline() {
  const here = whole() ? 'Paragominas' : 'this area', any = everyMethod().some(x => x.net > 0), good = everyMethod().some(pays);
  $('headline').textContent = `Is forest carbon in ${here} ready to buy?`;
  $('answer').innerHTML = !any ? '<b>No.</b> The public maps leave no credits to sell here.' : good ? '<b>Maybe.</b> At least one way of counting credits covers its costs at 2026 prices. A field study must confirm it.' : '<b>Not yet.</b> The land could produce credits, but each one would cost more than buyers paid in 2026.';
}
const trio = a => '<div class="trio">' + a.map(([v, t]) => `<div><strong>${v}</strong><span>${t}</span></div>`).join('') + '</div>';
const fig = (svg, cap) => `<figure>${svg}<figcaption>${cap}</figcaption></figure>`;
const COLORS = () => meta.colors.land;

/* Technical detail, closed until the reader opens it */
const DEEP = {
  land() {
    const l = stats.land_ha, c = COLORS(), t = total(), f = stats.forest_flags_ha, d = stats.candidate_flags_ha, labels = ['Conservation unit', 'Indigenous land', 'Quilombola territory (Afro-Brazilian community land)', 'Rural settlement', 'Undesignated public forest', 'Federal environmental embargo'];
    return `<h2>${t ? pct((l[1] + l[2]) / t, 0) : '0%'} of the area is forest, and ${pct(t ? l[1] / t : 0, 0)} meets a ten-year forest test</h2>
    ${fig(C.share(width(), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => ({ v: l[i], c: c[i] || '#C9CCCA', t: ['', 'Forest standing at least 10 years', 'Younger or recently disturbed forest', 'Pasture cleared at least 10 years ago', 'Pasture with forest in the last 10 years', 'Pasture with no forest record', 'Crops and other uses', 'Other native vegetation', 'Water', 'No data'][i] })), t || 1, area), `Hectares in 2025. ${ha(t)} counted on a 30 m grid. MapBiomas Collection 11, 1985–2025, and PRODES, 2008–2025.`)}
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
    <div class="seg" role="group" aria-label="Map layer">${[['overlap', 'Agreement'], ['prodes', 'PRODES'], ['gfw', 'Global Forest Watch']].map(([k, x]) => `<button type="button" data-layer="${k}" aria-pressed="${layer === k}">${x}</button>`).join('')}</div>
    ${either > 0 ? `<p>Most of what PRODES maps is also in Global Forest Watch${o.prodes > 0 ? ` (${pct(o.both / o.prodes, 0)})` : ''}. The reverse does not hold${o.gfw > 0 ? ` (${pct(o.both / o.gfw, 0)})` : ''}, because the two maps record different events.</p>
    ${o.both > 0 ? `<h3>Where they agree (hectares)</h3>${list([[g[1], 1, 'Same place, dates within one year', 'Both saw the clearing at about the same time.'], [g[2], 2, 'Same place, dates further apart', 'Global Forest Watch keeps one loss date per map cell. PRODES dates the clearing. A fire or logging can come years before the clearing, so the first date can be older.']])}` : ''}
    ${po > 0 ? `<h3>Only in PRODES, and why (hectares)</h3>${list([[g[3], 3, 'Loss recorded before 2016', 'Global Forest Watch had already used its single date for that cell, often for damage before the clearing.'], [g[4], 3, 'Edges of shared clearings', 'PRODES polygons are drawn by analysts and pass slightly beyond the 30 m cells.'], [g[5], 3, 'No cause found', 'Includes cells with less than 30% tree cover in 2000, which this comparison leaves out of Global Forest Watch.']])}` : ''}
    ${go_ > 0 ? `<h3>Only in Global Forest Watch, and why (hectares)</h3>${list([[g[6], 4, 'Land PRODES had mapped as cleared before 2016', 'PRODES counts old-growth clearing once and then masks the land. Global Forest Watch also counts the loss of regrowth or planted trees.'], [g[7], 5, 'Still forest in 2025', `MapBiomas shows standing forest, which fits fire, logging or storm damage without conversion.${o.gfw_only_2016_still_forest > 0 ? ` Of this area, ${ha(o.gfw_only_2016_still_forest)} are dated 2016.` : ''}`], [g[8], 6, 'Edges of PRODES clearings', 'Cells within 60 m of a PRODES polygon.'], [g[9], 6, 'Small or late clearings', 'Patches under 6.25 hectares, below the PRODES mapping size, or clearings that INPE lists in separate files.'], [g[10], 6, 'No cause found', 'Larger patches that need a check on satellite images.']])}` : ''}
    <p class="call"><b>What this means for a buyer.</b> PRODES fits a baseline for clearing. Global Forest Watch adds a warning about fire and degradation, which PRODES leaves out. Using all its loss as clearing would inflate a conservation baseline.</p>
    <p class="small">Causes come from map overlays, tested in a fixed order, and are not field findings. ${whole() ? `Across the shared area, ${pct(t.within_one_year, 0)} of dates fall within one year; PRODES is later by two years or more in ${pct(t.prodes_later_by_2_or_more, 0)}.` : ''} PRODES years run from August to July. Global Forest Watch uses calendar years.</p>` : ''}
    <figure>${C.years(w, a, x => area(x), 'prodes_ha', C.colors.P, 'Clearing, PRODES (hectares)')}${C.years(w, a, x => area(x), 'gfw_ha', C.colors.V, 'Tree cover loss, Global Forest Watch (hectares)')}<figcaption>Vertical scales differ. PRODES is the clearing monitor of Brazil’s National Institute for Space Research (INPE).</figcaption></figure>
    <details><summary>What each number leaves out</summary><ul><li>PRODES areas are mapped polygons, not the official annual rate, which adjusts for cloud and other gaps.</li><li>PRODES has no annual polygons here before 2008. Those years are blank, not zero.</li><li>${ha(stats.residual_ha)} appear in PRODES as residual clearing, found after the year it happened. They are not assigned to a year.</li><li>${ha(stats.authorized_clearing_ha)} of 2016–2025 clearing fall inside areas with a federal clearing permit record. Permitted clearing is not unplanned clearing.</li><li>Agreement between maps is not accuracy. No field sample supports these areas.</li></ul></details>
    <details><summary>Annual table</summary><div class="scroll"><table><thead><tr><th>Year</th><th class="n">PRODES (hectares)</th><th class="n">Global Forest Watch (hectares)</th></tr></thead><tbody>${Object.keys(a).reverse().map(y => `<tr><td>${y}</td><td class="n">${a[y].prodes_ha === null ? 'No data' : num(a[y].prodes_ha, 1)}</td><td class="n">${num(a[y].gfw_ha, 1)}</td></tr>`).join('')}</tbody></table></div></details>`;
  },
  protect() {
    const c = result.conservation, t = meta.risk_test.test, w = width(), m2 = c.methods[1];
    return `<h2>${c.rate > 0 ? `Without a project, the model expects ${ha(c.rate)} of clearing a year` : 'The model finds no forest exposed to clearing here'}</h2>
    ${trio([[ha(stats.forest_open_ha), 'forest that could enter a project'], [num(c.ef) + ' tCO₂e', 'released per hectare cleared (metric tons of carbon dioxide equivalent)'], [short(c.base) + ' tCO₂e', `expected emissions in ${params.cYears} years`]])}
    ${cards('conservation')}
    ${m2.net <= 0 && c.base > 0 ? `<p class="call"><b>Market leakage decides the M002 result.</b> Of the land cleared in 2016–2022, ${pct(c.known, 0)} had become pasture, crops or mining by 2025. The method assumes that much of the avoided beef and soy is produced elsewhere. With a ${params.market}% factor nothing remains; a project must document lower leakage or offset lost production.</p>` : ''}
    <h3>How good is the risk model?</h3>
    <p>The model learned from 2014–2019 and was tested on 2020–2025. The riskiest tenth of the forest held ${pct(t.ai_model.share_of_clearing_in_top_tenth, 0)} of the actual clearing, against ${pct(t.edge_benchmark.share_of_clearing_in_top_tenth, 0)} for a rule based only on distance to the forest edge. At the scale of 1 km the match with real clearing is weak (correlation ${t.ai_model.correlation_1km}), so small areas carry more error.</p>
    <details><summary>What drives the volume</summary>${fig(C.tornado(w, E.tornado(stats, meta, params, 'vm0048'), c.methods[0].net, short, spread), 'Potentially creditable units under VM0048 when one assumption changes. The green mark is the current value; t means metric tons, per hectare.')}</details>${inputs(['source', 'cYears', 'effect', 'displaced', 'market', 'buffer'])}`;
  },
  restore() {
    const r = result.restoration, b = meta.natural_regrowth, w = width();
    return `<h2>${stats.candidate_open_ha > 0 ? `${ha(stats.candidate_open_ha)} of pasture pass the first restoration screens` : 'No pasture here passes the first restoration screens'}</h2>
    ${trio([[ha(r.ha), `enrolled, ${params.enrolled}% of the candidate pasture`], [num(r.perHa, 1) + ' tCO₂e', 'removed per hectare a year as forest regrows'], [pct(r.naturalShare), 'of comparable pasture regrew without a carbon project']])}
    <p>Candidate land is pasture in 2025, was once forest and shows no forest or clearing in 2016–2025. That does not make it available: owners, cattle and food production are already there.</p>
    ${cards('restoration')}
    <p class="call"><b>Moved cattle can cancel the gain.</b> One hectare of standing forest stores as much carbon as ${num(E.density(meta.stats.biomass_open_t_ha) / r.perHa, 0)} years of regrowth on one hectare. The current scenario assumes that ${params.grazing}% of the enrolled pasture reappears as new clearing. No local survey supports that value, so it is the first evidence to request.</p>
    <details><summary>What drives the volume</summary>${fig(C.tornado(w, E.tornado(stats, meta, params, 'vm0047'), r.methods[0].net, short, spread), 'Potentially creditable units under VM0047 when one assumption changes. The green mark is the current value; t means metric tons, per hectare.')}</details>
    <details><summary>How regrowth without a project was measured</summary><p>Pasture mapped as pasture in every year from ${b[0].pasture_years.replace('-', ' to ')} covered ${ha(b[0].pasture_ha)}; ${pct(b[0].share)} was forest in ${b[0].forest_in}. For ${b[1].pasture_years.replace('-', '–')} pasture, ${pct(b[1].share)} was forest in ${b[1].forest_in}. This municipal share stands in for the matched control plots that VM0047 and Isometric require.</p></details>${inputs(['rYears', 'enrolled', 'growth', 'grazing', 'buffer'])}`;
  },
  test() {
    const w = width(), p = table && table.placebo;
    if (!p) return '<h2>Loading the stress test</h2>';
    const a = p[0], b = p[1], f = area, rowsOf = q => Object.entries(q.methods).map(([k, v]) => ({ t: BASE[k][0], v: v.baseline_ha_yr }));
    let own = '';
    if (!whole()) {
      if (cf) { const rows = Object.keys(BASE).filter(k => cf.ha_yr[k] !== undefined).map(k => ({ t: BASE[k][0], v: cf.ha_yr[k] })), obs = cf.ha_yr.observed, worst = rows.filter(r => r.v > obs).sort((x, y) => y.v - x.v)[0], ef = result.conservation.ef;
        own = `<h3>Your area as a project that changed nothing, 2020–2025</h3>${fig(C.dots(w, rows, obs, x => num(x, 1), 'Observed'), 'Hectares cleared per year, predicted by each method for your boundary. The orange mark is what PRODES mapped.')}<p>${worst ? `${worst.t} would have credited ${short((worst.v - obs) * 6 * ef)} tCO₂e over six years with no project effect, about ${usdS((worst.v - obs) * 6 * ef * params.cPrice)} at the current price.` : 'No method would have credited this area without a real effect in this period.'}</p>${stats.forest_2008_ha < 500 ? '<p class="small">Your area has less than 500 hectares of forest, below the size used in the test. Read these values as indicative.</p>' : ''}`; }
      else own = '<p>The boundary holds no forest to test.</p>';
    }
    const claim = result.conservation, hist = meta.quantity.prodes.mean_ha_yr * meta.quantity.prodes.share_on_ten_year_forest * stats.risk_share_open * claim.ef * params.cYears;
    return `<h2>When clearing was falling, a historical average overstated it by ${num(a.methods.historical_mean.net_bias_percent)}%</h2>
    <p>Researchers who questioned REDD+ credits (payments for reducing forest clearing) asked one thing: what would have happened without the project? This test applies their methods to ${num(a.cells)} blocks of 5 km in Paragominas, each treated as a project that did nothing. Any predicted clearing above the observed amount would have become false credits.</p>${own}
    ${fig(C.dots(w, rowsOf(a), a.observed_ha_yr, f, 'Observed'), `Test 1, start in 2014, reference years ${a.reference.replace('-', '–')}. Clearing had fallen by then. Hectares per year across all blocks.`)}
    ${fig(C.dots(w, rowsOf(b), b.observed_ha_yr, f, 'Observed'), `Test 2, start in 2020, reference years ${b.reference.replace('-', '–')}. Clearing then rose, and every method predicted too little in total.`)}
    <h3>The right total can still pay the wrong place</h3>
    <div class="scroll"><table class="stack"><thead><tr><th>Method</th><th class="n">False credits, start 2014</th><th class="n">False credits, start 2020</th></tr></thead><tbody>${Object.keys(BASE).map(k => `<tr><th scope="row">${BASE[k][0]}<br><span class="small">${BASE[k][1]}</span></th>${[a, b].map(q => `<td class="n" data-h="Start ${q.start}">${q.methods[k] ? pct(q.methods[k].false_credit_share_of_baseline, 0) : 'Not run'}</td>`).join('')}</tr>`).join('')}</tbody><caption>Share of each baseline above observed clearing, summed over blocks. The 2014 risk allocation needs clearing dates before 2008, which PRODES does not have here.</caption></table></div>
    <h3>What published studies would imply here</h3>
    <div class="scroll"><table class="stack"><thead><tr><th>Study and finding</th><th class="n">Real reductions (tCO₂e)</th><th class="n">Value</th></tr></thead><tbody>${[['A claim that stops all expected clearing', 1, ''], ['Probst and others, 2024: 25% of avoided-deforestation credits were real', .25, 'https://doi.org/10.1038/s41467-024-53645-z'], ['Swinfield and others, 2026: claims were 10.7 times the supported effect', 1 / 10.7, 'https://doi.org/10.1038/s41467-026-71552-3'], ['West and others, 2023: 7% of expected offsets', 6.4 / 90.5, 'https://doi.org/10.1126/science.ade3535']].map(([t, k, u]) => `<tr><th scope="row">${u ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t}</th><td class="n" data-h="Real reductions, tCO₂e">${short(hist * k)}</td><td class="n" data-h="Value">${usdS(hist * k * params.cPrice)}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">These ratios describe older projects in several countries and are not forecasts for Paragominas. The West 2023 study is disputed: <a href="https://arxiv.org/abs/2312.06793" target="_blank" rel="noopener">Mitchard and others</a> report errors in its data and matching. The estimate under Credits assumes a 47% effect, the average in <a href="https://doi.org/10.1111/cobi.13970" target="_blank" rel="noopener">Guizar-Coutiño and others, 2022</a>.</p>
    <details><summary>Studies behind each test</summary><ul><li><a href="https://doi.org/10.1073/pnas.2004334117" target="_blank" rel="noopener">West, Börner, Sills and Kontoleon, 2020</a>: synthetic controls for 12 projects in the Brazilian Amazon.</li><li><a href="https://doi.org/10.1016/j.gloenvcha.2024.102863" target="_blank" rel="noopener">West, Bomfim and Haya, 2024</a>: the choice of baseline method changed the baseline of the same project.</li><li><a href="https://doi.org/10.1111/cobi.13970" target="_blank" rel="noopener">Guizar-Coutiño and others, 2022</a>: matched pixels for 40 projects in 9 countries.</li><li><a href="https://doi.org/10.1093/ajae/aay028" target="_blank" rel="noopener">Simonet and others, 2019</a>: difference in differences for a project in Pará.</li></ul><p>CarbonWorth applies the family of each method to PRODES data. It does not reproduce the original studies, their covariates or their project boundaries.</p></details>`;
  },
  money() {
    const all = [...result.conservation.methods.map(x => ({ ...x, k: 'c' })), ...result.restoration.methods.map(x => ({ ...x, k: 'r' }))], w = width(), tg = targeted();
    const ok = all.filter(x => x.money.breakEven && x.money.breakEven <= E.ranges[x.k + 'Price'][2]).length;
    return `<h2>${ok ? `${ok} of 5 methods break even at prices seen in 2026` : 'No method breaks even at prices seen in 2026'}</h2>
    ${fig(C.price(w, all.map(x => ({ t: METHODS[x.id].name.replace(' with module VMD0055', '').replace('Afforestation/Reforestation', 'A/R*'), v: x.money.breakEven, lo: E.ranges[x.k + 'Price'][0], hi: E.ranges[x.k + 'Price'][2] })), price), `Dots show the price per credit that covers costs at a ${params.discount}% discount rate. Bars show average prices of low- and high-rated credits, third quarter of 2026 (Sylvera, cited by Kyroq). *A/R: afforestation and reforestation.`)}
    <div class="scroll"><table class="stack"><thead><tr><th>Method</th><th class="n">Potentially creditable units</th><th class="n">Sales if every unit sells</th><th class="n">Costs</th><th class="n">Net present value</th></tr></thead><tbody>${all.map(x => `<tr><th scope="row">${METHODS[x.id].name}</th><td class="n" data-h="Potentially creditable units">${short(x.net)}</td><td class="n" data-h="Sales if every unit sells">${usdS(x.money.sales)}</td><td class="n" data-h="Costs">${usdS(x.money.cost)}</td><td class="n" data-h="Net present value">${usdS(x.money.npv)}</td></tr>`).join('')}</tbody><caption>Conservation: ${params.cYears} years at ${price(params.cPrice)} per credit. Restoration: ${params.rYears} years at ${price(params.rPrice)}. Methods are alternatives. Do not add them.</caption></table></div>
    ${whole() && tg ? `<p class="call"><b>A smaller, riskier area costs less per credit.</b> The riskiest tenth of ten-year forest, ${ha(tg.ha)}, carries ${pct(tg.share, 0)} of modeled clearing. Protecting only that part lowers the VM0048 break-even price from ${price(all[0].money.breakEven)} to ${price(tg.be)} per credit, before any clearing shifts to the forest left out.</p>` : ''}
    <h3>From carbon in the field to credits a buyer can purchase</h3>
    <ol class="list"><li><b>Physical potential:</b> the effect of the project before deductions, shown in the first bar of each method.</li><li><b>Potentially creditable:</b> what remains after leakage, uncertainty and buffer. A verifier has not confirmed it.</li><li><b>Marketable:</b> not established. It needs land and carbon rights, registration, verified issuance and a signed purchase commitment.</li></ol>
    <p class="small">Costs cover field work, validation, verification and published Verra fees. Gold Standard, Isometric and Equitable Earth program fees are not included. Land purchase, lost farm income, taxes, community payments and financing are also missing, so true break-even prices are higher.</p>${inputs(['cPrice', 'rPrice', 'protect', 'plant', 'discount'])}`;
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
const deep = (title, id) => `<details class="deep" data-deep="${id}"><summary>${title}</summary><div>${DEEP[id]().replace(/<h3/g, '<h4').replace(/h3>/g, 'h4>').replace(/<h2/g, '<h3').replace(/h2>/g, 'h3>')}</div></details>`;
/* One hundred squares: the same picture explains land and credits */
function hundred(items, label) {
  const sum = items.reduce((a, i) => a + i.v, 0) || 1, n = items.map(i => Math.floor(i.v / sum * 100));
  const rest = items.map((i, k) => [i.v / sum * 100 - n[k], k]).sort((a, b) => b[0] - a[0]); for (let k = 0, left = 100 - n.reduce((a, b) => a + b, 0); k < left; k++) n[rest[k][1]]++;
  let q = 0; const cells = items.flatMap((i, k) => Array.from({ length: n[k] }, () => `<i class="${i.c ? '' : 'empty'}" style="${i.c ? 'background:' + i.c + ';' : ''}animation-delay:${q++ * 6}ms"></i>`)).join('');
  return `<figure class="hundred"><div class="squares" role="img" aria-label="${esc(label + ': ' + items.map((i, k) => n[k] + ' ' + i.t).join(', '))}">${cells}</div><ul>${items.map((i, k) => i.v > 0 ? `<li><i class="${i.c ? '' : 'empty'}" style="${i.c ? 'background:' + i.c : ''}"></i><b>${n[k] || '<1'}</b><span>${i.t}</span></li>` : '').join('')}</ul></figure>`;
}
const bars = (rows, f) => { const top = Math.max(...rows.map(x => x.v), 1e-9); return `<div class="bars">${rows.map(x => `<div><p><span>${x.t}</span><b>${f(x.v)}</b></p><i style="width:${Math.max(.5, x.v / top * 100)}%;background:${x.c}"></i></div>`).join('')}</div>`; };
const GREEN = '#173C34', ORANGE = '#B4500F', SAGE = '#8FAFA5';

/* One question, one picture and one short answer per screen */
const VIEW = {
  land() {
    const l = stats.land_ha, c = COLORS(), t = total() || 1, old = l[1] / t;
    return `<h2>${old >= .005 ? `${num(old * 100)} of every 100 hectares are forest at least 10 years old` : 'This area has almost no forest older than 10 years'}</h2>
    ${hundred([{ v: l[1], c: c[1], t: 'forest 10 years or older' }, { v: l[2], c: c[2], t: 'young or damaged forest' }, { v: l[3], c: c[3], t: 'old pasture that was once forest' }, { v: t - l[1] - l[2] - l[3], t: 'farms, towns, water and other land' }], 'Each square is 1% of the area')}
    <p class="cap">Each square is 1% of the area. MapBiomas and PRODES maps, 2025.</p>
    <p class="say">Carbon projects here can do two things: <b>protect</b> the older forest, or let old pasture <b>grow back</b> into forest.</p>
    ${deep('See all land types and protected areas', 'land')}`;
  },
  risk() {
    const a = stats.annual, ys = Object.keys(a).filter(y => y >= 2016), yr = stats.overlap_ha.prodes / 10, day = yr / 365 / .714, ef = result.conservation.ef;
    return `<h2>${yr > 0 ? `${ha(yr)} of forest were cleared each year, on average` : 'No forest clearing was mapped here in 2016–2025'}</h2>
    ${yr > 0 ? `${fig(C.years(width(), Object.fromEntries(ys.map(y => [y, a[y]])), area, 'prodes_ha', ORANGE, 'Hectares of forest cleared per year'), 'PRODES, the satellite monitor of Brazil’s National Institute for Space Research, 2016–2025.')}
    <p class="say">${day >= 1 ? `That is about <b>${num(day)} soccer fields a day</b>. ` : ''}${ef > 0 ? `Clearing one hectare here releases about <b>${num(ef)} metric tons</b> of carbon dioxide.` : ''}</p>` : ''}
    <p class="say">The map shows where a computer model expects clearing next. Conservation credits only make sense where the forest is really at risk.</p>
    ${deep('Why do two satellite maps disagree?', 'change')}`;
  },
  credits() {
    const c = result.conservation.methods, r = result.restoration.methods, v = c[0], g = r[0], lo = Math.min(...r.map(x => x.net)), hi = Math.max(...r.map(x => x.net));
    const card = (title, text, x, big, parts) => `<section class="choice"><h3>${title}</h3><p class="big">${big}</p><p>${text}</p>${x.gross > 0 ? (x.raw > 0 ? hundred(parts, 'Of every 100 metric tons') + '<p class="cap">Of every 100 metric tons of carbon dioxide, under Verra rules.</p>' : '<p class="cap">Under Verra rules, the discounts are larger than the benefit.</p>') : ''}</section>`;
    const s = x => x.steps.map(q => q[1]), a = s(v), b = s(g), n = Math.round(v.net / (v.gross || 1) * 100);
    return `<h2>${v.raw > 0 ? `Only ${n} of every 100 tons protected would become credits` : 'Protecting this forest would leave no credits to sell'}</h2>
    <p class="say">One credit is one metric ton of carbon dioxide kept out of the air or taken out of it. Rules hold back part of the benefit, so that buyers do not pay for tons that may not be real.</p>
    ${card('Protect the forest', `credits in ${params.cYears} years`, v, short(v.net), [{ v: v.net, c: GREEN, t: 'become credits' }, { v: a[1], c: '#D9A679', t: 'lost when clearing moves elsewhere' }, { v: a[2], c: SAGE, t: 'kept in reserve for fires and other losses' }, { v: a[0], c: '#B9C4C0', t: 'removed because carbon is hard to measure' }])}
    ${card('Grow forest back', `credits in ${params.rYears} years, depending on the rulebook`, g, lo === hi ? short(lo) : short(lo) + ' to ' + short(hi), [{ v: g.net, c: GREEN, t: 'become credits' }, { v: b[2], c: '#D9A679', t: 'lost when cattle move and clear other forest' }, { v: b[3], c: SAGE, t: 'kept in reserve for fires and other losses' }, { v: b[0], c: '#B9C4C0', t: 'removed because growth is uncertain' }, { v: b[1], c: '#EDDE8E', t: 'would have grown back anyway' }])}
    ${v.net > 0 && c[1].net <= 0 ? '<p class="call"><b>The rulebook matters.</b> Another conservation rulebook, Equitable Earth M002, gives zero credits here. It assumes that most of the beef and soy lost will be produced on other land.</p>' : ''}
    <p class="small">These are estimates, not certified credits. The amount of clearing and cattle that moves elsewhere is an assumption. You can change it below.</p>
    ${deep('See the protection methods and change the assumptions', 'protect')}${deep('See the restoration methods and change the assumptions', 'restore')}`;
  },
  money() {
    const all = everyMethod(), v = all[0], best = all.filter(x => x.k === 'r' && x.money.breakEven).sort((a, b) => a.money.breakEven - b.money.breakEven)[0], good = all.some(pays), tg = whole() && targeted();
    const pair = (title, x, k) => `<section class="choice"><h3>${title}</h3>${x && x.money.breakEven ? bars([{ t: 'A credit must sell for', v: x.money.breakEven, c: ORANGE }, { t: 'The best-rated credits sold for', v: E.ranges[k][2], c: GREEN }], price) : '<p>No credits are left to sell.</p>'}</section>`;
    return `<h2>${!all.some(x => x.net > 0) ? 'There are no credits to sell here' : good ? 'At least one option could cover its costs' : 'Today, a credit would cost more than buyers pay'}</h2>
    ${pair('Protect the forest', v, 'cPrice')}${pair('Grow forest back, cheapest option', best, 'rPrice')}
    <p class="cap">US dollars per credit. Average prices in the third quarter of 2026, from Sylvera, cited by Kyroq. Land purchase, taxes and payments to communities are not in the costs.</p>
    ${tg && tg.be && tg.be < v.money.breakEven ? `<p class="call"><b>Smaller can be better.</b> Protecting only the ${ha(tg.ha)} at highest risk would lower the price needed to <b>${price(tg.be)}</b> per credit, if clearing does not move to the rest of the forest.</p>` : ''}
    ${deep('See costs, sales and change prices', 'money')}`;
  },
  trust() {
    if (!table) return '<h2>Loading the test</h2>';
    const a = table.placebo[0], h = a.methods.historical_mean.baseline_ha_yr;
    return `<h2>In Paragominas, a forecast based on the past was ${num(h / a.observed_ha_yr, 1)} times too high</h2>
    ${bars([{ t: 'Clearing the forecast expected', v: h, c: ORANGE }, { t: 'Clearing satellites saw', v: a.observed_ha_yr, c: GREEN }], ha)}
    <p class="cap">Hectares a year in 2014–2019. The forecast is the 2008–2013 average. ${num(a.cells)} areas without a project, PRODES.</p>
    <p class="say">Credits are paid against a forecast: how much forest would fall <b>without</b> the project. If the forecast is too high, buyers pay for forest nobody was going to clear.</p>
    <p class="say">We tried six forecasting methods used in studies that questioned forest credits. For 2020–2025, all six were too low. No single method was right both times.</p>
    ${deep('See the six methods and the studies', 'test')}`;
  },
  next() {
    return `<h2>Pay for a field study before you pay for credits</h2>
    <div class="known"><section><h3>Seen on maps</h3><p>Where the forest and the pasture are, and where clearing happened.</p></section><section><h3>Estimated here</h3><p>Future clearing, number of credits, costs and prices.</p></section><section><h3>Not checked</h3><p>Who owns the land, whether communities agree, wildlife, and whether the credits were already sold.</p></section></div>
    <h3>Ask the seller for five things</h3>
    <ol class="ask"><li>Proof of land title and carbon rights</li><li>Proof that affected communities agreed and will share the benefits</li><li>Forest measurements taken in the field</li><li>The official clearing forecast for the project</li><li>A plan for the cattle and clearing that could move elsewhere</li></ol>
    <h3>Save your results</h3>
    <div class="actions"><button type="button" class="primary" data-do="print">Print or save as PDF</button><button type="button" data-do="csv">Spreadsheet (CSV)</button><button type="button" data-do="json">Full data (JSON)</button></div>
    <p class="small">The files list every source, assumption and limit. The data file leaves out your boundary.</p>
    ${deep('See the full checklist and the Pará state program', 'decide')}`;
  }
};
function spread(r) { const d = r.to > 1000 ? 0 : 1; return num(r.from, d) + ' to ' + num(r.to, d) + (r.text.startsWith('Forest regrowth') ? ' t of carbon a year' : r.text.startsWith('Forest carbon') ? ' t of carbon' : r.text.startsWith('Municipal') ? ' hectares a year' : '%'); }
function cards(kind) {
  return result[kind].methods.map(x => { const m = METHODS[x.id], z = x.range;
    return `<article class="method"><header><h3>${m.name}</h3><span class="state ${x.maturity[0] === 'I' ? 'low' : ''}">${x.maturity}</span></header><p class="big">${short(x.net)} <small>${x.net === 1 ? 'credit' : 'credits'}</small></p><p class="small">Nine of ten simulated cases fall between ${short(z.p5)} and ${short(z.p95)}. ${z.zero > .005 ? pct(z.zero, 0) + ' leave nothing to credit. ' : ''}${x.net ? usdS(x.money.sales) + ' in sales at ' + price(kind === 'conservation' ? params.cPrice : params.rPrice) + ' per credit.' : ''}</p>${x.gross > 0 ? C.fall(width(), x.gross, x.steps, x.net, short) : ''}<details><summary>Rules applied and evidence missing</summary><ul><li>${m.why}</li><li>${m.gap}</li><li>Version: ${m.version}. Unit: ${m.unit}.</li><li>${m.ccp} Status checked December 28, 2026.</li><li><a href="${m.url}" target="_blank" rel="noopener">Official document</a></li></ul></details></article>`; }).join('') + `<p class="small">One credit equals one metric ton of carbon dioxide equivalent (tCO₂e). These methods are alternatives for the same land. Do not add them.</p>`;
}
const HELP = { source: 'Sets the municipal clearing rate', cYears: 'years; a VMD0055 baseline lasts 6', effect: '%; published average 47, range 24–68', displaced: '%; assumption, no local survey', market: '%; M002 uses 90 or 70 for beef and soy before mitigation', buffer: '%; Verra sets at least 12 by risk rating', rYears: 'years, up to 20', enrolled: '%; your choice', growth: 'metric tons of carbon per hectare a year above ground; published 1.3', grazing: '%; assumption, no local survey', cPrice: 'US$ per credit; 2026 range 3.56–7.75', rPrice: 'US$ per credit; 2026 range 12.80–23.47', protect: 'US$ per hectare a year; 2008 estimate, not adjusted for inflation', plant: 'US$ per hectare; assisted regrowth 191–1,024, planting 6,420', discount: '% a year; assumption' };
function inputs(keys) {
  return `<details class="adjust"><summary>Change the assumptions</summary><div><div class="inputs">${keys.map(k => `<label>${k === 'source' ? 'Clearing record' : E.labels[k]}${k === 'source' ? `<select data-p="source"><option value="prodes" ${params.source === 'prodes' ? 'selected' : ''}>PRODES</option><option value="gfw" ${params.source === 'gfw' ? 'selected' : ''}>Global Forest Watch</option></select>` : `<input data-p="${k}" type="number" inputmode="decimal" step="any" min="${E.limits[k][0]}" max="${E.limits[k][1]}" value="${params[k]}">`}<small>${HELP[k]}</small></label>`).join('')}</div><p class="error-text" role="alert"></p><p style="margin-top:14px"><button type="button" data-do="defaults">Restore starting values</button></p></div></details>`;
}
function targeted() {
  const s = meta.risk_pixel_share, n = meta.risk_bins_pixels; if (!n) return null;
  let share = 0, px = 0; for (let i = 18; i <= 21; i++) { share += s[i] * n[i - 1]; px += n[i - 1]; }
  const st = { ...meta.stats, forest_open_ha: px * .09, risk_share_open: share }, r = E.compute(st, meta, params).conservation.methods[0];
  return { ha: px * .09, share, be: r.money.breakEven };
}
function compute() { result = E.compute(stats, meta, params); headline(); }
let drawn = '';
function draw(focus) {
  const all = () => [...$('panel').querySelectorAll('details')], open = drawn === step ? all().map(d => d.open) : [];
  $('panel').innerHTML = VIEW[step](); drawn = step; all().forEach((d, i) => { if (open[i]) d.open = true; }); $('panel').setAttribute('aria-labelledby', 'tab-' + step);
  document.querySelectorAll('.steps button').forEach(b => { const on = b.id === 'tab-' + step; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) b.parentNode.scrollLeft = Math.max(0, b.offsetLeft - 60); });
  const i = STEPS.findIndex(s => s[0] === step); $('prev').disabled = i === 0; $('next').hidden = i === STEPS.length - 1; if (i < STEPS.length - 1) $('next').textContent = 'Next: ' + STEPS[i + 1][1];
  if (focus) { const y = $('story').getBoundingClientRect().top + scrollY; if (scrollY > y || innerWidth <= 960) scrollTo({ top: y }); }
}
async function go(s, focus = true) {
  step = s; show({ land: 'simple', risk: 'risk', credits: 'simple', money: 'risk', trust: 'prodes', next: 'screens' }[s]); draw(focus);
  if (s === 'trust' && !table) { try { await loadTable(); if (step === 'trust') draw(false); } catch (e) { say(e.message, true); } }
}
async function loadTable() { if (!table) { const r = await fetch('data/counterfactuals.json'); if (!r.ok) throw Error('The stress test did not load. Check the connection and try again.'); table = await r.json(); } if (!whole()) cf = E.counterfactuals(stats, table); }
function show(n) {
  layer = n; const l = LAYERS[n], c = meta.colors[n], u = 'data/map_' + n + '.png';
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
  $('area-name').textContent = name; $('area-note').textContent = `${ha(px * .09)} inside Paragominas` + (upload.inside_ha / upload.sent_ha < .999 ? `, ${pct(upload.inside_ha / upload.sent_ha, 0)} of the boundary you sent` : ''); $('reset').hidden = false;
  const notes = []; if (upload.duplicates) notes.push(`${upload.duplicates} duplicate ${upload.duplicates === 1 ? 'polygon was' : 'polygons were'} ignored.`); if (px * .09 < 100) notes.push('Areas under 100 hectares carry large relative error at 30 m.'); say(notes.length ? notes.join(' ') : '');
  compute(); try { await loadTable(); } catch { /* the stress test step reports its own error */ } draw(false); busy(false);
}
function reset() { request++; geometry = upload = cf = null; stats = meta.stats; name = 'Paragominas'; $('area-name').textContent = name; $('area-note').textContent = 'Whole municipality, ' + ha(total()); $('reset').hidden = true; $('file').value = ''; if (picked) { map.removeLayer(picked); picked = null; } map.fitBounds(outline.getBounds(), { padding: [10, 10] }); say(''); compute(); draw(false); busy(false); }

/* Exports */
const LIMITS = ['Screening with public maps. No credit is certified and no eligibility is confirmed.', 'The clearing rate is an independent model allocation, not the official VMD0055 allocation.', 'Methods are alternatives for the same land and must not be added.', 'Leakage values without a cited source are assumptions.', 'Land title, carbon rights, consent, biodiversity and overlap with registered projects are not checked.', 'Prices and costs are scenarios. Several cost items are missing.', 'No independent human review has taken place.'];
const SOURCES = [['Municipal boundary', 'IBGE, 2024', 'https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html'], ['Land cover, 1985–2025', 'MapBiomas Collection 11', 'https://brasil.mapbiomas.org/'], ['Clearing, 2008–2025', 'INPE PRODES Amazon, version of November 19, 2026', 'https://terrabrasilis.dpi.inpe.br/'], ['Tree cover loss, 2001–2025', 'Hansen/UMD/Google/USGS/NASA v1.13, tree cover of at least 30% in 2000; the data family shown by Global Forest Watch', 'https://doi.org/10.1126/science.1244693'], ['Forest biomass, 2020', 'ESA Climate Change Initiative Biomass v6.0, 100 m', 'https://climate.esa.int/en/projects/biomass/'], ['Field carbon stocks', 'Berenguer and others, 2014, plots in Paragominas', 'https://doi.org/10.1111/gcb.12627'], ['Regrowth rate', 'Heinrich and others, 2021', 'https://doi.org/10.1038/s41467-021-22050-1'], ['Root ratio and carbon fraction', 'IPCC 2019 Refinement, Volume 4, Chapter 4', 'https://www.ipcc-nggip.iges.or.jp/public/2019rf/vol4.html'], ['Conservation units, Indigenous land, settlements, quilombola land', 'CNUC/MMA, FUNAI and INCRA, 2026 files', 'https://dados.gov.br/'], ['Undesignated public forest', 'Observatório das Florestas Públicas, 2025 categories', 'https://opgt.com.br'], ['Embargoes and clearing permits', 'IBAMA, 2026 files', 'https://dadosabertos.ibama.gov.br/'], ['Credit prices, third quarter of 2026', 'Sylvera data cited by Kyroq', 'https://www.kyroq.com/insights/carbon-credit-prices-2026/'], ['Restoration cost', 'BNDES and IDB study, December 2026, cited by ESG News', 'https://esgnews.com/bndes-idb-amazon-restoration-study/'], ['Protection cost, US$4.50 per hectare a year', 'Börner and Wunder, 2008, cited by Rendón Thompson and others, 2013', 'https://eprints.whiterose.ac.uk/id/eprint/76650/'], ['Validation and verification cost', 'UNEP and Tanzania, 2012', 'https://www.uncclearn.org/wp-content/uploads/library/unep282.pdf'], ['Verra fees', 'Fee Schedule v1.2, September 15, 2026', 'https://verra.org/wp-content/uploads/2026/09/Verra-Program-Fee-Schedule-v1.2.pdf']];
function save(n, t, type) { const u = URL.createObjectURL(new Blob([t], { type })), a = document.createElement('a'); a.href = u; a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
const allMethods = () => [...result.conservation.methods, ...result.restoration.methods];
function report() {
  const { strata_n, strata_k, cells, ...obs } = stats, clean = x => ({ id: x.id, method: METHODS[x.id].name, version: METHODS[x.id].version, maturity: x.maturity, gross_tco2e: x.gross, deductions_tco2e: Object.fromEntries(x.steps), potentially_creditable_tco2e: x.net, simulated_range: x.range, us_dollars: x.money, missing: METHODS[x.id].gap });
  return { tool: 'CarbonWorth AI', created: new Date().toISOString(), area: name, upload: upload && { sent_ha: upload.sent_ha, inside_ha: upload.inside_ha, polygons: upload.polygons, duplicates: upload.duplicates }, status: 'exploratory_screening_not_certified', certified_units: null, marketable_units: null, parameters: params, observations: obs, clearing_rate_ha_yr: result.conservation.rate, emission_factor_tco2e_ha: result.conservation.ef, methods: allMethods().map(clean), stress_test: cf ? cf.ha_yr : null, municipal_placebo_test: table && table.placebo, risk_model_test: meta.risk_test, sources: SOURCES.map(([what, who, url]) => ({ what, who, url })), limits: LIMITS };
}
const cell = v => { let s = String(v ?? ''); if (/^[=+@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csv() {
  const r = [['section', 'item', 'measure', 'value', 'unit']], a = (...x) => r.push(x);
  a('area', name, 'mapped area', total().toFixed(2), 'hectares'); LAYERS.land.k.forEach(([i, t]) => a('land cover 2025', t, 'area', stats.land_ha[i].toFixed(2), 'hectares'));
  for (const y in stats.annual) { a('annual', y, 'PRODES clearing', stats.annual[y].prodes_ha === null ? '' : stats.annual[y].prodes_ha.toFixed(2), 'hectares'); a('annual', y, 'tree cover loss', stats.annual[y].gfw_ha.toFixed(2), 'hectares'); }
  ['', 'Both, dates within one year', 'Both, dates further apart', 'PRODES only, loss recorded before 2016', 'PRODES only, edge', 'PRODES only, no cause found', 'Global Forest Watch only, cleared before 2016', 'Global Forest Watch only, still forest in 2025', 'Global Forest Watch only, edge', 'Global Forest Watch only, small or late', 'Global Forest Watch only, no cause found'].forEach((t, i) => i && a('source agreement 2016-2025', t, 'area', stats.agreement_ha[i].toFixed(2), 'hectares'));
  for (const x of allMethods()) { const n = METHODS[x.id].name; a('method', n, 'physical effect', x.gross.toFixed(0), 'tCO2e'); x.steps.forEach(([t, v]) => a('method', n, t, v.toFixed(0), 'tCO2e')); a('method', n, 'potentially creditable', x.net.toFixed(0), 'tCO2e'); a('method', n, 'simulated 5th percentile', x.range.p5.toFixed(0), 'tCO2e'); a('method', n, 'simulated 95th percentile', x.range.p95.toFixed(0), 'tCO2e'); a('method', n, 'sales if every unit sells', x.money.sales.toFixed(0), 'US$'); a('method', n, 'costs', x.money.cost.toFixed(0), 'US$'); a('method', n, 'net present value', x.money.npv.toFixed(0), 'US$'); a('method', n, 'break-even price', x.money.breakEven === null ? '' : x.money.breakEven.toFixed(2), 'US$ per credit'); a('method', n, 'maturity', x.maturity, ''); }
  if (cf) for (const k in cf.ha_yr) a('stress test 2020-2025', BASE[k] ? BASE[k][0] : 'Observed', 'clearing', cf.ha_yr[k].toFixed(2), 'hectares a year');
  for (const k in params) a('assumption', k === 'source' ? 'Clearing record' : E.labels[k], '', params[k], ''); LIMITS.forEach(t => a('limit', t, '', '', '')); SOURCES.forEach(s => a('source', s[0], s[1], '', s[2]));
  return r.map(x => x.map(cell).join(',')).join('\n');
}
function printReport() {
  let p = $('report'); if (!p) { p = document.createElement('article'); p.id = 'report'; document.body.prepend(p); }
  p.innerHTML = `<h1>CarbonWorth AI: ${esc(name)}</h1><p>${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}. Exploratory screening, not a certified result.</p><p>${esc($('answer').textContent)}</p><h2>Results by method</h2><table><thead><tr><th>Method</th><th>Status</th><th class="n">Physical effect (tCO₂e)</th><th class="n">Potentially creditable</th><th class="n">Simulated range</th><th class="n">Sales</th><th class="n">Costs</th><th class="n">Break-even</th></tr></thead><tbody>${allMethods().map(x => `<tr><td>${METHODS[x.id].name}</td><td>${x.maturity}</td><td class="n">${short(x.gross)}</td><td class="n">${short(x.net)}</td><td class="n">${short(x.range.p5)} to ${short(x.range.p95)}</td><td class="n">${usdS(x.money.sales)}</td><td class="n">${usdS(x.money.cost)}</td><td class="n">${x.money.breakEven === null ? 'None' : price(x.money.breakEven)}</td></tr>`).join('')}</tbody></table><h2>Assumptions</h2><table><tbody>${Object.keys(params).map(k => `<tr><td>${k === 'source' ? 'Clearing record' : E.labels[k]}</td><td>${params[k] === 'prodes' ? 'PRODES' : params[k] === 'gfw' ? 'Global Forest Watch' : params[k]}</td><td>${HELP[k]}</td></tr>`).join('')}</tbody></table><h2>Limits</h2><ul>${LIMITS.map(t => `<li>${t}</li>`).join('')}</ul><h2>Sources</h2><ul>${SOURCES.map(s => `<li>${s[0]}: ${s[1]}. ${s[2]}</li>`).join('')}</ul>`;
  print();
}
function methodsText() {
  const t = meta.risk_test.test, b = meta.biomass_percentiles_t_ha, e = E;
  return `<h2 id="methods-title">Methods and sources</h2><p>CarbonWorth AI answers one question: does the public evidence justify a paid project study? It has no login, no fee and no analytics.</p>
  <h3>Area</h3><p>Every number comes from a 30 m grid in an equal-area projection. A map cell counts when its center falls inside the boundary. Holes are left out and overlapping polygons count once.</p>
  <h3>Clearing risk model</h3><p>A gradient-boosted tree model reads ${meta.risk_test.predictors.length} public map predictors. The strongest is distance to clearing in the previous five years. Tested on 2020–2025, its area under the curve was ${t.ai_model.auc}, against ${t.edge_benchmark.auc} for distance to the forest edge. The model sets where clearing is likely. The amount comes from the 2016–2025 average, because the model alone predicted only ${pct(t.quantity_ratio_predicted_to_observed, 0)} of the clearing seen in the test years.</p>
  <h3>Forest carbon</h3><p>The European Space Agency map gives a median of ${num(b[1])} metric tons of dry biomass per hectare in ten-year forest. Carbon is 47% of biomass, and roots add 22.1%. The loss per hectare subtracts pasture biomass. Field plots in Paragominas found ${e.FIELD.burned} metric tons of carbon per hectare in logged and burned forest, ${e.FIELD.logged} in logged forest and 204.8 in undisturbed forest. The map average lies between the first two, so undisturbed forest may store about twice what this tool assumes.</p>
  <h3>Regrowth</h3><p>The starting value is 1.3 metric tons of carbon per hectare a year above ground, published for the northeastern Amazon. Disturbed stands regrow at 0.8 and southeastern stands at 1.8. The local satellite record suggests faster growth. It mixes old remnants with young forest, so the published value stays.</p>
  <h3>Ranges</h3><p>Each result comes with 2,000 simulated cases that vary the project effect, leakage, clearing, carbon stock and growth together. The range covers those inputs. It does not cover map error, future policy or legal risk.</p>
  <h3>Sources</h3><ul class="list">${SOURCES.map(s => `<li>${s[0]}: <a href="${s[2]}" target="_blank" rel="noopener">${s[1]}</a></li>`).join('')}</ul>
  <h3>Methods and limits in full</h3><p><a href="https://github.com/abrandaojr/paragominas-carbon-potential" target="_blank" rel="noopener">Code, tests and method record on GitHub</a>. ${LIMITS.join(' ')}</p>`;
}

async function init() {
  if (!window.Worker || !window.DecompressionStream) throw Error('This browser is too old for the analysis. Use a current version of Chrome, Edge, Firefox or Safari.');
  const r = await fetch('data/pilot.json'); if (!r.ok) throw Error('The municipal results did not load.'); meta = await r.json(); stats = meta.stats;
  map = L.map('map', { scrollWheelZoom: false, zoomSnap: .25 }); L.control.scale().addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  outline = L.geoJSON(meta.boundary, { style: { color: '#252A2D', weight: 1.5, fillOpacity: 0 } }).addTo(map); map.fitBounds(outline.getBounds(), { padding: [10, 10] });
  document.querySelector('.steps').innerHTML = STEPS.map(([i, t]) => `<button role="tab" type="button" id="tab-${i}" aria-controls="panel">${t}</button>`).join('');
  $('area-note').textContent = 'Whole municipality, ' + ha(total()); compute(); show('simple'); draw(false);
  worker = new Worker('worker.js'); worker.onmessage = ({ data }) => { if (data.type === 'progress') say(data.text); if (data.type === 'analysis' && data.request === request) finish(data.stats); if (data.type === 'error' && data.request === request) { say(data.message, true); busy(false); } };
  worker.onerror = () => { say('The local analysis stopped. Reload the page and try again.', true); busy(false); }; worker.postMessage({ type: 'init', meta });
  document.querySelector('.steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.id.slice(4)); });
  document.querySelector('.steps').addEventListener('keydown', e => { const i = STEPS.findIndex(s => s[0] === step), k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: STEPS.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); go(STEPS[(k + STEPS.length) % STEPS.length][0], false); $('tab-' + step).focus(); });
  const move = d => { go(STEPS[STEPS.findIndex(s => s[0] === step) + d][0]); $('panel').focus({ preventScroll: true }); }; $('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
  $('panel').addEventListener('click', e => { const l = e.target.closest('[data-layer]'), d = e.target.closest('[data-do]'); if (l) { show(l.dataset.layer); document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', b === l)); }
    if (d) ({ print: async () => { printReport(); }, json: async () => { await loadTable(); save('carbonworth_analysis.json', JSON.stringify(report(), null, 2), 'application/json'); }, csv: async () => save('carbonworth_tables.csv', '\uFEFF' + csv(), 'text/csv;charset=utf-8'), defaults: async () => { params = { ...E.defaults }; compute(); draw(false); } })[d.dataset.do]().catch(x => say(x.message, true)); });
  $('panel').addEventListener('change', e => { const k = e.target.dataset.p; if (!k) return; const old = params[k], forms = () => [...$('panel').querySelectorAll('.adjust')], at = forms().indexOf(e.target.closest('.adjust')), box = forms()[at].querySelector('.error-text'); try { const v = k === 'source' ? e.target.value : e.target.value === '' ? '' : Number(e.target.value); E.validate({ ...params, [k]: v }); params = { ...params, [k]: v }; compute(); draw(false); const a = forms()[at]; const f = a.querySelector(`[data-p="${k}"]`); f.focus({ preventScroll: true }); } catch (x) { box.textContent = x.message; e.target.setAttribute('aria-invalid', 'true'); params[k] = old; } });
  $('panel').addEventListener('toggle', e => { const n = { change: 'overlap', land: 'land', decide: 'screens' }[e.target.dataset.deep]; if (n && e.target.open && layer !== n) { show(n); document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layer === n)); } }, true);
  $('file').addEventListener('change', e => { const f = e.target.files[0]; handle(f); e.target.value = ''; }); const drop = $('drop');
  for (const t of ['dragover', 'drop']) addEventListener(t, e => e.preventDefault()); $('map').addEventListener('dragover', () => drop.classList.add('over')); for (const z of [drop, $('map')]) { z.addEventListener('dragover', () => drop.classList.add('over')); z.addEventListener('dragleave', () => drop.classList.remove('over')); z.addEventListener('drop', e => { drop.classList.remove('over'); handle(e.dataTransfer.files[0]); }); }
  $('sample').onclick = () => run(async () => analyze({ feature: turf.bboxPolygon([-47.86, -3.3, -47.74, -3.2]), found: 1, dropped: 0 }, 'Sample area')); $('reset').onclick = reset;
  $('about').onclick = () => { $('methods-body').innerHTML = methodsText(); $('methods').showModal(); };
  let last = width(), timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (Math.abs(width() - last) > 12) { last = width(); draw(false); } }, 150); });
  document.documentElement.dataset.ready = '1';
}
init().catch(e => { say(e.message, true); $('answer').textContent = 'The results are not available right now.'; });
