/* Small SVG charts. Text sizes hold at phone width because the drawing width follows the container. */
(function (root) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const G = '#173C34', M = '#62706B', L = '#D8DEDA', P = '#B4500F', V = '#6A4C93';
  const wrap = (w, h, body, label) => `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 14}" ${o.a ? `text-anchor="${o.a}"` : ''} ${o.b ? 'font-weight="600"' : ''} ${o.m ? 'class="m"' : ''} ${o.c ? `style="fill:${o.c}"` : ''}>${esc(t)}</text>`;
  function lines(text, max) { const out = ['']; for (const w of text.split(' ')) { if ((out[out.length - 1] + ' ' + w).trim().length > max) out.push(w); else out[out.length - 1] = (out[out.length - 1] + ' ' + w).trim(); } return out; }

  function share(w, items, total, f) {
    let x = 0, s = '', h = 34; const rows = items.filter(i => i.v > 0);
    for (const i of rows) { const k = i.v / total * w; s += `<rect x="${x}" y="0" width="${Math.max(0, k - 1)}" height="${h}" fill="${i.c}"/>`; x += k; }
    rows.forEach((i, n) => { const y = h + 26 + n * 27; s += `<rect x="0" y="${y - 11}" width="13" height="13" fill="${i.c}"/>` + T(21, y, i.t) + T(w, y, f(i.v), { a: 'end', b: 1 }); });
    return wrap(w, h + 14 + rows.length * 27, s, rows.map(i => i.t + ': ' + f(i.v)).join('; '));
  }
  function years(w, annual, f, key, color, name, notes = {}) {
    const ys = Object.keys(annual).map(Number).filter(y => y >= 2008), v = ys.map(y => annual[y][key]), top = Math.max(...v, 1), h = 166, b = 24, t = 42, bw = w / ys.length; let s = '';
    s += T(0, 13, name, { b: 1, c: color });
    ys.forEach((y, i) => { const k = v[i] / top * (h - t - b); s += `<rect x="${i * bw}" y="${h - b - k}" width="${bw * .78}" height="${k}" fill="${color}"><title>${y}: ${f(v[i])}</title></rect>`; if ([2008, 2012, 2016, 2020, 2025].includes(y)) s += T(i ? i === ys.length - 1 ? i * bw + bw * .78 : i * bw + bw * .39 : 0, h - 6, y, { a: i ? i === ys.length - 1 ? 'end' : 'middle' : 'start', m: 1 }); });
    const m = v.indexOf(Math.max(...v)), mx = m * bw + bw * .39, end = mx < 60 ? 'start' : mx > w - 60 ? 'end' : 'middle'; s += T(end === 'start' ? m * bw : end === 'end' ? m * bw + bw * .78 : mx, t - 6, f(v[m]) + ' in ' + ys[m], { a: end });
    return wrap(w, h, s, name + ', largest value ' + f(v[m]) + ' in ' + ys[m]);
  }
  /* From physical potential to creditable volume */
  const whisk = (a, b, y, c = '#111') => `<path d="M${a} ${y}H${b}M${a} ${y - 6}V${y + 6}M${b} ${y - 6}V${y + 6}" stroke="${c}" stroke-width="2" fill="none"/>`;
  function fall(w, gross, steps, net, f, range) {
    const wide = w > 520, lab = wide ? 250 : 0, rh = wide ? 32 : 50, num = 96, span = w - lab - num, k = gross > 0 ? span / Math.max(gross, range ? range.p95 : 0) : 0; let left = gross, s = '', y = 0;
    const row = (t, a, b, c, v, bold) => { const yy = wide ? y + 20 : y + 14, by = wide ? y + 5 : y + 21; s += T(0, yy, t, { b: bold }) + `<rect x="${lab + Math.max(0, a) * k}" y="${by}" width="${Math.max(1, (b - Math.max(0, a)) * k)}" height="20" fill="${c}"/>` + T(w, by + 15, v, { a: 'end', b: bold }); y += rh; };
    row('Physical effect of the project', 0, gross, '#8FAFA5', f(gross), 1);
    for (const [t, v] of steps) { row(t, left - v, Math.max(0, left), '#D9A679', (Math.round(v) ? '−' : '') + f(v)); left -= v; }
    row(net > 0 ? 'Potentially creditable' : 'Nothing left to credit', 0, net, G, f(net), 1);
    if (range && gross > 0) s += whisk(lab + range.p5 * k, lab + range.p95 * k, y - rh + (wide ? 15 : 31), P);
    return wrap(w, y, s, 'Physical effect ' + f(gross) + ', potentially creditable ' + f(net) + (range ? ', likely range ' + f(range.p5) + ' to ' + f(range.p95) : ''));
  }
  function tornado(w, rows, mid, f, ff) {
    const max = Math.max(mid, ...rows.flatMap(r => [r.low, r.high])) || 1, k = (w - 16) / max; let s = '', y = 0;
    for (const r of rows) { const a = Math.min(r.low, r.high) * k + 8, b = Math.max(r.low, r.high) * k + 8;
      s += T(0, y + 14, r.text, { b: 1 }) + T(w, y + 14, ff(r), { a: 'end', m: 1 }) + `<line x1="8" x2="${w - 8}" y1="${y + 31}" y2="${y + 31}" stroke="${L}"/><rect x="${a}" y="${y + 23}" width="${Math.max(2, b - a)}" height="16" fill="#D9A679"/><line x1="${mid * k + 8}" x2="${mid * k + 8}" y1="${y + 20}" y2="${y + 42}" stroke="${G}" stroke-width="3"/>`;
      s += T(Math.max(0, Math.min(a, w - 170)), y + 56, f(Math.min(r.low, r.high)), { m: 1 }) + T(Math.min(w, Math.max(b, 170)), y + 56, f(Math.max(r.low, r.high)), { a: 'end', m: 1 }); y += 74; }
    return wrap(w, y, s, rows.map(r => r.text + ': ' + f(r.low) + ' to ' + f(r.high)).join('; '));
  }
  /* Predicted clearing by method against what happened */
  function dots(w, rows, observed, f, note) {
    const max = Math.max(observed, ...rows.map(r => r.hi || r.v)) * 1.05 || 1, k = (w - 20) / max, ox = observed * k + 10; let s = '', y = 0;
    s += T(0, 14, note, { b: 1, c: P }) + T(w, 14, f(observed), { a: 'end', b: 1, c: P }) + `<rect x="10" y="21" width="${Math.max(1, ox - 10)}" height="10" fill="${P}"/>`; y = 42;
    for (const r of rows) { const x = r.v * k + 10;
      s += T(0, y + 14, r.t) + T(w, y + 14, f(r.v), { a: 'end', b: 1 }) + `<line x1="10" x2="${w - 10}" y1="${y + 28}" y2="${y + 28}" stroke="${L}"/><line x1="${Math.min(x, ox)}" x2="${Math.max(x, ox)}" y1="${y + 28}" y2="${y + 28}" stroke="${r.v > observed ? '#D9A679' : '#8FAFA5'}" stroke-width="8"/><line x1="${ox}" x2="${ox}" y1="${y + 19}" y2="${y + 37}" stroke="${P}" stroke-width="3"/><circle cx="${x}" cy="${y + 28}" r="7" fill="${G}"/>` + (r.hi ? whisk(r.lo * k + 10, r.hi * k + 10, y + 28, G) : ''); y += 46; }
    return wrap(w, y, s, note + ' ' + f(observed) + '; ' + rows.map(r => r.t + ' ' + f(r.v) + (r.hi ? ', 95% interval ' + f(r.lo) + ' to ' + f(r.hi) : '')).join('; '));
  }
  /* Break-even price against observed market prices */
  function price(w, rows, f) {
    const max = Math.max(...rows.flatMap(r => [r.hi, r.v === null ? 0 : Math.min(r.v, r.hi * 6)])) * 1.08, k = (w - 20) / max; let s = '', y = 0;
    for (const r of rows) { const over = r.v !== null && r.v > r.hi * 6;
      s += T(0, y + 14, r.t, { b: 1 }) + T(w, y + 14, r.v === null ? 'No credits to sell' : 'Needs ' + f(r.v), { a: 'end', b: 1, c: r.v === null || r.v > r.hi ? P : G }) + `<line x1="10" x2="${w - 10}" y1="${y + 31}" y2="${y + 31}" stroke="${L}"/><rect x="${r.lo * k + 10}" y="${y + 23}" width="${(r.hi - r.lo) * k}" height="16" fill="#8FAFA5"/>` + (r.b ? whisk(Math.min(r.b[0], max) * k + 10, Math.min(r.b[1], max) * k + 10, y + 31) : '') + (r.v === null ? '' : `<circle cx="${Math.min(r.v, max / 1.08) * k + 10}" cy="${y + 31}" r="7" fill="${r.v > r.hi ? P : G}"/>`) + (r.v !== null && (over || r.b && r.b[1] > max) ? T(w, y + 52, 'continues off the scale', { a: 'end', m: 1 }) : ''); y += 58; }
    return wrap(w, y, s, rows.map(r => r.t + ': market ' + f(r.lo) + ' to ' + f(r.hi) + ', break-even ' + (r.v === null ? 'not available' : f(r.v))).join('; '));
  }
  root.Charts = { share, years, fall, tornado, dots, price, colors: { G, M, L, P, V }, esc };
})(globalThis);
