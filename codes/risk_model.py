"""Train and test a deforestation risk model, then allocate expected clearing to standing forest.

Design. Six-year windows, matching the validity period in VMD0055. Every predictor uses information
available at the end of the state year. The model learns on 2014-2019 and is tested on 2020-2025, years
it has not seen. A distance-to-forest-edge benchmark is tested on the same pixels. The final model
learns on 2020-2025 and scores the forest standing in 2025.
This is an independent screening model. It is not Verra's allocated risk map.
"""
from pathlib import Path
import json
import numpy as np
from scipy.ndimage import distance_transform_edt, uniform_filter
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import average_precision_score, roc_auc_score

P = Path(__file__).resolve().parents[1]
L, OUT = P / 'work/layers', P / 'outputs'
M, SEED, WINDOW = 300, 20261228, 6
NAMES = ['Distance to forest edge', 'Distance to clearing in the previous 5 years', 'Non-forest share within 1 km',
         'Non-forest share within 5 km', 'Clearing share within 5 km, previous 5 years',
         'Tree cover loss share within 1 km, previous 3 years', 'Forest age in the land cover record',
         'Protected or Indigenous land', 'Rural settlement', 'Position east', 'Position north',
         'Distance to a road mapped by 2012', 'Cropland share within 5 km', 'Old forest turned into farmland within 5 km, previous 5 years']
FARM = [9, 14, 15, 18, 19, 20, 21, 24, 25, 30, 35, 39, 40, 41, 46, 47, 48, 62, 75]
rng = np.random.default_rng(SEED)
mask = np.load(L / 'mask.npy') > 0
old = np.load(L / 'prodes_before2008.npy') > 0
prodes, gfw, flags = (np.load(L / f'{n}.npy') for n in ('prodes', 'gfw', 'flags'))
mb = np.load(L / 'mapbiomas.npy', mmap_mode='r')
roads = distance_transform_edt(np.load(L / 'roads.npy') == 0).astype('float32') * .03  # Imazon roads, last mapped in 2012
rows, cols = np.indices(mask.shape, dtype='float32')


def share(a, radius):
    return uniform_filter(a.astype('float32'), 2 * radius + 1, mode='nearest')


def state(year):
    """Standing forest at the end of `year` and its predictors."""
    forest = np.array(mb[year - 1985]) == 3
    cleared = old | ((prodes > 0) & (prodes <= year - 2000))
    ten = np.ones_like(forest)
    age = np.zeros(forest.shape, 'float32')
    for i in range(year - 1985 + 1):
        f = np.array(mb[i]) == 3
        age = np.where(f, age + 1, 0)
    ten = age >= 10
    # A PRODES year starts in August. Tree cover loss of the state year may be clearing that PRODES dates to the next
    # year, so those cells are no longer standing forest and leave both the training and the test.
    domain = forest & ten & ~cleared & (gfw != year - 2000)
    recent = (prodes > year - 2005) & (prodes <= year - 2000)
    loss = (gfw > year - 2003) & (gfw <= year - 2000)
    far = distance_transform_edt(~recent) * .03 if recent.any() else np.full(forest.shape, 99.)
    x = [distance_transform_edt(forest) * .03, far, share(~forest, 16), share(~forest, 83), share(recent, 83),
         share(loss, 16), age, (flags & 3) > 0, (flags & 8) > 0, cols / 1000, rows / 1000]
    lc, before = np.array(mb[year - 1985]), np.array(mb[year - 1990]) == 3
    crop, gone = np.isin(lc, [39, 20, 40, 62, 41, 19, 18]), before & np.isin(lc, FARM)
    x += [roads, share(crop, 83), share(gone, 83)]
    return domain, [np.asarray(a, 'float32') for a in x]


def target(year):
    return (prodes > year - 2000) & (prodes <= year - 2000 + WINDOW)


