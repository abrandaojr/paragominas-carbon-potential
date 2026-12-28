# Evidence and accounting boundaries

The prototype supports the decision to commission project-specific forest-carbon diligence. It does not establish eligibility, additionality, legal rights, certification or purchase suitability.

## Territorial data

IBGE 2024 supplies municipality 1505502 and official area 19,342.565 km². The local Shapefile lacks a PRJ. SIRGAS 2000 is assigned according to the source documentation, then transformed using the workspace BR_BDC_2 master reference. Browser display uses geographic coordinates; analytical grid accounting uses BR_BDC_2.

MapBiomas Collection 11 supplies 1985 and 2025 cover. Class 3 is formation forest. Pasture class 15 in 2025 over class 3 in 1985 defines a restoration-investigation domain. Two dates do not establish continuous eligibility. Other native classes are not assigned to restoration or silently included in program-defined forest.

PRODES uses Amazon forest annual polygons, archive v20261016, annual coverage 2008–2025, with earlier years explicitly unavailable, clipped and rasterized by pixel centre at 30 m. Exact clipped vector areas are retained in pilot.json for QA; raster areas are used in the interface for consistency with uploaded-boundary accounting. These are mapped polygon areas, not official cloud-adjusted deforestation rates. PRODES years are monitoring years.

GFW comparison uses the original Hansen GFC-2025 v1.13 loss-year and tree-cover-2000 rasters with 30% tree-cover-2000 threshold. This is the UMD/Hansen data family used by Global Forest Watch, not every GFW product or a dashboard scrape. Loss may be temporary and include fire, plantations and other disturbances. Year labels are calendar years. Domains and periods differ from PRODES. Detection changes are not corrected here.

The common 30 m grid uses nearest-neighbour MapBiomas and Hansen and centre-rasterized PRODES. Area is 0.09 ha per included centre, without sampling adjustment. KMLs are intersected with Paragominas; spans are merged, duplicate overlaps are excluded and holes are respected. There is no extrapolation outside municipal coverage. Tiny polygons may include no pixel centre. Preview sampling is separate from analytical counts. No scientific figure file is exported.

## Scenarios

Conservation multiplies historical mean loss by horizon, assumed emission factor, avoided fraction and an illustrative aggregate deduction. Cumulative affected area is capped at current class-3 forest. Historical extrapolation is a sensitivity proxy, not an allocated baseline, risk forecast or methodology-compliant counterfactual.

Restoration multiplies investigation-domain area by activity fraction, assumed mean additional annual removals, horizon and deduction. The linear model has no growth curve, mortality or saturation. The entered additional-removal rate implicitly assumes a baseline, which has not been established locally.

Initial values of 150 tCO₂e/ha, 60% avoided loss, 25% restoration, 6 tCO₂e/ha/year and 20% deduction are disclosed interface examples. They are neither locally calibrated evidence nor registry defaults. No confidence interval is produced. Source differences are not uncertainty intervals.

Methodology cards use the same physical scenarios within a family, with distinct evidence gates and no invented multipliers. Certified potential remains null. Alternative methodologies cannot be added. Avoided degradation, protected-area and project-overlap screening, tenure, additionality and safeguards remain unassessed. Official versions and CCP status must be checked before consequential use. Gold Standard A/R CCP approval is not asserted.

## Provenance and checks

Public shared inputs were processed on 28 December 2026. Provider links and versions are visible and exported. Uploads remain in browser memory. Map-tile requests disclose viewed regions to the provider. There is no analytics or upload endpoint. No private property geometry was published.

Automated coding assistance supported implementation. There has been no independent scientific review, registry approval or human validation. Technical tests do not establish scientific validity. A future research release requires applicable governance and methodology release controls.
