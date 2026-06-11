/* Biblio Infinity validation: extracted live functions vs pandas/networkx/textbook refs */
const fs = require("fs");
const M = require("./bi_engine.js");
const R = JSON.parse(fs.readFileSync("bi_refs.json", "utf8"));
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log("FAIL " + name); } };
const close = (name, got, want, tol) => {
  const c = isFinite(got) && Math.abs(got - want) <= (tol == null ? 1e-9 : tol);
  if (c) pass++; else { fail++; console.log(`FAIL ${name}: got ${got}, want ${want}`); }
};

/* ---- 1. parsing: CSV -> records ---- */
const rows = M.parseCSV(fs.readFileSync("bi_corpus.csv", "utf8"));
const cols = M.detectScopus(rows);
ok("detectScopus", cols && cols.authors !== -1 && cols.authKw !== -1 && cols.cited !== -1);
const recs = M.scopusToRecords(rows, cols);
close("parse.n", recs.length, R.n, 0);
ok("parse.authorsSplit", recs.every(r => r.authors.length >= 1 && r.authors.every(a => a.includes(" "))));
ok("parse.refs", recs.every(r => r.refs.length >= 8));
close("parse.totalCited", recs.reduce((s, r) => s + r.tc, 0), R.totalC, 0);
ok("parse.years", Math.min(...recs.map(r => r.year)) === R.y0 && Math.max(...recs.map(r => r.year)) === R.y1);

/* ---- 2. corpus statistics ---- */
const cs = M.corpusStats(recs);
close("stats.meanC", cs.meanC, R.meanC, 1e-9);
close("stats.h", cs.h, R.h, 0);
close("stats.g", cs.g, R.g, 0);
close("stats.intlPct", cs.intlPct, R.intl / R.n * 100, 1e-9);
ok("stats.topSource", cs.topSources?.[0] ? cs.topSources[0][0] === R.topSource[0] && cs.topSources[0][1] === R.topSource[1]
   : JSON.stringify(cs).includes(R.topSource[0]));
const tcs = recs.map(r => r.tc);
close("hIndex.direct", M.hIndex(tcs), R.h, 0);
close("gIndex.direct", M.gIndex(tcs), R.g, 0);

/* ---- 3. countries ---- */
const allCtry = {}; recs.forEach(r => new Set(r.countries).forEach(c => allCtry[c] = (allCtry[c] || 0) + 1));
close("country.top", allCtry[R.topCountry[0]] || 0, R.topCountry[1], 0);
ok("country.usa", M.countriesFromAffil("Dept, Univ of Somewhere, USA").includes("United States"));
ok("country.uae", M.countriesFromAffil("X, Y, U Arab Emirates").includes("United Arab Emirates"));

/* ---- 4. keyword co-occurrence graph (minOcc=2, full counting) ---- */
const docs = recs.map(r => ({ tokens: r.akw.concat(r.ikw), year: r.year, tc: r.tc }));
const g = M.buildCooccurrenceDocs(docs, { minOcc: 2, maxItems: 500 }, "Occurrences");
close("kw.items", g.items.length, R.nodes.length, 0);
close("kw.links", g.links.length, R.links.length, 0);
const keyOf = it => it.label.toLowerCase().trim().replace(/\s+/g, " ");
const id2k = g.items.map(keyOf);
for (const k of Object.keys(R.kwOcc).slice(0, 10)) {
  const it = g.items.find(x => keyOf(x) === k);
  if (R.kwOcc[k] >= 2) close("kw.occ." + k, it ? it.weight : -1, R.kwOcc[k], 0);
}
const lw = {}; g.links.forEach(l => { const a = id2k[l.s], b = id2k[l.t]; lw[[a, b].sort().join("|")] = l.w; });
let pairChecked = 0;
for (const [p, c] of Object.entries(R.kwPairsTop)) if (p.split("|").every(x => R.kwOcc[x] >= 2)) { close("kw.pair." + p, lw[p], c, 0); pairChecked++; }
ok("kw.pairsChecked>=6", pairChecked >= 6);

/* ---- 5. association strength: formula audit on EVERY link + top vs python ---- */
const nl = M.normalizedLinks(g);
const str = new Array(g.items.length).fill(0); let Tw = 0;
g.links.forEach(l => { str[l.s] += l.w; str[l.t] += l.w; Tw += l.w; });
ok("assoc.formula.all", nl.every((l, i) => Math.abs(l.a - (2 * Tw * l.w) / Math.max(1e-9, str[l.s] * str[l.t])) < 1e-12));
const topPair = R.assocTop.pair, tl = nl.find(l => [id2k[l.s], id2k[l.t]].sort().join("|") === topPair);
close("assoc.top.vs.python", tl ? tl.a : NaN, R.assocTop.a, 1e-9);

/* ---- 6. betweenness (Brandes) vs networkx ---- */
const n = R.nodes.length;
const adjIdx = Array.from({ length: n }, () => []);
R.links.forEach(([a, b]) => { adjIdx[a].push({ j: b }); adjIdx[b].push({ j: a }); }); // buildAdjacency stores edge objects {j, w}
const bt = M.MetricsX.betweenness(n, adjIdx);
let btMax = 0;
for (let i = 0; i < n; i++) { const d = Math.abs(bt[i] - R.betweenness[R.nodes[i]]); if (d > btMax) btMax = d; }
close("betweenness.maxAbsDiff", btMax, 0, 1e-9);

