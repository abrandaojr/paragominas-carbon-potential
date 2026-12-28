# Audit, decisions and tests

Date: December 28, 2026. This is a self-assessment by the development workflow. No outside reviewer took part.

## What was wrong in the first prototype, by impact

1. **Every method in a family gave the same number.** VM0048 and M002 shared one formula, and so did the three restoration methods. The rules that separate them were missing.
2. **Factors had no source.** Emissions of 150 tCO₂e per hectare, 60% effect, 25% enrollment, 6 tCO₂e per hectare a year and a 20% deduction were interface examples.
3. **Two dates defined restoration land.** Forest in 1985 and pasture in 2025 say nothing about the last 10 years.
4. **The forest class mixed old and young forest.** It counted 1,218,580 hectares, of which 249,952 fail the ten-year test.
5. **A conservation scenario ran for 20 years on a past average.** VMD0055 baselines last 6 years.
6. **Source differences were shown without causes.**
7. **No prices, costs, designation screens or uncertainty.**
8. **The interface was in Portuguese and opened with technical controls.**

## Before and after

| Item | First prototype | CarbonWorth AI |
|---|---|---|
| Conservation, municipality | 4.22 million tCO₂e in 20 years, same for both methods | VM0048 950,000 and M002 zero, in 6 years |
| Conservation using Global Forest Watch | 35.2 million tCO₂e | Offered as a sensitivity choice, with a warning about fire and degradation |
| Restoration, municipality | 5.11 million tCO₂e, same for three methods | VM0047 2.35, Gold Standard 4.27, Isometric 3.79 million |
| Restoration land | 213,071 hectares, two dates | 313,584 hectares, 41 annual maps and legal screens |
| Emission factor | 150 tCO₂e per hectare, no source | 456 tCO₂e per hectare, biomass map with field check |
| Where clearing is likely | Not estimated | Model tested on later years |
| PRODES and Global Forest Watch | Two totals | Agreement map, ten causes and annual series |
| Baseline criticism | Not tested | Six methods tested on 624 areas without projects |
| Best plan | None | Likely loss to likely gain, by area protected and by methodology |
| Dollars | None | Sales, costs, net present value and break-even price |
| Uncertainty | None | Range on every credit, dollar and model result; map areas state that none is possible |
| Reading path | Technical controls first | Problem, verdict, a decision tree of seven questions, then a section for specialists |
| PRODES release | October 16, 2026 | November 19, 2026 |

## Disagreements and the evidence that settled them

The work was checked from nine simulated points of view: visual storytelling, television journalism, scientific journal, land-change science, satellite monitoring, project development, investment, communities and nongovernmental organizations, and the carbon market. These are checklists. No organization or person took part, reviewed or approved the tool.

| Disagreement | Decision | Evidence |
|---|---|---|
| Use Global Forest Watch for the baseline because it shows more loss | PRODES is the starting choice | 45% of Global Forest Watch loss in 2016–2025 is on land PRODES had already mapped as cleared, and 40% is still forest |
| Let the model set the amount of clearing | The 2016–2025 average sets it | The model predicted 41% of clearing in the test years |
| Show one headline volume | Each method keeps its own result | The methods set different leakage, uncertainty and buffer rules |
| Hide the M002 result because it is zero | Shown, with the reason | 90% market leakage factor for beef and soy |
| Raise forest carbon to the level of undisturbed plots | The map value stays, with a note | The map average lies between logged plots (133.9) and logged and burned plots (88.7 metric tons of carbon per hectare) |
| Use faster local regrowth from satellite | The published 1.3 stays | The local record mixes old remnants with young forest |
| Call the volumes credits for sale | "Potentially creditable" | No validation, title or consent exists |
| Show every number at once | One story, one idea at a time | The owner found two earlier versions too complex; tabs and a map beside every step split attention |
| Lead with volume or with dollars | Dollars, after costs | The owner asked for the highest return. Volume alone hid that protecting all the forest loses money |
| Lead with one number or with the range | The range opens the page | The owner asked for prospecting, not prediction. 36% of simulated cases lose money |
| Use the risk shares fitted by the final model | Shares observed in the test years | The model fitted 63.6% of clearing in the riskiest tenth; the test found 53.2% |
| Keep 2008 and 2012 costs as published | Raised to 2026 dollars | US consumer prices rose 55% since 2008 |
| Keep 20% displaced clearing as an assumption | 43% of prevented clearing, range 0 to 53% | Soy commitments in Brazil lost 43–53%; no displacement within 10 km of 40 projects |
| Use the 47% average effect for every project | 8 in 44 chance of no effect | Swinfield and others, 2026 |
| Trust the recent average of clearing | Range from past forecast errors | Observed clearing was 38–126% of the forecast |
| Keep the 95% success of the risk map in the first test year | Cells already losing trees at the start leave the test | PRODES years start in August; results barely changed |
| Say that the risk map loses accuracy with age | Reported as uncertain | The 95% interval of the drop includes zero |
| Send the buyer to measure carbon first | Test first whether the project can stop clearing | Value of information: US$124,000 against close to zero |
| Say that no baseline method was right in both periods | Removed | The 95% intervals of matched pixels and synthetic control include zero error in both |
| Explain every number on each step | One picture, one number and 30 words or fewer; the rest opens with a tap | The owner noted that readers leave in seconds |
| Keep the tool for Paragominas only | Any land in the tropics; Paragominas is the case | The owner asked for a general tool |
| Use tree cover loss as clearing outside Brazil | Primary forest only, clearing causes only, then a cut to 0.52 | Loss was about three times the PRODES clearing before the primary forest map and twice after it |
| Seven-step story before the area check | One-page feasibility note, the same for any area | The owner found the story too complex. Project developers screen a site by eligibility, volume, return, risk and next step |
| List the checks side by side | Seven questions in the order a project developer screens a site; one "no" ends the path | The owner asked for a decision tree led by questions |
| Trust one critique of REDD+ | Several methods and the published reply are shown | Baseline errors change sign between 2014 and 2020 |

