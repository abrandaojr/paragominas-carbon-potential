# StandScope AI

StandScope AI helps a carbon buyer decide whether public evidence justifies a paid project study in Paragominas, Pará, Brazil. It covers the whole municipality or any area uploaded as KML or KMZ. It needs no account, fee or installation.

**Open the tool:** https://abrandaojr.github.io/paragominas-carbon-potential/

## What it shows

| Step | Question | Main result for the municipality |
|---|---|---|
| Land | What is on the ground in 2025? | 968,634 hectares of forest at least 10 years old |
| Change | Where do PRODES and Global Forest Watch agree, where not, and why? | 9% of the loss mapped by either source in 2016–2025 is in both |
| Protect | What could conservation credit? | 939,000 tCO₂e in 6 years under VM0048 rules; zero under M002 |
| Restore | What could restoration credit? | 2.35 to 4.27 million tCO₂e in 20 years, depending on the method |
| Stress test | Would the baseline credit forest that nobody was going to clear? | A 2008–2013 average overstated 2014–2019 clearing by 161% |
| Dollars | At what price does each method cover its costs? | US$26.03 to US$47.89 per credit, above 2026 market averages |
| Decision | What evidence is missing? | Eight questions, each with a status and the next request |

tCO₂e means metric tons of carbon dioxide equivalent. All credit volumes are screening scenarios. None is certified, and methods for the same land must not be added.

## Run it on your computer

```
git clone https://github.com/abrandaojr/paragominas-carbon-potential
cd paragominas-carbon-potential
python3 -m http.server 8791 --directory outputs/github_site
```

Open http://127.0.0.1:8791. The folder holds the data and every library the page needs.

## Privacy

The browser reads and clips the boundary on the user's device. The page has no upload address, analytics or cookies. OpenStreetMap servers receive requests for the background map tiles, which reveal the region in view. Exports leave out the boundary.

## Test it

```
node tests/test_engine.js                            # accounting rules
python tests/test_browser.py http://127.0.0.1:8791/   # real browser, needs Playwright with Firefox
```

`tests/test_data.py` compares the published grids with the source files, so it needs the original data. Results are in [docs/audit.md](docs/audit.md).

## Rebuild the data

The rebuild reads public files listed in [docs/third_party.md](docs/third_party.md) from the owner's shared data folder. Paths are at the top of `codes/build_layers.py`. Run the steps in this order.

```
for s in landcover loss prodes tenure biomass; do python codes/build_layers.py $s; done
python codes/risk_model.py        # clearing risk model and its time-based test
python codes/counterfactuals.py   # placebo test of REDD+ baselines
python codes/build_data.py        # grids, maps and municipal statistics
python codes/build_logo.py
python codes/build_site.py        # assembles outputs/site/dist
python codes/prepare_github.py    # copies the site to outputs/github_site
```

## Documents

- [docs/method.md](docs/method.md): formulas, parameters, sources and limits.
- [docs/audit.md](docs/audit.md): audit of the first prototype, before and after, decisions, tests, and what is implemented, exploratory or missing.
- [docs/third_party.md](docs/third_party.md): data and software credits.

AI coding assistance was used to write the code, the text and the logo. No independent scientific review, registry review or approval has taken place.