/* ---- 7. louvain + modularity ---- */
const links = R.links.map(([s, t, w]) => ({ s, t, w }));
const part = M.louvain(n, links, 1, 42);
const cl = Array.isArray(part) ? part : (part.clusters || part.community || part);
ok("louvain.returnsArray", Array.isArray(cl) && cl.length === n);
const items = Array.from({ length: n }, (_, i) => ({ cluster: (cl[i] != null ? cl[i] : 0) + 1 }));
const Q = M.MetricsX.modularityQ(items, links);
ok("louvain.Qpositive", Q > 0.2);
fs.writeFileSync("bi_partition.json", JSON.stringify({ clusters: Array.from(cl), Q }));
console.log("louvain: clusters=", new Set(cl).size, "Q=", (+Q).toFixed(4), "(networkx cross-check in phase 2)");

/* ---- 8. network metrics vs networkx ---- */
M.State.graph = g;
const nm = M.networkMetrics();
close("net.n", nm.items, R.net.n, 0);
close("net.L", nm.links, R.net.L, 0);
close("net.density", nm.density, R.net.density, 1e-12);
close("net.avgDeg", nm.avgDeg, R.net.avgDeg, 1e-12);
close("net.comps", nm.comps, R.net.comps, 0);
close("net.clustering", nm.clustering, R.net.clustering, 1e-9);
close("net.avgPath", nm.avgPath, R.net.avgPath, 1e-9);
close("net.diameter", nm.diameter, R.net.diameter, 0);

/* ---- 9. co-citation & coupling edge weights ---- */
const cg = M.buildCocitation(recs, { minOcc: 2, maxItems: 500 });
const cid2k = cg.items.map(it => it.label.toLowerCase().trim());
const clw = {}; cg.links.forEach(l => clw[[cid2k[l.s], cid2k[l.t]].sort().join("|")] = l.w);
let cocitHits = 0;
for (const [p, c] of Object.entries(R.cocitTop)) if (clw[p] !== undefined) { close("cocit." + p.slice(0, 30), clw[p], c, 0); cocitHits++; }
ok("cocit.checked>=5", cocitHits >= 5);
const kg = M.buildCoupling(recs, { minOcc: 2, maxItems: 500 });
ok("coupling.built", kg.items.length > 10 && kg.links.length > 0);
close("coupling.edgesGe2", kg.links.filter(l => l.w >= 2).length, R.couplingEdgesGe2, 0);

/* ---- 10. RPYS ---- */
const rp = M.rpysCore(recs);
close("rpys.total", Array.from(rp.counts.values()).reduce((a, b) => a + b, 0), R.rpys.total, 0);
const seqMap = new Map(rp.seq.map(d => [d.y, d]));
let rpOK = true;
for (const [y, nn, dev] of R.rpys.peaks) { const d = seqMap.get(y); if (!d || d.n !== nn || d.dev !== dev) { rpOK = false; console.log("FAIL rpys.peak", y, d, [nn, dev]); } }
ok("rpys.peaks(" + R.rpys.peaks.length + ")", rpOK);
ok("rpys.classic1955", rp.counts.get(1955) > 0);

/* ---- 11. Bradford & Lotka ---- */
const br = M.bradford(recs);
ok("bradford.zoneArticles", JSON.stringify(br.zones.map(z => z.articles)) === JSON.stringify(R.bradford.zoneArticles));
ok("bradford.zoneJournals", JSON.stringify(br.zones.map(z => z.journals)) === JSON.stringify(R.bradford.zoneJournals));
close("bradford.total", br.total, R.bradford.total, 0);
const lo = M.lotka(recs);
close("lotka.beta", lo.beta, +R.lotka.beta.toFixed(3), 1e-9);
close("lotka.totalAuthors", lo.totalAuthors, R.lotka.totalAuthors, 0);
close("lotka.singlePct", lo.singlePct, +(R.lotka.singles / R.lotka.totalAuthors).toFixed(3), 1e-9);

/* ---- 12. Kleinberg burst vs independent python implementation ---- */
const K = R.kleinberg;
const kb = M.MetricsX.kleinberg(K.years, K.events, K.trials);
const pyBurst = K.years.filter((y, i) => K.states[i] === 1);
ok("kleinberg.detects", kb != null && kb.from != null);
ok("kleinberg.interval", kb && kb.from === pyBurst[0] && kb.to === pyBurst[pyBurst.length - 1]);
const kbFlat = M.MetricsX.kleinberg([2020, 2021, 2022, 2023], [3, 3, 3, 3], [10, 10, 10, 10]);
ok("kleinberg.flatNoBurst", !kbFlat || kbFlat.strength === 0 || kbFlat.from == null);

/* ---- 13. refKey / refYear ---- */
ok("refKey.scopus", M.refKey("Simon H., A Behavioral Model of Rational Choice, (1955) QJE") === "simon (1955)");
ok("refKey.wos", M.refKey("Ajzen I, 1991, ORGAN BEHAV HUM DEC") === "ajzen i (1991)" || M.refKey("Ajzen I, 1991, ORGAN BEHAV HUM DEC").startsWith("ajzen"));
close("refYear", M.refYear("davis (1989)"), 1989, 0);

console.log(`\n========== ${pass} passed, ${fail} failed ==========`);
process.exit(fail ? 1 : 0);
