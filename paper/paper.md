---
title: 'Biblio Infinity: AI-assisted bibliometric analysis and science mapping in the browser'
tags:
  - bibliometrics
  - science mapping
  - co-citation analysis
  - Louvain clustering
  - JavaScript
  - open research software
authors:
  - name: Aneeq Inam
    orcid: 0000-0001-7682-2244
    affiliation: "1, 2"
affiliations:
  - name: School of Business and Quality Management, Hamdan Bin Mohammed Smart University, Dubai, United Arab Emirates
    index: 1
  - name: DrAIStudio, Dubai, United Arab Emirates
    index: 2
date: 11 June 2026
bibliography: paper.bib
---

# Summary

Biblio Infinity is a free, MIT-licensed, browser-based application for bibliometric analysis and science mapping. It imports Scopus CSV, Web of Science, PubMed, BibTeX, RIS and OpenAlex corpora and computes — entirely client-side, so raw files never leave the researcher's device — statistics dashboards (corpus h-index [@Hirsch2005] and g-index [@Egghe2006], author impact, Bradford's Law journal zones [@Bradford1934], Lotka's Law productivity fit [@Lotka1926]); keyword co-occurrence, co-authorship, country-collaboration, direct-citation, reference co-citation [@Small1973] and bibliographic-coupling [@Kessler1963] networks with association-strength normalization [@vanEck2009]; Louvain community detection [@Blondel2008] with modularity [@Newman2006] and silhouette diagnostics; Brandes betweenness centrality [@Brandes2001] with pivotal-point flagging [@Chen2004]; Kleinberg burst detection [@Kleinberg2003]; reference publication year spectroscopy [@Marx2014]; thematic strategic maps by Callon centrality and density [@Callon1991]; three-fields plots; direct-citation historiographs; world collaboration maps; PRISMA-style screening with reviewable, criteria-based exclusions; dataset comparison; and publication-ready SVG/PNG figure and standalone report export. Optional AI features (cluster naming, map interpretation, research-gap suggestions) receive only aggregated cluster terms and counts — never the underlying records — and every AI output is labelled as machine-generated with a verify-before-citing notice.

# Statement of need

Bibliometric analyses underpin literature reviews, research-policy studies and field-mapping papers, yet the common workflow stitches together several desktop applications and R packages, each with its own installation, formats and learning curve. Institutional data-governance rules can also prohibit uploading licensed database exports to cloud services. Biblio Infinity addresses both constraints with a zero-install, zero-cost tool whose complete pipeline — import, cleaning and de-duplication, screening, statistics, science maps, advanced metrics, AI-assisted interpretation, and publication-ready export — runs in one place, in the browser, with strict client-side computation. It complements established software such as VOSviewer-class mappers and the bibliometrix R ecosystem [@Aria2017] by removing installation and data-residency barriers and by adding an auditable, hash-locked validation layer.

# Validation

Version 1.0 ships with an "extract-and-lock" audit included in this repository: the computational functions are extracted verbatim from the served page and SHA-256 hash-locked (a sync guard fails the suite if the live code ever differs from the validated code), then exercised on a 90-document known-structure corpus against references computed independently in Python — networkx for betweenness (agreement ≤ 1e-9), network metrics and modularity, python-louvain for clustering quality (the tool's partition matches the best partition found), and textbook formulas for h/g-index, association strength (audited on every link), co-citation and coupling weights, RPYS peaks, Bradford zones, Lotka's fit, and Kleinberg burst intervals versus an independent Viterbi implementation. The suite totals 82 checks, all passing.

# Acknowledgements

Biblio Infinity is developed and maintained as part of DrAIStudio, a free academic tool platform. Generative AI tools assisted in drafting and editing; the author reviewed, verified, and takes full responsibility for the software and this paper.

# References
