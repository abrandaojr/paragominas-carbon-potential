# Method

CarbonWorth AI supports one decision: whether to pay for a project study. It does not establish eligibility, additionality, land rights or certification.

## Area accounting

Every area is a count of 30 m cells in the equal-area grid BR_BDC_2, at 0.09 hectare per cell. A cell counts when its center is inside the boundary. Uploaded polygons are joined, so overlaps count once and holes are left out. Land outside Paragominas is not analyzed. A result with no cell is reported as "nothing to count", never as zero potential.

## Forest from 1985 to 2025

The opening map counts MapBiomas class 3 (forest formation) in each year. The area fell from 1,526,504 to 1,218,586 hectares, a net change of 307,918 hectares or 20.2%. Regrowth offsets part of the loss. The animation shows 300 m blocks where forest covers at least half of the block; the hectares come from the 30 m grid. The comparison with New Jersey uses its land area, about 19,050 square kilometers, against 19,343 for the municipality. A soccer field is 0.714 hectare.

## Land classes, 2025

MapBiomas Collection 11 has one map per year from 1985 to 2025.

| Class | Rule |
|---|---|
| Forest standing at least 10 years | Forest in every year 2016–2025 and never mapped as cleared by PRODES |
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

A gradient-boosted tree model learned from clearing in 2014–2019 and was tested on 2020–2025. A second fit on 2020–2025 gives the published risk map.

95% intervals come from resampling 250 blocks of 10 km, 400 times.

| Test, 2020–2025 | Model | Distance to forest edge only |
|---|---:|---:|
| Area under the curve | 0.777 (0.689–0.857) | 0.689 (0.614–0.760) |
| Share of clearing in the riskiest tenth of the forest | 53.2% (40.8–66.4) | 26.9% (20.7–33.8) |
| Correlation at 1 km | 0.217 | 0.103 |

The model gains 0.054–0.124 in area under the curve over the edge rule. The model alone predicted 41% of the clearing that occurred; the observed amount was 2.45 times the prediction (1.69–3.33). The amount of clearing therefore comes from the 2016–2025 average, and the model only distributes it. This is not the official VMD0055 allocation, which Verra supplies on paid request.

The clearing assigned to each of the 21 risk groups is the share observed in the 2020–2025 test, smoothed so that it never falls as risk rises. An earlier release used the shares fitted by the final model, which put 63.6% of clearing in the riskiest tenth. The test found 53.2%, so that release overstated the return.

The map misses more in small areas. In test blocks of one size, the ratio of observed to expected clearing gives the local error. In blocks of 10 km, the middle of that distribution is 0.43 times the forecast and the top is 8 times. An uploaded area uses the block size closest to its own.

## Conservation

Expected clearing is the municipal average × share on ten-year forest × share of modeled risk inside the area, capped by the forest present.

Emission per hectare = (biomass × 0.47 × 1.221 − pasture carbon) × 44/12. Biomass comes from the ESA Climate Change Initiative map for 2020. The municipal result is 456 tCO₂e per hectare.

- **VM0048 with VMD0055.** Avoided emissions, minus an uncertainty deduction above 10%, minus clearing moved elsewhere, minus the buffer pool.
- **Equitable Earth M002 v1.1.** Avoided emissions, minus 10% fixed leakage, minus market leakage at 90% on land that became pasture, crops or mining, minus uncertainty at the 40th percentile, minus a 20% buffer. In Paragominas, 88% of land cleared in 2016–2022 had one of those uses by 2025, so nothing remains.

## Restoration

Growth is enrolled area × carbon gain above ground × 1.221 × 44/12 × years. The starting gain is 1.3 metric tons of carbon per hectare a year.

- **VM0047 v1.1.** Equation 32 with a 10% uncertainty deduction, measured regrowth without a project (6.5% of comparable pasture), leakage and buffer.
- **Gold Standard Afforestation/Reforestation v2.1.** Leakage in year 1 and a 20% buffer.
- **Isometric Reforestation v1.2.** Regrowth without a project, leakage and the flat 20% buffer option.

ART TREES 3.0 credits countries, states and recognized Indigenous territories. A state-level area needs at least 2.5 million hectares of forest. Paragominas has 1.22 million, so TREES has its own section and no volume.

## Stress test of REDD+ baselines

The test asks what each published baseline method would have credited where no project existed. The municipality is split into 627 blocks of about 5 km. Each block acts as a project that did nothing. Baseline clearing above observed clearing is false credit.

