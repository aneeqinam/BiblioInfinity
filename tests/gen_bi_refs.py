#!/usr/bin/env python3
"""Generate the Biblio Infinity validation corpus (Scopus-format CSV) and
reference values from pandas/networkx/python-louvain + textbook formulas."""
import csv, json, math, random, itertools
import networkx as nx

rng = random.Random(20260611)

# ---- corpus design: 3 keyword themes + bridges, Bradford-skewed sources,
#      Lotka-ish authors, reference classics for RPYS ----
THEMES = {
  1: ["artificial intelligence","machine learning","deep learning","neural networks","chatgpt"],
  2: ["job satisfaction","employee engagement","organizational commitment","turnover intention","wellbeing"],
  3: ["higher education","e-learning","curriculum","assessment","student performance"],
}
BRIDGE = ["technology adoption","digital transformation"]
SOURCES = [("Journal of Core Studies",30),("Applied Research Letters",18),("Field Review Quarterly",12),
           ("Methods & Practice",8),("Studies in Innovation",6),("Periphery Journal A",4),
           ("Periphery Journal B",4),("Periphery Journal C",3),("Periphery Journal D",2),
           ("Periphery Journal E",1),("Periphery Journal F",1),("Periphery Journal G",1)]
AUTH_POOL = [f"{s} {c}." for s, c in
  [("Khan","A"),("Chen","L"),("Garcia","M"),("Smith","J"),("Ali","R"),("Tan","W"),("Brown","K"),
   ("Patel","S"),("Yilmaz","E"),("Novak","P"),("Okafor","C"),("Silva","T"),("Kim","H"),("Wang","Y"),
   ("Lee","S"),("Hassan","M"),("Jones","D"),("Costa","R"),("Zhou","Q"),("Rahman","F")]]
COUNTRIES = ["United States","China","United Kingdom","United Arab Emirates","Pakistan","Germany","India","Australia"]
CLASSICS = ["Simon H., A Behavioral Model of Rational Choice, (1955) Quarterly Journal of Economics",
            "Ajzen I., The Theory of Planned Behavior, (1991) Organizational Behavior",
            "Davis F., Perceived Usefulness, Perceived Ease of Use, (1989) MIS Quarterly",
            "Bandura A., Self-Efficacy: Toward a Unifying Theory, (1977) Psychological Review"]
MODERN_REFS = [f"Author{j} X., Paper title number {j}, ({2008 + (j % 15)}) Journal {j % 7}" for j in range(40)]

src_seq = [s for s, k in SOURCES for _ in range(k)]; rng.shuffle(src_seq)
N = 90
docs = []
for i in range(N):
    theme = 1 if i < 36 else (2 if i < 66 else 3)
    kws = rng.sample(THEMES[theme], k=rng.choice([2,3,3,4]))
    if rng.random() < 0.25: kws.append(rng.choice(BRIDGE))
    if rng.random() < 0.12: kws.append(rng.choice(THEMES[1 if theme != 1 else 2]))
    n_auth = rng.choice([1,2,2,3,3,4])
    base = (i * 7) % len(AUTH_POOL)
    auths = [AUTH_POOL[(base + 3*j) % len(AUTH_POOL)] for j in range(n_auth)]
    auths = list(dict.fromkeys(auths))
    year = rng.choice([2016,2017,2018,2019,2020,2021,2021,2022,2022,2023,2023,2024,2024,2025])
    tc = max(0, int(rng.gauss(28 - (year - 2016) * 2.4, 14)))
    n_c = rng.choice([1,1,1,2,2,3])
    cs = rng.sample(COUNTRIES, k=n_c)
    affil = "; ".join(f"Dept of X, Univ of {c.split()[-1]}, {('USA' if c=='United States' else c)}" for c in cs)
    refs = rng.sample(MODERN_REFS, k=rng.randint(8, 16))
    if rng.random() < 0.5: refs += rng.sample(CLASSICS, k=rng.randint(1, 2))
    docs.append(dict(authors=auths, year=year, tc=tc, title=f"Study {i+1} on {kws[0]}",
                     source=src_seq[i % len(src_seq)], akw=kws, ikw=[], countries=sorted(set(cs)),
                     affil=affil, refs=refs, doi=f"10.9999/bi.test.{i+1}"))

with open("bi_corpus.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Authors","Title","Year","Source title","Cited by","Author Keywords","Index Keywords","Affiliations","References","DOI"])
    for d in docs:
        w.writerow(["; ".join(d["authors"]), d["title"], d["year"], d["source"], d["tc"],
                    "; ".join(d["akw"]), "", d["affil"], "; ".join(d["refs"]), d["doi"]])