def draw(domain, y, n=400_000):
    """All cleared pixels up to n/4 plus random standing forest; weights restore true prevalence."""
    pos, neg = np.flatnonzero(domain & y), np.flatnonzero(domain & ~y)
    a, b = rng.choice(pos, min(len(pos), n // 4), False), rng.choice(neg, min(len(neg), n), False)
    return np.r_[a, b], np.r_[np.full(len(a), len(pos) / len(a)), np.full(len(b), len(neg) / len(b))]


def take(x, i):
    return np.column_stack([a.ravel()[i] for a in x])


def learn(x, y, domain):
    i, w = draw(domain, y)
    m = HistGradientBoostingClassifier(max_iter=180, learning_rate=.06, max_leaf_nodes=24, min_samples_leaf=400,
                                       l2_regularization=1., random_state=SEED)
    return m.fit(take(x, i), y.ravel()[i], sample_weight=w)


def score(m, x, i):
    return m.predict_proba(take(x, i))[:, 1]


def edge_model(x, y, domain):
    d = x[0][domain]
    cuts = np.unique(np.quantile(d, np.linspace(0, 1, 31)[1:-1]))
    k = np.digitize(d, cuts)
    n = np.bincount(k, minlength=len(cuts) + 1)
    rate = np.bincount(k, y[domain], minlength=len(cuts) + 1) / np.maximum(n, 1)
    return lambda dd: rate[np.digitize(dd, cuts)]


def cells(values, i, size=33):
    r, c = np.unravel_index(i, mask.shape)
    k = (r // size).astype('int64') * 10000 + c // size
    u, j = np.unique(k, return_inverse=True)
    return np.bincount(j, values)


QUANTILES = np.r_[np.linspace(.1, .9, 17), .95, .98, .99]  # 21 risk bins
BLOCK, DRAWS = 333, 400  # 10 km blocks; neighbouring pixels are cleared together, so blocks are resampled


def isotonic(share, width):
    """Clearing per pixel cannot fall as risk rises: pool adjacent bins that break the order."""
    pools = []
    for s, w in zip(share, width):
        pools.append([s, w, 1])
        while len(pools) > 1 and pools[-2][0] / pools[-2][1] > pools[-1][0] / pools[-1][1]:
            b, a = pools.pop(), pools.pop()
            pools.append([a[0] + b[0], a[1] + b[1], a[2] + b[2]])
    rate = np.concatenate([[s / w] * k for s, w, k in pools])
    return rate * width / (rate * width).sum()


def blocks(p, truth, i, n=1000):
    """Counts of standing (0) and cleared (1) pixels by 10 km block and by quantile of the score."""
    r, c = np.unravel_index(i, mask.shape)
    _, k = np.unique((r // BLOCK).astype('int64') * 10000 + c // BLOCK, return_inverse=True)
    q = np.digitize(p, np.unique(np.quantile(p, np.linspace(0, 1, n + 1)[1:-1])))
    side = q.max() + 1
    return np.bincount((k * side + q) * 2 + truth, minlength=(k.max() + 1) * side * 2).reshape(-1, side, 2).astype(float)


def auc(h):
    neg, pos = h[:, 0], h[:, 1]
    return float((pos * (np.cumsum(neg) - neg / 2)).sum() / (pos.sum() * neg.sum()))


def top_share(h, part=.1):
    n, pos = h.sum(1)[::-1], h[::-1, 1]
    return float(np.interp(part * n.sum(), np.r_[0, np.cumsum(n)], np.r_[0, np.cumsum(pos)]) / pos.sum())


def local_error(expected, truth, i, km):
    """Observed over expected clearing in blocks of one size, as 41 quantiles weighted by expected clearing."""
    size = int(round(km / .03))
    n, e, o = (cells(v, i, size) for v in (np.ones(len(i)), expected, truth))
    keep = (n > .2 * size * size) & (e > 0)
    x, w = o[keep] / e[keep], e[keep]
    k = np.argsort(x)
    q = np.interp(np.linspace(.0125, .9875, 41), (np.cumsum(w[k]) - w[k] / 2) / w.sum(), x[k])
    return {'km': km, 'blocks': int(keep.sum()), 'mean': round(float(np.average(x, weights=w)), 3),
            'ratio': [round(float(v), 3) for v in q / q.mean()]}


def interval(v, d=3):
    return [round(float(x), d) for x in np.percentile(v, [2.5, 97.5])]


if __name__ == '__main__':
    da, xa = state(2013)
    ya = target(2013)
    model, edge = learn(xa, ya, da), edge_model(xa, ya, da)
    del xa
    db, xb = state(2019)
    yb = target(2019)
    test = np.flatnonzero(db & mask)
    truth = yb.ravel()[test]
    pm, pe = score(model, xb, test), edge(xb[0].ravel()[test])
    s = rng.choice(len(test), min(1_500_000, len(test)), False)
    ev = {}
    obs = cells(truth * .09, test)
    size = cells(np.full(len(test), .09), test)
    for name, p in [('ai_model', pm), ('edge_benchmark', pe)]:
        q = p * truth.sum() / p.sum()  # quantity fixed to the observed total: tests location only
        est = cells(q * .09, test)
        top = np.argsort(-p)[:len(p) // 10]
        ev[name] = {'auc': round(float(roc_auc_score(truth[s], p[s])), 3),
                    'average_precision': round(float(average_precision_score(truth[s], p[s])), 4),
                    'share_of_clearing_in_top_tenth': round(float(truth[top].sum() / truth.sum()), 3),
                    'mean_abs_error_ha_per_1km_cell': round(float(np.abs(est - obs)[size > 10].mean()), 3),
                    'correlation_1km': round(float(np.corrcoef(est[size > 10], obs[size > 10])[0, 1]), 3)}
    h = {'ai_model': blocks(pm, truth, test), 'edge_benchmark': blocks(pe, truth, test)}
    # Observed clearing by risk bin in years the model had not seen: this, not the fitted score, sets the shares
    tb = np.digitize(pm, np.quantile(pm, QUANTILES))
    r, c = np.unravel_index(test, mask.shape)
    _, k = np.unique((r // BLOCK).astype('int64') * 10000 + c // BLOCK, return_inverse=True)
    hit = np.bincount(k * 21 + tb, truth, minlength=(k.max() + 1) * 21).reshape(-1, 21)
    size21 = np.bincount(k * 21 + tb, minlength=(k.max() + 1) * 21).reshape(-1, 21)
    predicted = np.bincount(k, pm, minlength=k.max() + 1)
    width = np.bincount(tb, minlength=21) / len(tb)
    observed = isotonic(hit.sum(0) / hit.sum(), width)
    calibrated = (observed / np.bincount(tb, minlength=21))[tb] * truth.sum()
    local = [local_error(calibrated, truth, test, km) for km in (2.5, 5, 10, 20, 40)]
    y1, best = prodes.ravel()[test].astype(int) - 20, pm >= np.quantile(pm, .9)   # does the ranking age?
    by_year = np.stack([np.bincount(k[best & (y1 == j)], minlength=k.max() + 1) for j in range(6)]
                       + [np.bincount(k[y1 == j], minlength=k.max() + 1) for j in range(6)], 1)
    aged = []
    boot, gain, ratio, draws = {n: [] for n in h}, [], [], []
    for _ in range(DRAWS):
        w = np.bincount(rng.integers(0, len(hit), len(hit)), minlength=len(hit))
        now = {n: np.tensordot(w, a, 1) for n, a in h.items()}
        c = w @ by_year
        aged.append(np.r_[c[:6] / np.maximum(c[6:], 1), c[:2].sum() / max(c[6:8].sum(), 1), c[4:6].sum() / max(c[10:].sum(), 1)])
        for n, a in now.items():
            boot[n].append((auc(a), top_share(a)))
        gain.append(np.subtract(boot['ai_model'][-1], boot['edge_benchmark'][-1]))
        ratio.append((w @ hit).sum() / (w @ predicted))
        rate = (w @ hit) / np.maximum(w @ size21, 1)
        draws.append(isotonic(rate * width / (rate * width).sum(), width))
    for n, v in boot.items():
        v = np.array(v)
        ev[n]['auc_95'], ev[n]['top_tenth_95'] = interval(v[:, 0]), interval(v[:, 1])
    c = by_year.sum(0)
    ev['aging'] = {'by_year': {str(2020 + j): [round(float(c[j] / c[6 + j]), 3), *interval(np.array(aged)[:, j]), round(float(c[6 + j]) * .09)] for j in range(6)},
                   'years_1_2': [round(float(c[:2].sum() / c[6:8].sum()), 3), *interval(np.array(aged)[:, 6])],
                   'years_5_6': [round(float(c[4:6].sum() / c[10:].sum()), 3), *interval(np.array(aged)[:, 7])],
                   'drop_95': interval(np.array(aged)[:, 6] - np.array(aged)[:, 7])}
    ev['auc_gain_95'], ev['top_tenth_gain_95'] = interval(np.array(gain)[:, 0]), interval(np.array(gain)[:, 1])
    ev['observed_to_predicted'] = round(float(truth.sum() / pm.sum()), 2)
    ev['observed_to_predicted_95'] = interval(ratio, 2)
    ev['bootstrap'] = {'block_km': round(BLOCK * .03, 1), 'blocks': len(hit), 'draws': DRAWS}
    ev['prevalence'] = round(float(truth.mean()), 5)
    ev['quantity_ratio_predicted_to_observed'] = round(float(pm.sum() / truth.sum()), 3)
    j, _ = draw(db & mask, yb, 60_000)
    imp = permutation_importance(model, take(xb, j), yb.ravel()[j], scoring='roc_auc', n_repeats=3, random_state=SEED)
    final = learn(xb, yb, db)
    del xb
    dc, xc = state(2025)
    i = np.flatnonzero(dc & mask)
    p = score(final, xc, i)
    cuts = np.quantile(p, QUANTILES)
    b = np.digitize(p, cuts)
    n = np.bincount(b, minlength=21)
    fitted = np.bincount(b, p, minlength=21) / p.sum()
    weight = observed / n  # each pixel's share of municipal clearing, from the test years
    risk = np.zeros(mask.shape, 'uint8')
    risk.ravel()[i] = b + 1
    np.save(L / 'risk.npy', risk)
    np.save(L / 'risk_forest.npy', dc)
    out = {'windows': {'train': '2014-2019', 'test': '2020-2025', 'final': '2020-2025 applied to forest standing in 2025'},
           'test': ev, 'test_forest_ha': round(len(test) * .09), 'test_cleared_ha': round(float(truth.sum()) * .09),
           'predictors': [{'name': a, 'auc_drop': round(float(v), 4)} for a, v in
                          sorted(zip(NAMES, imp.importances_mean), key=lambda q: -q[1])],
           'bins': {'pixel_share_of_municipal_clearing': weight.tolist(), 'pixels': n.tolist(),
                    'share_observed_2020_2025': [round(float(v), 5) for v in observed],
                    'share_fitted_by_final_model': [round(float(v), 5) for v in fitted],
                    'share_draws': [[round(float(v), 5) for v in d] for d in draws[:200]]},
           'local_error': local,
           'forest_scored_ha': round(len(i) * .09)}
    json.dump(out, open(OUT / 'risk_model.json', 'w'), indent=1)
    print(json.dumps(out, indent=1)[:2600])
