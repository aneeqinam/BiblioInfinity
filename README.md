# Biblio Infinity

**AI-assisted bibliometric analysis and science mapping in the browser.**
Live app: https://draistudio.com/biblioinfinity/ · Validation & citation: https://draistudio.com/biblioinfinity/about.html

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.20648810.svg)](https://doi.org/10.5281/zenodo.20648810)
License: MIT · Version 1.0 (82/82 validation checks + sync guard)

Biblio Infinity imports Scopus CSV, Web of Science, PubMed, BibTeX, RIS and OpenAlex corpora and computes — entirely client-side, raw files never leave the browser: statistics dashboards (h/g-index, author impact, Bradford and Lotka laws), keyword co-occurrence, co-authorship, country, direct-citation, reference co-citation and bibliographic-coupling networks with association-strength normalization, Louvain clustering with modularity and silhouette, Brandes betweenness pivotal points, Kleinberg burst detection, RPYS, thematic strategic maps, three-fields plots, historiographs, world collaboration maps, PRISMA-style screening with reviewable exclusions, dataset A/B comparison, AI-assisted cluster naming and interpretation (aggregate digests only), standard map/network file import/export (.map, .net, JSON), and publication-ready SVG/PNG figure and report export.

## Repository layout
- `biblioinfinity/` — the deployable app (single-file `index.html`; external dependencies lazy-loaded from CDNs) + about page, license, citation metadata.
- `tests/` — the full 82-check validation harness with sync guard (see below).

## Run locally
```bash
cd biblioinfinity && python3 -m http.server 8080   # open http://localhost:8080
```
(The optional AI features require a server-side proxy with your own LLM key; everything else works offline.)

## Validation — the "extract-and-lock" audit
The exact functions served to browsers are extracted **verbatim** from `index.html` and hash-locked; references are computed independently in Python.

```bash
cd tests
pip install networkx python-louvain
cp ../biblioinfinity/index.html live_index.html
bash run_bi_validation.sh
```
Expected: sync guard PASS (live code byte-identical to validated code), **80 parity checks + 2 cross-language checks = 82/82** — covering Scopus parsing, h/g-index, co-occurrence counts, association strength (audited on every link), Brandes betweenness vs networkx (≤1e-9), Louvain + modularity Q cross-language, network metrics, co-citation/coupling weights, RPYS peaks, Bradford zones, Lotka fit, and Kleinberg burst intervals vs an independent Viterbi implementation.

## Citation
> Inam, A. (2026). Biblio Infinity: AI-assisted bibliometric analysis and science mapping in the browser (Version 1.0) [Computer software]. DrAIStudio. https://doi.org/10.5281/zenodo.20648810

## Contributing
Issues and PRs welcome. Hard rule: **nothing ships without reference validation** — changes to any metric must extend `tests/` and keep the suite green; the sync guard must pass against the deployed page.

## License
MIT — see `LICENSE`.