## Tests run on December 28, 2026

| Test | Result |
|---|---|
| Accounting rules, `tests/test_engine.js` | 31 of 31 passed |
| Data, `tests/test_data.py` | 16 of 16 passed |
| Browser, `tests/test_browser.py` | 80 of 80 passed, locally and on the public site |
| Method for other land against the case, 13 squares, `codes/world_check.py` | PRODES mapped 0.52 of the clearing; the forecast is cut by that ratio |
| Hansen reader in the browser against Rasterio, areas in Peru, Congo, Borneo and Brazil | Same forest and loss hectares |
| Grid area against the official area | 1,934,255.3 and 1,934,256.5 hectares |
| PRODES cells against exact polygons, by year | Largest gap 0.338% |
| 15 clipped areas against an independent program (Rasterio) | No gap |
| The same areas against exact geometry | Largest gap 0.806% |
| Municipal boundary uploaded as a file against the municipal totals | Largest gap 0.36 hectare in any class |

The browser test covers holes, duplicates, overlaps, KMZ, small polygons and 15 rejected files: outside the tropics, too large, below one cell, crossed lines, open ring, invalid coordinates, no polygon, broken file, external entity, broken KMZ, several KML files, other format, over 20,000 points, over 10 MB, and KMZ over 25 MB expanded. It also covers land in Central Africa, land drawn on the map, the choice of path, the sliders, assumptions, exports, network requests, arrow keys, a 390-pixel phone width and twelve more analyses in a row.

Not tested: the forecast in any country other than Brazil, screen readers, Safari, a physical phone, field accuracy of the maps, and use by real buyers.

## Status of each part

**Implemented and tested**
- Analysis in the browser of any land in the tropics, by drawing or by file, with Paragominas as the detailed case
- Land classes, legal screens, and PRODES and Global Forest Watch agreement with causes
- Comparison of the five methodologies on the same land, for the municipality and for an uploaded area
- One-page screening note with a verdict, for the municipality and for an uploaded area
- Section for specialists with every rule, source and assumption
- Exports in JSON, CSV and print

**Preliminary methodological calculation**
- VM0047 and Gold Standard, with published rules and regional growth

**Exploratory scenario**
- VM0048 (independent risk map in place of the official one), M002 and Isometric
- Clearing forecast for land outside Paragominas
- Monte Carlo on five choices by degree
- Stress test, prices, costs and simulated ranges

**Needs data or outside validation**
- Official VMD0055 allocation from Verra, on paid request
- Forest inventory, growth plots and control plots
- Surveys of cattle and of the agents of clearing, to replace leakage assumptions
- Land title, carbon rights, free, prior and informed consent, biodiversity baseline, and overlap with registered projects and the Pará state program
- Validation and verification by an accredited body, and an independent scientific review
