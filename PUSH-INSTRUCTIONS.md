# Push Biblio Infinity to GitHub (5 minutes — run in Terminal)

```bash
cd "/Users/HP/Desktop/DrAIStudio.com/DrAIStudio.com/BIBLIOINFINITY-REPO"
git init && git add . && git commit -m "Biblio Infinity v1.0 — bibliometric analysis in the browser (82/82 validation + sync guard, DOI 10.5281/zenodo.20648810)"
```
Create the repo on github.com (name: **BiblioInfinity**, owner aneeqinam, Public, no README), then:
```bash
git remote add origin https://github.com/aneeqinam/BiblioInfinity.git
git branch -M main && git push -u origin main
git tag v1.0 && git push --tags
```
While you're at it, the SmartSEM repo is still waiting for the same treatment (SMARTSEM-REPO/PUSH-INSTRUCTIONS.md).

**After both pushes, tell me** — I will then: (1) submit BOTH to JOSS (paper/paper.md + paper.bib are ready in each repo), (2) draft the full Biblio Infinity software paper (SoftwareX structure) → SSRN preprint like SmartSEM's, (3) add the GitHub URLs to the Zenodo records' related identifiers.

Note on paper.md: it cites bibliometrix and references "VOSviewer-class mappers" once in Related-software context — academic comparison in a paper is standard and expected by JOSS reviewers; the marketing/site rule about not using the name is unaffected. Say the word if you want it phrased differently.