R = {"n": N}
# ---- corpus stats refs ----
cites = sorted((d["tc"] for d in docs), reverse=True)
R["totalC"] = sum(cites); R["meanC"] = sum(cites) / N
h = 0
while h < len(cites) and cites[h] >= h + 1: h += 1
R["h"] = h
g = 0; cum = 0
for idx, c in enumerate(cites):
    cum += c
    if cum >= (idx + 1) ** 2: g = idx + 1
    else: break
R["g"] = g
R["intl"] = sum(1 for d in docs if len(set(d["countries"])) > 1)
years = [d["year"] for d in docs]; R["y0"] = min(years); R["y1"] = max(years)
from collections import Counter
ctry = Counter(); [ctry.update(set(d["countries"])) for d in docs]
R["topCountry"] = ctry.most_common(1)[0]
src = Counter(d["source"] for d in docs)
R["topSource"] = src.most_common(1)[0]

# ---- keyword occurrence + co-occurrence (unique per doc, lowercase key) ----
def nk(s): return " ".join(str(s).lower().split())
occ = Counter(); pair = Counter()
for d in docs:
    uniq = sorted(set(nk(k) for k in d["akw"]))
    occ.update(uniq)
    pair.update(itertools.combinations(uniq, 2))
R["kwOcc"] = dict(occ)
R["kwPairsTop"] = {"|".join(p): c for p, c in pair.most_common(12)}
# association strength for the strongest pair (2*T*w/(s_i*s_j) over the minOcc>=2 graph)
minOcc = 2
keep = {k for k, c in occ.items() if c >= minOcc}
links = {p: c for p, c in pair.items() if p[0] in keep and p[1] in keep and c >= 1}
strength = Counter(); T = 0
for (a, b), wgt in links.items(): strength[a] += wgt; strength[b] += wgt; T += wgt
pa, pc = pair.most_common(1)[0]
R["assocTop"] = {"pair": "|".join(pa), "w": pc, "a": 2 * T * pc / (strength[pa[0]] * strength[pa[1]])}

