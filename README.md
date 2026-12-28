# CarbonWorth AI

CarbonWorth AI is a prospecting tool. It shows where in Paragominas, Pará, Brazil, a forest carbon project may be worth a field study, with the likely loss and gain of the best plan in dollars. It does not predict income. It covers the whole municipality or any area uploaded as KML or KMZ. It needs no account, fee or installation.

**Open the tool:** https://abrandaojr.github.io/paragominas-carbon-potential/

## What it shows

The page tells one story in six steps, ends with what to ask the seller, and then lets the reader check an area. The rules, sources and doubts are in the section for specialists.

| Step | Question | Answer for the municipality |
|---|---|---|
| 1 | What happened to the forest? | It shrank by 307,918 hectares, one-fifth, from 1985 to 2025 |
| 2 | How can land earn credits? | 50 of every 100 hectares could be protected and 16 could grow back |
| 3 | How much becomes credits? | 33 of every 100 tons protected under VM0048, and none under M002 |
| 4 | How much forest should a project protect? | The 2% at highest risk, 17,081 hectares. The likely range runs from a loss of US$643,000 to a gain of US$1.17 million, with a middle estimate of US$104,000. Protecting all the open forest loses US$15.4 to 31.1 million |
| 5 | Which methodology pays more? | VM0048 gives the best middle estimate. M002 leaves no credits to sell. The three restoration methods lose US$14.8 to 29.8 million at the middle estimate, and gain in at most 17% of simulated cases |
| 6 | Can the forecast be wrong? | Yes. A past average was 2.6 times too high in 2014–2019 (95% interval 1.7 to 4.0). The same error would turn the middle estimate into a loss of US$349,000 |

The return is a net present value over 6 years at a 10% discount rate. It was positive in 55% of 2,000 simulated cases, and nine of ten cases fall inside the likely range. It leaves out land purchase, lost farm income, taxes and payments to communities. It is not investment advice.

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
