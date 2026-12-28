# Method

CarbonWorth AI supports one decision: whether to pay for a project study. It does not establish eligibility, additionality, land rights or certification.

## Area accounting

Every area is a count of 30 m cells in the equal-area grid BR_BDC_2, at 0.09 hectare per cell. A cell counts when its center is inside the boundary. Uploaded polygons are joined, so overlaps count once and holes are left out. Land outside Paragominas uses the method in the next section. A result with no cell is reported as "nothing to count", never as zero potential.

## Land outside the Paragominas case

The method covers land between 30°N and 30°S, up to 0.6° tall and 1.5° wide. The browser reads the rows it needs from the Hansen GFC-2025 v1.13 files, for the land and the 5 km around it.

1. **Forest.** Tree cover of at least 30% in 2000 and no loss through 2025. Where the map of humid tropical primary forest in 2001 (Turubanova and others, 2018) covers the land, only that forest counts.
2. **Loss rate.** Forest is split by distance to clearing of the previous five years: up to 120 m, 330 m, 1 km, 3 km, and farther. The yearly loss of each class is measured for 2016–2020 and for 2021–2025. The forecast is the average, and each simulated case draws one of three sets: the first period, the average or the second.
3. **Cause.** Only the share of nearby loss caused by farms, mining, shifting farming or towns counts as clearing (World Resources Institute and Google DeepMind, v1.3, 1 km).
4. **Cut to the government record.** The rate is multiplied by 0.52, range 0.20 to 0.92. Without a primary forest map the values are 0.33, 0.10 and 0.92.
5. **Forecast error.** 0.38 to 1.26 times, from the case.
6. **Biomass.** ESA Climate Change Initiative v6.0, 2020, average of forested cells within 0.1°, with the error of the map at 90%.
7. **Regrowth.** Median and range by continent for secondary forest up to 20 years old (Requena Suarez and others, 2019): 3.1 metric tons of biomass per hectare a year in the Americas, 2.9 in Africa and 2.1 in Asia. Land that lost its forest in 2001–2015 counts, multiplied by the share of nearby loss caused by farms.

`codes/world_check.py` measured 13 squares of about 0.2° in Paragominas both ways, for 2016–2025. PRODES mapped 0.52 times the clearing of steps 1 to 3 in all squares together. The median square was 0.20 and nine in ten were below 0.92. Before the primary forest map was added, the total was 0.33. Forest area agreed (median ratio 0.99) and biomass was 15% lower. These squares are all in one municipality, and PRODES leaves out clearing under 6.25 hectares, so the cut may be too large where small farms clear the forest.

Protected land, Indigenous land, soil carbon and peat are not checked outside the case. Costs, prices, project effect and displaced clearing are the same everywhere.

## Forest from 1985 to 2025

The opening map counts MapBiomas class 3 (forest formation) in each year. The area fell from 1,526,504 to 1,218,586 hectares, a net change of 307,918 hectares or 20.2%. Regrowth offsets part of the loss. The animation shows 300 m blocks where forest covers at least half of the block; the hectares come from the 30 m grid. The comparison with New Jersey uses its land area, about 19,050 square kilometers, against 19,343 for the municipality. A soccer field is 0.714 hectare.

## Land classes, 2025

MapBiomas Collection 11 has one map per year from 1985 to 2025.

| Class | Rule |
|---|---|
| Forest standing at least 10 years | Forest in every year 2016–2025 and never mapped as cleared by PRODES, with no tree cover loss recorded in 2025 |
| Younger or recently disturbed forest | Forest in 2025 that fails the rule above |
| Candidate pasture | Pasture in 2025, once forest, no forest or clearing in 2016–2025, and fewer than 5 years mapped as native grassland, savanna or wetland |
| Other pasture | Forest in the last 10 years, or no forest record since 1985 |

Native grassland, savanna and wetland never enter the restoration count. Candidate pasture is not available land. Owners, cattle and food production are already there.

Conservation units, Indigenous land and quilombola territories are left out of project areas. Federal embargoes are also left out of restoration. Settlements and undesignated public forests stay in and are flagged.

## PRODES and Global Forest Watch

PRODES (INPE, version of November 19, 2026) maps clearing of old-growth forest once and then masks the land. Its years run from August to July. Global Forest Watch data (Hansen v1.13) record loss of tree cover in calendar years, with at least 30% cover in 2000 and one date per cell.

The common window is 2016–2025. Each cell takes the first cause that applies, in this order.

