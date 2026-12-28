# Sources and third-party notices

The ready-to-serve pilot includes derived public territorial data and third-party browser libraries. It does not include original national datasets. Each provider retains its rights. Source access does not establish scientific validity or project approval.

## Territorial data

- IBGE municipal boundaries, 2024, municipality 1505502. Source: https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html .
- MapBiomas Brazil Collection 11, annual maps 1985–2025. Derived classification for screening. Source and access conditions: https://brasil.mapbiomas.org/ .
- INPE PRODES Amazon forest annual polygons, v20261119, annual coverage used from 2008 through 2025. Source and metadata: https://terrabrasilis.dpi.inpe.br/download-de-dados/ .
- Hansen / UMD Global Forest Change, GFC-2025 v1.13. Loss years 2001 through 2025, restricted to tree cover of at least 30% in 2000. Attribution includes Hansen et al. (2013), High-Resolution Global Maps of 21st-Century Forest Cover Change, Science, DOI 10.1126/science.1244693. Data and access conditions: https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html .
- ESA Climate Change Initiative Biomass v6.0, 2020, 100 m. https://climate.esa.int/en/projects/biomass/ .
- Conservation units (CNUC/MMA), Indigenous land (FUNAI), settlements and quilombola land (INCRA), 2026 files. https://dados.gov.br/ .
- Undesignated public forest, Observatório das Florestas Públicas, 2025 categories. https://opgt.com.br .
- Embargoes and clearing permits, IBAMA. https://dadosabertos.ibama.gov.br/ .
- Burned area MCD64A1 v6.1, NASA, open data. https://doi.org/10.5067/MODIS/MCD64A1.061 .
- Roads, Imazon, file of March 16, 2020. Used to train the model; the road map itself is not published here.
- Causes of forest loss 2001–2025, 1 km, v1.3, World Resources Institute and Google DeepMind, CC BY 4.0. Averaged to 0.1°. https://doi.org/10.1088/1748-9326/add606 .
- Primary humid tropical forest, 2001, University of Maryland GLAD. Resampled to 0.001°. Turubanova and others, 2018. https://doi.org/10.1088/1748-9326/aacd1c .
- The browser reads tree cover and loss outside Paragominas from the Hansen server at runtime.
- OpenStreetMap background tiles are requested at runtime. Attribution is displayed on the map. Source terms: https://www.openstreetmap.org/copyright .

## Software and font

- Leaflet 1.9.4, BSD-2-Clause. https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE .
- Turf 7.2.0, MIT. https://github.com/Turfjs/turf/blob/v7.2.0/LICENSE .
- JSZip 3.10.1, available under MIT or GPLv3; this distribution uses its MIT option. https://github.com/Stuk/jszip/blob/v3.10.1/LICENSE.markdown .
- Proj4js 2.15.0, MIT. https://github.com/proj4js/proj4js/blob/2.15.0/LICENSE.md .
- Source Sans 3, Adobe, SIL Open Font License 1.1. https://github.com/adobe-fonts/source-sans .

Original software notices are retained in the vendor files. Full license texts are included in the portable vendor directory. Registry methodology names and links identify external requirements; no registry approval or endorsement is asserted. Registry methodology documents are not redistributed in this repository.

Verbatim vendor license terms are excluded from prose-style cleaning. The initial scan flagged a stock transition word in the original JSZip license. That third-party legal text is preserved unchanged; authored interface text and documentation are checked separately.
