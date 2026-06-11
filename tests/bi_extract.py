#!/usr/bin/env python3
"""Extract Biblio Infinity's computational functions VERBATIM from the live
index.html into a testable Node module + record sync hashes so the validated
code can be proven identical to what is served."""
import re, json, hashlib, sys

SRC = open("live_index.html", encoding="utf-8").read()
LINES = SRC.split("\n")

def find_start(pattern):
    for i, l in enumerate(LINES):
        if re.search(pattern, l):
            return i
    raise SystemExit("ANCHOR NOT FOUND: " + pattern)

def brace_slice(start_line):
    """From start_line, slice until braces balance (string/comment aware)."""
    text = "\n".join(LINES[start_line:])
    i = text.index("{")
    depth = 0; j = i
    in_s = None; esc = False; in_lc = False; in_bc = False
    while j < len(text):
        c = text[j]
        if in_lc:
            if c == "\n": in_lc = False
        elif in_bc:
            if c == "*" and j + 1 < len(text) and text[j+1] == "/": in_bc = False; j += 1
        elif in_s:
            if esc: esc = False
            elif c == "\\": esc = True
            elif c == in_s: in_s = None
        else:
            if c in "'\"`": in_s = c
            elif c == "/" and j + 1 < len(text) and text[j+1] == "/": in_lc = True
            elif c == "/" and j + 1 < len(text) and text[j+1] == "*": in_bc = True
            elif c == "/":
                # regex literal? look back at last non-space char
                k = j - 1
                while k >= 0 and text[k] in " \t\n": k -= 1
                if k < 0 or text[k] in "(=,:;!&|?{[+*%~^<>" or text[k-5:k+1].endswith("return"):
                    # skip to unescaped closing /, honoring [...] classes
                    p = j + 1; esc2 = False; in_cls = False
                    while p < len(text):
                        ch = text[p]
                        if esc2: esc2 = False
                        elif ch == "\\": esc2 = True
                        elif in_cls:
                            if ch == "]": in_cls = False
                        elif ch == "[": in_cls = True
                        elif ch == "/": break
                        elif ch == "\n": break
                        p += 1
                    j = p
            elif c == "{": depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    return text[:j+1]
        j += 1
    raise SystemExit("UNBALANCED at line %d" % start_line)

FUNCS = ["RNG","parseCSV","detectScopus","normKey","displayForm","buildCooccurrenceDocs",
         "splitList","normalizedLinks","louvain","canonCountry","countriesFromAffil",
         "scopusToRecords","surnameOf","refKey","refYear","buildCocitation","buildCoupling",
         "cleanDOI","gIndex","hIndex","bradford","lotka","corpusStats","networkMetrics"]

parts, hashes = [], {}
# plain functions
for name in FUNCS:
    s = find_start(r"^function %s\(" % re.escape(name))
    body = brace_slice(s)
    parts.append(body)
    hashes[name] = hashlib.sha256(body.encode()).hexdigest()

# COUNTRY_FIX const (single line)
cf_line = LINES[find_start(r"^const COUNTRY_FIX = ")]
parts.insert(0, cf_line)
hashes["COUNTRY_FIX"] = hashlib.sha256(cf_line.encode()).hexdigest()

# Metrics methods -> standalone wrapper object
metrics_parts = []
for m, pat in [("betweenness", r"^\s*betweenness\(n, adjIdx\)\{"),
               ("kleinberg",   r"^\s*kleinberg\(years, events"),
               ("modularityQ", r"^\s*modularityQ\(items, links\)\{")]:
    s = find_start(pat)
    body = brace_slice(s).strip()
    metrics_parts.append(body)
    hashes["Metrics." + m] = hashlib.sha256(body.encode()).hexdigest()
parts.append("const MetricsX = {\n" + ",\n".join(metrics_parts) + "\n};")

# RPYS core lines from renderRPYS (count loop + median-deviation), sync-guarded
s = find_start(r"^function renderRPYS\(")
rblock = brace_slice(s)
m1 = re.search(r"(const counts = new Map\(\).*?counts\.set\(y[^\n]*\n)", rblock, re.S)
m2 = re.search(r"(const years = Array\.from\(counts\.keys.*?d\.dev = d\.n - win\[Math\.floor\(win\.length / 2\)\]; \}\);)", rblock, re.S)
if not (m1 and m2): raise SystemExit("RPYS anchors not found")
rpys_src = m1.group(1) + "\n" + m2.group(1)
hashes["rpysCore"] = hashlib.sha256(rpys_src.encode()).hexdigest()
parts.append("""function rpysCore(recs){
""" + m1.group(1).replace("const counts", "  const counts") + """
""" + m2.group(1) + """
  return { counts, seq };
}""")

prelude = """/* AUTO-EXTRACTED from live biblioinfinity/index.html — DO NOT EDIT.
   Regenerate with bi_extract.py. Verbatim function bodies; stubs below are
   page-default no-ops (no thesaurus loaded; State injected by tests). */
var Thesaurus = { apply: t => t };
var State = { graph: null };
"""
exports = "\nmodule.exports = { %s, MetricsX, rpysCore, State };\n" % ", ".join(FUNCS)
open("bi_engine.js", "w", encoding="utf-8").write(prelude + "\n\n".join(parts) + exports)
open("bi_sync_hashes.json", "w").write(json.dumps(hashes, indent=1))
print("extracted", len(hashes), "units ->", "bi_engine.js")