| Group | Test, in order | Hectares |
|---|---|---:|
| Both | Dates within one year | 12,269 |
| Both | Dates further apart | 11,284 |
| Only PRODES | Hansen loss dated before 2016 | 4,453 |
| Only PRODES | Within two cells of a shared clearing | 1,016 |
| Only PRODES | No cause found; includes tree cover below 30% in 2000 | 249 |
| Only Global Forest Watch | PRODES mapped the land as cleared before 2016 | 109,310 |
| Only Global Forest Watch | MapBiomas still shows forest in 2025 | 96,870 |
| Only Global Forest Watch | Within two cells of a PRODES clearing | 5,468 |
| Only Global Forest Watch | Patch under 6.25 hectares, or listed in a separate INPE file | 5,550 |
| Only Global Forest Watch | No cause found | 3,566 |

Of the cells that MapBiomas still shows as forest, 64,907 hectares carry the date 2016. This fits fire or degradation without conversion. The overlay does not prove the cause. Agreement between maps is not accuracy, because no field sample was used.

## Clearing risk model

A gradient-boosted tree model learned from clearing in 2014–2019 and was tested on 2020–2025. A second fit on 2020–2025 gives the published risk map. The 14 predictors include distance to roads (Imazon, mapped here from 2001 to 2012), cropland share and recent loss of old forest to farmland. PRODES years start in August, so cells with tree cover loss in the starting year leave both training and test: part of that clearing had already happened.

95% intervals come from resampling 250 blocks of 10 km, 400 times.

| Test, 2020–2025 | Model | Distance to forest edge only |
|---|---:|---:|
| Area under the curve | 0.791 (0.702–0.869) | 0.687 (0.610–0.760) |
| Share of clearing in the riskiest tenth of the forest | 53.1% (40.0–66.2) | 27.2% (20.8–34.0) |
| Correlation at 1 km | 0.220 | 0.102 |

The model gains 0.063–0.143 in area under the curve over the edge rule. The model alone predicted 41% of the clearing that occurred; the observed amount was 2.47 times the prediction (1.75–3.30). The three new predictors raised the area under the curve from 0.777 to 0.788 and left the share in the riskiest tenth unchanged.

The riskiest tenth held 66.8% of clearing in 2020–2021 and 46.1% in 2024–2025. The drop may be chance: its 95% interval runs from −1 to 43 points. The amount of clearing therefore comes from the 2016–2025 average, and the model only distributes it. This is not the official VMD0055 allocation, which Verra supplies on paid request.

The clearing assigned to each of the 21 risk groups is the share observed in the 2020–2025 test, smoothed so that it never falls as risk rises. An earlier release used the shares fitted by the final model, which put 63.6% of clearing in the riskiest tenth. The test found 53%, so that release overstated the return.

The map misses more in small areas. In test blocks of one size, the ratio of observed to expected clearing gives the local error. In blocks of 10 km, clearing often differs from the forecast several times over. An uploaded area uses the block size closest to its own.

## Conservation

Expected clearing is the municipal average × share on ten-year forest × share of modeled risk inside the area, capped by the forest present.

Emission per hectare = (biomass × 0.47 × 1.221 − pasture carbon) × 44/12. Biomass comes from the ESA Climate Change Initiative map for 2020. The municipal result is 456 tCO₂e per hectare.

- **VM0048 with VMD0055.** Avoided emissions, minus an uncertainty deduction above 10%, minus clearing moved elsewhere, minus the buffer pool. Clearing moved elsewhere is 43% of the clearing prevented. Villoria and others (2022) found that 43–50% of the deforestation avoided by soy commitments in Brazil moved within the country, and 53% for the Amazon Soy Moratorium. Guizar-Coutiño and others (2022) found no displacement within 10 km of 40 REDD+ projects. The simulated range is therefore 0 to 53%.
- **Equitable Earth M002 v1.1.** Avoided emissions, minus 10% fixed leakage, minus market leakage at 90% on land that became pasture, crops or mining, minus uncertainty at the 40th percentile, minus a 20% buffer. In Paragominas, 88% of land cleared in 2016–2022 had one of those uses by 2025, so nothing remains.

## Restoration

Growth is enrolled area × carbon gain above ground × 1.221 × 44/12 × years. The starting gain is 1.3 metric tons of carbon per hectare a year.

- **VM0047 v1.1.** Equation 32 with a 10% uncertainty deduction, measured regrowth without a project (6.5% of comparable pasture), leakage and buffer.
- **Gold Standard Afforestation/Reforestation v2.1.** Leakage in year 1 and a 20% buffer.
- **Isometric Reforestation v1.2.** Regrowth without a project, leakage and the flat 20% buffer option.

ART TREES 3.0 credits countries, states and recognized Indigenous territories. A state-level area needs at least 2.5 million hectares of forest. Paragominas has 1.22 million, so TREES has its own section and no volume.

