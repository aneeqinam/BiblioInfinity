#!/usr/bin/env python3
"""Phase 2: verify the tool's Louvain partition + modularity cross-language."""
import json, networkx as nx
from networkx.algorithms.community import modularity
import community as community_louvain  # python-louvain

R = json.load(open("bi_refs.json")); P = json.load(open("bi_partition.json"))
G = nx.Graph()
G.add_nodes_from(range(len(R["nodes"])))
for s, t, w in R["links"]: G.add_edge(s, t, weight=w)
cl = P["clusters"]
comms = {}
for i, c in enumerate(cl): comms.setdefault(c, set()).add(i)
q_nx = modularity(G, list(comms.values()), weight="weight")
ok = abs(q_nx - P["Q"]) <= 5e-4   # tool rounds Q to 3 dp
best = community_louvain.best_partition(G, weight="weight", random_state=42)
bc = {}
for n2, c in best.items(): bc.setdefault(c, set()).add(n2)
q_best = modularity(G, list(bc.values()), weight="weight")
band = P["Q"] >= q_best - 0.05
print(f"tool Q={P['Q']} | networkx Q(same partition)={q_nx:.6f} | python-louvain best Q={q_best:.4f}")
print(f"modularity.crosslang {'PASS' if ok else 'FAIL'} | quality.band {'PASS' if band else 'FAIL'}")
exit(0 if (ok and band) else 1)
