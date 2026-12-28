# CarbonWorth AI

CarbonWorth AI is a prospecting tool. It shows where in Paragominas, Pará, Brazil, a forest carbon project may be worth a field study, with the likely loss and gain of the best plan in dollars. It does not predict income. It covers the whole municipality or any area uploaded as KML or KMZ. It needs no account, fee or installation.

**Open the tool:** https://abrandaojr.github.io/paragominas-carbon-potential/

## What it shows

The page opens with the problem: protecting the wrong forest for carbon credits loses money. It then works like a short feasibility note, with an answer in dollars and a decision tree of seven questions. The same page answers for the municipality or for an uploaded area. The rules, sources and doubts are in the section for specialists.

| Part | Question | Answer for the municipality |
|---|---|---|
| Verdict | Can this land earn money from forest carbon credits? | Maybe. Pay for a study before investing |
| Forest to protect | How much forest? | The 2% at highest risk, 18,243 hectares. Protecting all the open forest loses US$14.7 to 30.4 million |
| Credits to sell | How many credits? | About 190,000 in 6 years (likely range 0 to 490,000) |
| Money left | What is left after costs? | From a loss of US$710,000 to a gain of US$1.38 million, with a base estimate of US$73,000 |
| Decision tree | Which questions decide it? | Seven, in the order below. The municipality reaches "do not invest yet", because three have no answer |

A single "no" ends the path. Public maps and prices answer questions 1, 3, 5 and 6. The reader answers 2, 4 and 7, and the decision changes with each answer.

1. Does the land have forest that qualifies? Yes, 880,030 hectares.
2. Does everyone with rights to the land agree? Not known.
3. Would the forest be cleared without the project? Yes, but the forecast is uncertain.
4. Can the project stop the clearing, not just move it? Not known. Knowing it first saves up to about US$120,000 on average.
5. How many credits are left to sell? VM0048 gives the best return. M002 leaves no credits. The three restoration methods lose US$14.8 to 29.8 million at the base estimate.
6. Do sales cover the costs? Yes, but by a small margin.
7. Can the project keep fire out? Not known. In 2015, fire reached 24% of the highest-risk forest.

Where regrowing forest is the best plan, questions 1, 3, 4 and 7 change to fit it.

The verdict follows a screening rule set for this tool, not an industry standard. **Maybe:** the base estimate gains and so do at least half of the simulated cases. **Probably not:** fewer do. **No:** fewer than 1 in 20 gains.

The return is a net present value over 6 years at a 10% discount rate. It was positive in 64% of 2,000 simulated cases, and nine of ten cases fall inside the likely range. It leaves out land purchase, lost farm income, taxes and payments to communities. It is not investment advice.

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
for s in landcover loss prodes tenure biomass roads; do python codes/build_layers.py $s; done
python codes/risk_model.py        # clearing risk model and its time-based test
python codes/counterfactuals.py   # placebo test of REDD+ baselines
python codes/backtests.py         # past forecast errors and fire
python codes/build_data.py        # grids, maps and municipal statistics
python codes/build_story.py       # municipal forecast check
python codes/build_logo.py
python codes/build_site.py        # assembles outputs/site/dist
python codes/prepare_github.py    # copies the site to outputs/github_site
```

## Documents

- [docs/method.md](docs/method.md): formulas, parameters, sources and limits.
- [docs/audit.md](docs/audit.md): audit of the first prototype, before and after, decisions, tests, and what is implemented, exploratory or missing.
- [docs/third_party.md](docs/third_party.md): data and software credits.

AI coding assistance was used to write the code, the text and the logo. No independent scientific review, registry review or approval has taken place.