## Stress test of REDD+ baselines

The test asks what each published baseline method would have credited where no project existed. The municipality is split into 624 blocks of about 5 km. Each block acts as a project that did nothing. Baseline clearing above observed clearing is false credit.

| Method | Net error, start 2014 | False share of baseline | Net error, start 2020 | False share of baseline |
|---|---:|---:|---:|---:|
| Historical average | +161.0% (71 to 302) | 75% (68–82) | −25.0% (−48 to 8) | 57% (43–70) |
| Linear trend | +2.1% (−46 to 70) | 77% (69–85) | −28.4% (−73 to 51) | 75% (47–88) |
| Risk allocation | not run | not run | −60.5% (−68 to −48) | 56% (47–66) |
| Matched pixels | −24.8% (−48 to 17) | 59% (51–68) | −18.4% (−34 to 4) | 56% (47–66) |
| Synthetic control | −25.7% (−49 to 14) | 58% (49–67) | −15.8% (−34 to 13) | 64% (56–73) |
| Difference in differences | +112.3% (36 to 231) | 72% (64–80) | −4.7% (−30 to 35) | 65% (56–74) |

Values in parentheses are 95% intervals from 2,000 resamples of 207 blocks of 10 km. Clearly wrong in total: the historical average and difference in differences for 2014, and risk allocation for 2020. The other intervals include zero error.

The methods follow the literature that questioned REDD+ baselines, including West and others (2020, 2023), Guizar-Coutiño and others (2022) and Swinfield and others. Links are in the tool. The authors took no part in this work. The 2023 West study is disputed by Mitchard and others, and the tool shows that link beside it. The risk allocation cannot run for 2014, because PRODES has no annual polygons here before 2008.

## Dollars

Sales are units × price. Prices start at the midpoint of the average for low- and high-rated credits in the third quarter of 2026: US$3.56 and US$7.75 for conservation, US$12.80 and US$23.47 for restoration (Sylvera, cited by Kyroq). The break-even price covers costs at a 10% discount rate.

Costs include protection at US$6.96 per hectare a year, restoration at US$608 per hectare, audits and published Verra fees. The protection value is US$4.50 in 2008 and the audit values date from 2012. Both are raised to 2026 dollars with the US consumer price index (BLS series CUUR0000SA0: 215.30 in 2008, 229.59 in 2012, 333.07 in 2026 through November). Land purchase, lost farm income, taxes, community payments, financing and the fees of the other programs are missing. True break-even prices are higher.

## Plan with the highest return

The tool ranks open forest by modeled clearing risk and adds it in steps, from the highest risk group down. At each step it computes the VM0048 volume, costs and net present value. It reports the step with the highest value and compares it with M002 and the three restoration methods.

| Municipality | Middle estimate | Likely range | Cases with a gain |
|---|---:|---:|---:|
| Highest-risk 2% (18,243 hectares), VM0048 | US$73,000 | −US$710,000 to US$1.38 million | 64% |
| The same plan at US$3.56 per credit | −US$212,000 | −US$710,000 to US$542,000 | 36% |
| The same plan at US$7.75 per credit | US$357,000 | −US$710,000 to US$2.04 million | 77% |
| No displaced clearing | US$1.05 million | −US$710,000 to US$2.34 million | 80% |
| Displaced clearing at 53% | −US$153,000 | −US$710,000 to US$1.01 million | 48% |
| Protection at US$4.50 per hectare a year | US$269,000 | −US$515,000 to US$1.57 million | 76% |
| Clearing 2.6 times lower than forecast | −US$383,000 | Not simulated | Not simulated |
| All open forest (880,030 hectares), VM0048 | −US$23.2 million | −US$30.4 to −US$14.7 million | 0% |

The base estimate uses the starting values. Half of the simulated cases do better than US$200,000, because the evidence on displaced clearing runs from 0 to 53% and the starting value is near the top.

The margin of the best plan is about US$4 per hectare over 6 years. Payments to owners or communities are not included and could erase it. An earlier release reported US$735,000 for a 5% plan. Two corrections explain the change: tested risk shares and costs in 2026 dollars.

Two limits matter most. The ranking comes from our risk model, not from the official Verra allocation. Protecting only the riskiest land may also push more clearing next door than the 20% assumed.

### Verdict

The page gives one of three verdicts. Maybe: the base estimate gains and at least half of 2,000 simulated cases gain. Probably not: the 95th percentile is above zero but the first rule fails. No: the 95th percentile is zero or below, or no credits remain. The thresholds are a choice made for this tool.

## Uncertainty

A likely range holds nine of ten of 2,000 simulated cases with a fixed seed. Each case draws the values below. Triangular draws peak at the starting value.

