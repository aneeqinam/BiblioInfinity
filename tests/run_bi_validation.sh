#!/bin/bash
# Biblio Infinity full validation pipeline (sync guard + 82 parity checks)
set -e
cd "$(dirname "$0")"
echo "== 1. sync guard: live file vs validated code =="
cp bi_sync_hashes.json /tmp/bi_hashes_validated.json
python3 bi_extract.py >/dev/null
python3 - <<'PY'
import json
a = json.load(open("/tmp/bi_hashes_validated.json")); b = json.load(open("bi_sync_hashes.json"))
diff = [k for k in a if a[k] != b.get(k)] + [k for k in b if k not in a]
print("sync guard:", "PASS — live functions byte-identical to validated code" if not diff else "FAIL: " + ", ".join(diff))
exit(1 if diff else 0)
PY
echo "== 2. reference generation (pandas-free python + networkx) =="
python3 gen_bi_refs.py
echo "== 3. parity tests (extracted live functions vs references) =="
node bi_test.js
echo "== 4. cross-language Louvain/modularity check =="
python3 bi_check_partition.py
echo "ALL PHASES PASSED (80 + 2 checks)"
