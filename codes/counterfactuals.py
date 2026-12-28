"""Placebo test of the baseline and counterfactual methods used in the REDD+ evaluation literature.

Every 5 km cell with enough forest is treated as a project that started in 2020 and did nothing.
Clearing in 2020-2025 is known, so a baseline above the observed clearing would have produced credits
without any project effect. Methods:
  historical mean and linear trend, 2010-2019 (project baselines examined by West, Bomfim and Haya)
  allocation by risk class with rates from 2014-2019 only (the logic behind VM0048, not Verra's map)
  matched pixels, coarsened exact matching (family of Guizar-Coutino et al. and of PACT)
  synthetic control on annual clearing 2008-2019 (West, Boerner, Sills and Kontoleon; West et al.)
  difference in differences against the other cells (family of Simonet et al.)
The browser repeats the same arithmetic for an uploaded area, so both use the tables written here.
"""
from pathlib import Path
import gzip, json
import numpy as np
import risk_model as rm

P, L = rm.P, rm.L
OUT = P / 'outputs/site/dist/data'
M, PX, SIZE = rm.M, .09, 167  # 167 pixels = 5.01 km
CUTS = {'edge_km': [.06, .15, .4], 'recent_clearing_km': [1, 3, 8], 'nonforest_5km': [.1, .35]}


def strata(x):
    a = np.digitize(x[0], CUTS['edge_km'])
    b = np.digitize(x[1], CUTS['recent_clearing_km'])
    c = np.digitize(x[3], CUTS['nonforest_5km'])
    return 1 + a + 4 * b + 16 * c + 48 * (x[7] > 0) + 96 * (x[8] > 0)


def simplex(v):
    u = np.sort(v)[::-1]
    k = np.arange(1, len(v) + 1)
    r = np.nonzero(u + (1 - np.cumsum(u)) / k > 0)[0][-1]
    return np.maximum(v + (1 - np.cumsum(u)[r]) / (r + 1), 0)


def synthetic(pre, donors, steps=400):
    """Weights >= 0 that sum to 1 and minimise the squared gap in the pre-period (accelerated projection)."""
    A = donors.T
    lip = np.linalg.norm(A, 2) ** 2 + 1e-12
    w = z = np.full(donors.shape[0], 1 / donors.shape[0]); t = 1.
    for _ in range(steps):
        new = simplex(z - A.T @ (A @ z - pre) / lip)
        s = (1 + np.sqrt(1 + 4 * t * t)) / 2
        z, w, t = new + (t - 1) / s * (new - w), new, s
    return w


def baselines(series, start, alloc, match, donors, dmean):
    """All values in percent of unit forest cleared per year, mean of the six years from `start`."""
    t = start - 2008                       # number of pre-period years in the PRODES series
    ref = series[max(0, t - 10):t]         # up to ten reference years, as in VMD0055
    y = np.arange(start - len(ref), start)
    slope, inter = np.polyfit(y, ref, 1)
    trend = np.maximum(slope * np.arange(start, start + 6) + inter, 0).mean()
    w = synthetic(series[:t], donors[:, :t])
    sc = float((w @ donors[:, t:t + 6]).mean())
    did = max(0., series[t - 6:t].mean() + dmean[t:t + 6].mean() - dmean[t - 6:t].mean())
    out = {'historical_mean': float(ref.mean()), 'linear_trend': float(trend), 'risk_allocation': alloc,
           'matched_pixels': match, 'synthetic_control': sc, 'difference_in_differences': float(did)}
    return {k: v for k, v in out.items() if v is not None}


