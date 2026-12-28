# CarbonWorth AI

CarbonWorth AI helps a carbon buyer decide whether public evidence justifies a paid project study in Paragominas, Pará, Brazil. It covers the whole municipality or any area uploaded as KML or KMZ. It needs no account, fee or installation.

**Open the tool:** https://abrandaojr.github.io/paragominas-carbon-potential/

## What it shows

The page tells one story in six steps, ends with what to ask the seller, and then lets the reader check an area. The rules, sources and doubts are in the section for specialists.

| Step | Question | Answer for the municipality |
|---|---|---|
| 1 | What happened to the forest? | It shrank by 307,918 hectares, one-fifth, from 1985 to 2025 |
| 2 | How can land earn credits? | 50 of every 100 hectares could be protected and 16 could grow back |
| 3 | How much becomes credits? | 33 of every 100 tons protected under VM0048, and none under M002 |
| 4 | What does the choice of methodology change? | On the same land, protection gives 939,000 credits under VM0048 and none under M002. Restoration gives 2.35, 3.79 or 4.27 million under VM0047, Isometric or Gold Standard |
| 5 | Does the price cover the cost? | No. A protection credit costs US$26.03, and the best-rated ones sold for US$7.75 |
| 6 | Can the forecast be wrong? | Yes. A past average was 2.6 times too high in 2014–2019 |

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
python codes/build_story.py       # opening satellite image and 41 years of forest
python codes/build_logo.py
python codes/build_site.py        # assembles outputs/site/dist
python codes/prepare_github.py    # copies the site to outputs/github_site
```

## Documents

- [docs/method.md](docs/method.md): formulas, parameters, sources and limits.
- [docs/audit.md](docs/audit.md): audit of the first prototype, before and after, decisions, tests, and what is implemented, exploratory or missing.
- [docs/third_party.md](docs/third_party.md): data and software credits.

AI coding assistance was used to write the code, the text and the logo. No independent scientific review, registry review or approval has taken place.