# ---- bradford (their documented rule: zone by cumBefore/third) ----
rows = sorted(src.items(), key=lambda x: -x[1]); total = sum(c for _, c in rows); third = total / 3
cum = 0; zones = [0, 0, 0]; zoneJ = [0, 0, 0]
for s, c in rows:
    z = min(3, int(cum // third) + 1); zones[z-1] += c; zoneJ[z-1] += 1; cum += c
R["bradford"] = {"zoneArticles": zones, "zoneJournals": zoneJ, "total": total}

# ---- lotka: log-log OLS beta ----
pubs = Counter()
for d in docs:
    for a in set(x.strip().lower() for x in d["authors"]): pubs[a] += 1
dist = Counter(pubs.values())
xs = sorted(dist)
import statistics
sx = sy = sxx = sxy = 0.0; k = 0
for x in xs:
    lx, ly = math.log(x), math.log(dist[x]); sx += lx; sy += ly; sxx += lx*lx; sxy += lx*ly; k += 1
beta = -((k * sxy - sx * sy) / (k * sxx - sx * sx)) if k > 1 else 2
R["lotka"] = {"beta": beta, "totalAuthors": sum(dist.values()), "singles": dist.get(1, 0)}

# ---- co-citation & coupling reference edge weights (pandas-free manual) ----
import re as _re
def refkey_py(s):
    s = str(s).strip()
    if len(s) < 8: return None
    m = _re.match(r"^([A-ZÀ-Ý][^,(]{1,28}?)[, ].{0,160}?\((\d{4})\)", s)
    if not m: m = _re.match(r"^([A-ZÀ-Ý][^,]{1,28}),\s*(\d{4})", s)
    if m:
        surname = _re.sub(r"\s+[A-Z]\.?$", "", m.group(1).strip())
        return _re.sub(r"[^a-zà-ý' -]", "", surname.lower()) + " (" + m.group(2) + ")"
    return s[:40].lower()
cocit = Counter()
for d in docs:
    keys = sorted(set(k for k in (refkey_py(r) for r in d["refs"]) if k))
    cocit.update(itertools.combinations(keys, 2))
R["cocitTop"] = {"|".join(p): c for p, c in cocit.most_common(8)}
coup = Counter()
sets = [set(k for k in (refkey_py(r) for r in d["refs"]) if k) for d in docs]
for i in range(N):
    for j in range(i + 1, N):
        sh = len(sets[i] & sets[j])
        if sh: coup[(i, j)] = sh
R["couplingTop"] = {f"{i}|{j}": c for (i, j), c in coup.most_common(8)}
R["couplingEdgesGe2"] = sum(1 for c in coup.values() if c >= 2)

# ---- RPYS: counts per ref year + 5-window median deviation ----
ycnt = Counter()
for d in docs:
    for r in d["refs"]:
        k = refkey_py(r); m = _re.search(r"\((\d{4})\)", k or "")
        if m:
            y = int(m.group(1))
            if 1800 <= y <= 2030: ycnt[y] += 1
ys = sorted(ycnt); seq = []
for y in range(ys[0], ys[-1] + 1): seq.append((y, ycnt.get(y, 0)))
dev = []
for i, (y, n) in enumerate(seq):
    win = sorted(n2 for _, n2 in seq[max(0, i-2):i+3])
    dev.append((y, n, n - win[len(win)//2]))
R["rpys"] = {"y0": ys[0], "y1": ys[-1], "total": sum(ycnt.values()),
             "peaks": [(y, n, d) for y, n, d in dev if d > 1]}

# ---- network refs on the kw graph (minOcc=2): betweenness, density, etc ----
nodes = sorted(keep)
idx = {k: i for i, k in enumerate(nodes)}
G = nx.Graph()
G.add_nodes_from(range(len(nodes)))
for (a, b), wgt in links.items(): G.add_edge(idx[a], idx[b], weight=wgt)
R["net"] = {"n": G.number_of_nodes(), "L": G.number_of_edges(),
            "density": nx.density(G),
            "avgDeg": sum(dict(G.degree()).values()) / G.number_of_nodes(),
            "comps": nx.number_connected_components(G)}
H = G.subgraph(max(nx.connected_components(G), key=len))
# tool convention: mean local clustering over nodes with >=2 neighbours (largest comp)
cl = nx.clustering(H)
elig = [v for n2, v in cl.items() if H.degree(n2) >= 2]
R["net"]["clustering"] = sum(elig) / len(elig)
sp = dict(nx.all_pairs_shortest_path_length(H))
ds = [d for s2 in sp for d in sp[s2].values() if d > 0]
R["net"]["avgPath"] = sum(ds) / len(ds); R["net"]["diameter"] = max(ds)
bt = nx.betweenness_centrality(G, normalized=True)
R["betweenness"] = {nodes[i]: v for i, v in bt.items()}
R["nodes"] = nodes
R["links"] = [[idx[a], idx[b], wgt] for (a, b), wgt in sorted(links.items())]

# ---- independent Kleinberg (textbook 2-state Viterbi, s=2, gamma=1) on synthetic series ----
def kleinberg_py(years, events, trials, s_=2.0, gamma=1.0):
    T = len(years); R_ = sum(events); D_ = sum(trials)
    if not R_ or not D_ or T < 2: return None
    p0 = min(0.9999, R_ / D_); p1 = min(0.9999, p0 * s_)
    if p1 <= p0: return None
    lnT = gamma * math.log(T)
    def cost(c, d, p): return -(c * math.log(p) + max(0, d - c) * math.log(1 - p))
    INF = 1e18; c0, c1 = 0.0, INF; b0 = [0]*T; b1 = [0]*T
    for t in range(T):
        e0 = cost(events[t], trials[t], p0); e1 = cost(events[t], trials[t], p1)
        n0 = min(c0, c1) + e0; b0[t] = 0 if c0 <= c1 else 1
        n1 = min(c0 + lnT, c1) + e1; b1[t] = 0 if (c0 + lnT) <= c1 else 1
        c0, c1 = n0, n1
    states = [0]*T; st = 1 if c1 < c0 else 0
    for t in range(T - 1, -1, -1):
        states[t] = st; st = b1[t] if st == 1 else b0[t]
    return states
KY = list(range(2010, 2026))
KE = [1,1,2,1,1,2,9,11,10,2,1,1,2,1,1,1]
KT = [20]*len(KY)
R["kleinberg"] = {"years": KY, "events": KE, "trials": KT, "states": kleinberg_py(KY, KE, KT)}
json.dump(R, open("bi_refs.json", "w"), indent=1)
print("corpus:", N, "docs | kw nodes:", len(nodes), "| links:", len(links),
      "| rpys total:", R["rpys"]["total"], "| refs written")