def placebo(start, ids, S, n, strat, hit_map, pre):
    t = start - 2008
    N, K = np.bincount(strat.ravel(), minlength=193), np.bincount(strat[hit_map > 0], minlength=193)
    rows = []
    for i, u in enumerate(ids):
        a, b = u // 1000, u % 1000
        where = (slice(a * SIZE, (a + 1) * SIZE), slice(b * SIZE, (b + 1) * SIZE))
        s, k = strat[where].ravel(), (hit_map[where] > 0).ravel()
        own, hit = np.bincount(s, minlength=193), np.bincount(s[k], minlength=193)
        own[0] = 0
        rate = (K - hit) / np.maximum(N - own, 1) / 6 * 100
        q = 1 / n[i]
        far = (np.abs(ids // 1000 - a) > 1) | (np.abs(ids % 1000 - b) > 1)
        d = S[far]
        rows.append(baselines(S[i], start, None if pre is None else float(own @ pre * q), float(own @ rate * q), d, d.mean(0)))
    obs, w, out = S[:, t:t + 6].mean(1), n * PX, {}
    # Neighbouring cells are cleared together, so 10 km blocks of cells are resampled, not single cells
    _, g = np.unique((ids // 1000 // 2) * 1000 + ids % 1000 // 2, return_inverse=True)
    pick = np.random.default_rng(rm.SEED).integers(0, g.max() + 1, (2000, g.max() + 1))
    times = np.stack([np.bincount(d, minlength=g.max() + 1) for d in pick])
    ci = lambda a, b, k: [round(float(v), 3) for v in np.percentile((times @ np.bincount(g, a * w)) / (times @ np.bincount(g, b * w)) * k, [2.5, 97.5])]
    for k in rows[0]:
        b = np.array([e[k] for e in rows]); gap = b - obs
        false = (np.maximum(gap, 0) * w).sum()
        out[k] = {'baseline_ha_yr': round(float((b * w).sum() / 100), 1), 'false_credit_ha_yr': round(float(false / 100), 1),
                  'false_credit_share_of_baseline': round(float(false / (b * w).sum()), 3),
                  'net_bias_percent': round(float((gap * w).sum() / (obs * w).sum() * 100), 1),
                  'net_bias_95': ci(gap, obs, 100), 'false_credit_share_95': ci(np.maximum(gap, 0), b, 1),
                  'mean_abs_error_pct_points': round(float(np.average(np.abs(gap), weights=w)), 4)}
    return {'start': start, 'reference': f'{max(2008, start-10)}-{start-1}', 'period': f'{start}-{start+5}', 'cells': len(ids), 'cell_km': 5.01,
            'minimum_forest_ha': 500, 'bootstrap': {'block_km': 10.0, 'blocks': int(g.max() + 1), 'draws': 2000}, 'forest_ha': round(float(w.sum())), 'observed_ha_yr': round(float((obs * w).sum() / 100), 1), 'methods': out}


if __name__ == '__main__':
    da, xa = rm.state(2013); sa = np.where(da, strata(xa), 0).astype('uint8'); ya = rm.target(2013); del xa
    db, xb = rm.state(2019); sb = np.where(db, strata(xb), 0).astype('uint8'); yb = rm.target(2019); del xb
    c = lambda a: a[M:-M, M:-M]
    mask, prodes = c(rm.mask), c(rm.prodes)
    land = np.frombuffer(gzip.decompress((OUT / 'land.bin.gz').read_bytes()), 'uint8').reshape(mask.shape)
    sa, sb, ya, yb = (np.where(mask, c(a), 0) for a in (sa, sb, ya, yb))
    na, ka = np.bincount(sa.ravel(), minlength=193), np.bincount(sa[ya > 0], minlength=193)
    nb, kb = np.bincount(sb.ravel(), minlength=193), np.bincount(sb[yb > 0], minlength=193)
    pre = ka / np.maximum(na, 1) / 6 * 100
    r, q = np.indices(mask.shape)
    cell = (r // SIZE) * 1000 + q // SIZE
    base = ((land == 1) | ((prodes >= 8) & (prodes <= 25))) & mask
    ids, inv = np.unique(cell[base], return_inverse=True)
    n = np.bincount(inv)
    S = np.stack([np.bincount(inv, prodes[base] == y, minlength=len(ids)) for y in range(8, 26)], 1) / n[:, None] * 100
    keep = n * PX >= 500
    ids, S, n = ids[keep], S[keep], n[keep]
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(2) as ex:
        jobs = [ex.submit(placebo, 2014, ids, S, n, sa, ya, None), ex.submit(placebo, 2020, ids, S, n, sb, yb, pre)]
        res = [j.result() for j in jobs]
    w = n * PX
    json.dump(res, open(P / 'outputs/placebo_test.json', 'w'), indent=1)
    raw = gzip.compress(sb.astype('uint8').tobytes(), 9, mtime=0)
    (OUT / 'strata.bin.gz').write_bytes(raw)
    table = {'placebo': res, 'pre_rate': [round(float(x), 6) for x in pre], 'n': nb.tolist(), 'k': kb.tolist(),
             'cells': [{'id': int(u), 'ha': round(float(a), 1), 's': [round(float(x), 5) for x in s]} for u, a, s in zip(ids, w, S)],
             'cell_pixels': SIZE, 'cuts': CUTS}
    (OUT / 'counterfactuals.json').write_text(json.dumps(table, separators=(',', ':')))
    print(json.dumps(res, indent=1), len(raw), (OUT / 'counterfactuals.json').stat().st_size)