| Input | Low, start, high |
|---|---|
| Project effect | No effect in 8 of 44 cases (Swinfield and others, 2026). Otherwise 24, 47, 68% divided by 36/44, so the average stays at 47% |
| Prevented clearing that moves elsewhere | 0, 43, 53% |
| Municipal clearing, PRODES | 1,118, 2,927, 3,677 hectares a year, from past forecast errors |
| Clearing share of each risk group | 200 resampled sets from the 2020–2025 test |
| Local error of the risk map | Uploaded areas only, from test blocks of similar size |
| Forest carbon | 88.7 to 133.9 metric tons per hectare, field plots |
| M002 market factor | 70 or 90%, equal chance |
| Regrowth | 0.8, 1.3, 1.8 metric tons of carbon per hectare a year |
| Regrowth without a project | 6.5 to 7.4%, two periods |
| Grazing that moves | 0, 10, 25%, assumption |
| Credit price | 3.56, 5.66, 7.75 and 12.80, 18.14, 23.47 US dollars |
| Protection cost | 4.50, 6.96, 9.42 US dollars per hectare a year; the upper value is an assumption |
| Restoration cost | 191, 608, 1,024 US dollars per hectare |

Some numbers have no range. Forest, clearing and loss areas are counts of map cells, and no field sample covers this municipality. Audit costs and fees are fixed. Future policy, legal risk and costs not counted here are outside every range.

## Choices by degree

Each of 10,000 cases draws five choices evenly over their ranges, and every unknown from the table above. The choices are the forest included (five steps of the plan search, from the riskiest forest outward), the credit price that follows its rating (the range above), displaced clearing (0 to 53%) or displaced farming (0 to 25%), the reserve (12%, the Verra minimum, to 60%, the risk rating at which Verra rejects a project) and the share of sales paid to communities (0 to 50%, an assumption). The page ranks each choice by the gap between its best and worst fifth, in average net present value.

| Choice, Paragominas case | Range | Gap in average result |
|---|---|---:|
| Forest in the project | 9,118 to 134,844 hectares | US$2.6 million |
| Clearing that moves elsewhere | 0 to 53% | US$1.0 million |
| Reserve | 12 to 60% | US$990,000 |
| Price by rating | US$3.56 to US$7.75 | US$700,000 |
| Sales shared with communities | 0 to 50% | US$440,000 |

Only 2 in 10 of these cases gain, because most mixes include too much forest. The cost of reaching a better rating or less displacement is not counted.

## How wrong past forecasts were

The tool uses the last ten years of clearing to forecast the next six. The same rule was applied from 15 start years, 2005 to 2019, to MapBiomas loss of forest at least ten years old. Observed clearing ranged from 38% to 105% of the forecast. The start years overlap, so they hold only a few independent periods. In PRODES, clearing in 2020–2025 was 126% of the 2010–2019 average. The simulation uses 0.38, 1 and 1.26.

## Fire

Burned area comes from MODIS MCD64A1 (500 m, 2001–2023; one month is missing in 2023). Fire reached 2.3% of the highest-risk 2% of forest in an average year, against 0.46% of all older forest standing in 2025. In 2015 the shares were 23.7% and 4.4%. A lidar study of the Arc of Deforestation found a loss of 13.9 ± 2.9 metric tons of carbon per hectare burned. The returns do not deduct this loss. Large cells mix forest with burned pasture, so the share in high-risk forest near pasture may be too high.

## What is worth finding out first

For each unknown, 12,000 simulated cases are sorted by its value and split into 20 groups. The result is the average gain from choosing to invest or not after knowing that value, minus the gain without it. This is the expected value of partial perfect information. A random input measures the noise and is subtracted.

| Unknown | Value of knowing it first |
|---|---:|
| Whether the project can stop clearing | US$124,000 |
| How much forest would fall without it | US$20,000 |
| How much clearing moves elsewhere | US$14,000 |
| Credit price | US$2,700 |
| Carbon in the trees, protection cost | Close to zero |
| All of them | US$150,000 |

These values depend on the 8 in 44 chance of no effect, which comes from first-generation projects.

## Known limits

- Undisturbed forest plots in Paragominas held 204.8 metric tons of carbon per hectare, about twice the map average used here. Forest carbon may be understated.
- Displacement of clearing uses soy evidence for all of Brazil. Displacement of grazing (10%) is an assumption; Silva and Nunes (2025) report about 12% of the reforested area. No local survey was found.
- Degradation is flagged through Global Forest Watch and is not credited.
- Land title, carbon rights, consent, biodiversity and overlap with registered projects are not checked.
