# Paragominas carbon screening pilot

Browser-only technical prototype with six methodology entries, municipal analysis, local KML/KMZ clipping and annual PRODES versus GFW/Hansen comparison through 2025. The interface is Portuguese for the owner’s requested Brazilian buyer workflow. Carbon outputs are editable scenarios, not implemented registry methodologies or certified credit estimates. PRODES annual coverage in this delivery starts in 2008; earlier values are unavailable.

## Run the GitHub delivery

Clone this repository and run `python3 -m http.server 8765 --directory outputs/github_site`. Open `http://localhost:8765`. The ready-to-serve delivery includes the pilot data and browser dependencies. No API key or paid account is needed. Upload analysis covers only the part of a polygon inside Paragominas. GFW/Hansen and PRODES use different forest-loss definitions and monitoring periods.

The repository contains implementation code, technical tests, provenance and the portable website. Original national source rasters, workstation caches and hosting credentials are excluded. The shared-workspace rebuild below is optional and requires the documented shared inputs. Source-provider conditions and third-party software notices are listed in `docs/third_party.md`.

## Shared-workspace development

Run `python3 -m http.server 8765 --directory outputs/site/dist` from this project. Open `http://localhost:8765`. The hosted Site is owner-private; its URL and deployment receipt are in `outputs/deployment.json`. No paid service or user subscription is part of the application. Only OpenStreetMap background tiles require a third-party runtime request. Boundary uploads stay in browser memory. The data require about 150 MB of uncompressed browser memory, plus browser overhead.

Build data with the workspace geospatial interpreter and `codes/build_data.py`; assemble with `codes/build_site.py`. Scripts read shared data and identity tokens. Frontend source files are hardlinked into the distribution. The Sites checkout is `outputs/site`.

Run `codes/prepare_github.py` to refresh the portable delivery from the tested Sites distribution. This creates hardlinks and verifies SHA-256 equality without copying source datasets or credentials.

Run `node tests/test_engine.js`. Run `tests/test_browser.py` with the workspace geospatial interpreter while port 8765 serves the distribution. Data and browser checks are recorded in `outputs/`.

The local Drive catalog was searched for Paragominas and PRODES. No catalog match informed inputs. Existing public data in `imazon/01_shared_data` were reused. No unpublished research results or cadastral property data were published.

VM0048/VMD0055, M002, VM0047, Gold Standard A/R and Isometric have explicit evidence gates. ART TREES is outside automatic property-level accounting. All certified-potential fields are null. Shared physical scenarios are intentional. No avoided-degradation result is calculated. No independent methodological release approval is claimed.

This is a technical prototype. If developed into a scientific assessment, `rgov adopt` is available. No research-governance adoption was performed. See `docs/method.md` for limitations.