| Method | Net error, start 2014 | False share of baseline | Net error, start 2020 | False share of baseline |
|---|---:|---:|---:|---:|
| Historical average | +161.2% (71 to 301) | 75% (68–82) | −25.3% (−48 to 8) | 57% (43–70) |
| Linear trend | +2.0% (−46 to 69) | 77% (69–85) | −28.7% (−73 to 50) | 75% (47–88) |
| Risk allocation | not run | not run | −59.4% (−67 to −47) | 55% (46–65) |
| Matched pixels | −20.3% (−45 to 24) | 58% (50–67) | −18.2% (−33 to 4) | 56% (47–65) |
| Synthetic control | −26.1% (−49 to 14) | 57% (49–67) | −16.4% (−35 to 13) | 64% (56–73) |
| Difference in differences | +112.7% (36 to 231) | 73% (64–80) | −7.6% (−33 to 31) | 64% (55–74) |

Values in parentheses are 95% intervals from 2,000 resamples of 207 blocks of 10 km. Clearly wrong in total: the historical average and difference in differences for 2014, and risk allocation for 2020. The other intervals include zero error.

The methods follow the literature that questioned REDD+ baselines, including West and others (2020, 2023), Guizar-Coutiño and others (2022) and Swinfield and others. Links are in the tool. The authors took no part in this work. The 2023 West study is disputed by Mitchard and others, and the tool shows that link beside it. The risk allocation cannot run for 2014, because PRODES has no annual polygons here before 2008.

## Dollars

Sales are units × price. Prices start at the midpoint of the average for low- and high-rated credits in the third quarter of 2026: US$3.56 and US$7.75 for conservation, US$12.80 and US$23.47 for restoration (Sylvera, cited by Kyroq). The break-even price covers costs at a 10% discount rate.

Costs include protection at US$6.96 per hectare a year, restoration at US$608 per hectare, audits and published Verra fees. The protection value is US$4.50 in 2008 and the audit values date from 2012. Both are raised to 2026 dollars with the US consumer price index (BLS series CUUR0000SA0: 215.30 in 2008, 229.59 in 2012, 333.07 in 2026 through November). Land purchase, lost farm income, taxes, community payments, financing and the fees of the other programs are missing. True break-even prices are higher.

## Plan with the highest return

The tool ranks open forest by modeled clearing risk and adds it in steps, from the highest risk group down. At each step it computes the VM0048 volume, costs and net present value. It reports the step with the highest value and compares it with M002 and the three restoration methods.

| Municipality | Middle estimate | Likely range | Cases with a gain |
|---|---:|---:|---:|
| Highest-risk 2% (17,081 hectares), VM0048 | US$104,000 | −US$643,000 to US$1.17 million | 55% |
| The same plan at US$3.56 per credit | −US$180,000 | −US$651,000 to US$455,000 | 29% |
| The same plan at US$7.75 per credit | US$386,000 | −US$634,000 to US$1.81 million | 68% |
| Displaced clearing at 10% | US$576,000 | −US$384,000 to US$1.42 million | 77% |
| Displaced clearing at 40% | −US$630,000 | −US$741,000 to US$56,000 | 6% |
| Protection at US$4.50 per hectare a year | US$287,000 | −US$460,000 to US$1.35 million | 67% |
| Clearing 2.6 times lower than forecast | −US$349,000 | Not simulated | Not simulated |
| All open forest (885,338 hectares), VM0048 | −US$23.4 million | −US$31.1 to −US$15.4 million | 0% |

The margin of the best plan is about US$6 per hectare over 6 years. Payments to owners or communities are not included and could erase it. An earlier release reported US$735,000 for a 5% plan. Two corrections explain the change: tested risk shares and costs in 2026 dollars.

Two limits matter most. The ranking comes from our risk model, not from the official Verra allocation. Protecting only the riskiest land may also push more clearing next door than the 20% assumed.

## Uncertainty

A likely range holds nine of ten of 2,000 simulated cases with a fixed seed. Each case draws the values below. Triangular draws peak at the starting value.

| Input | Low, start, high |
|---|---|
| Project effect | 24, 47, 68% |
| Clearing that moves elsewhere | 0, 20, 40%, assumption |
| Municipal clearing, PRODES | 2,235, 2,927, 3,490 hectares a year, six-year means in 2016–2025 |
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

## Known limits

- Undisturbed forest plots in Paragominas held 204.8 metric tons of carbon per hectare, about twice the map average used here. Forest carbon may be understated.
- Displacement of clearing (20%) and grazing (10%) are assumptions. No local survey was found.
- Degradation is flagged through Global Forest Watch and is not credited.
- Land title, carbon rights, consent, biodiversity and overlap with registered projects are not checked.
