/* AUTO-EXTRACTED from live biblioinfinity/index.html — DO NOT EDIT.
   Regenerate with bi_extract.py. Verbatim function bodies; stubs below are
   page-default no-ops (no thesaurus loaded; State injected by tests). */
var Thesaurus = { apply: t => t };
var State = { graph: null };
const COUNTRY_FIX = {'usa':'United States','united states of america':'United States','uk':'United Kingdom','great britain':'United Kingdom','england':'United Kingdom','scotland':'United Kingdom','wales':'United Kingdom','northern ireland':'United Kingdom','peoples r china':'China',"people's republic of china":'China','pr china':'China','russian federation':'Russia','republic of korea':'South Korea','korea':'South Korea','viet nam':'Vietnam','uae':'United Arab Emirates','u arab emirates':'United Arab Emirates','czech republic':'Czechia','turkiye':'Turkey'};

function RNG(seed){ let a = seed >>> 0; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function parseCSV(text){
  const rows = []; let row = [], field = '', inQ = false;
  // strip BOM
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (inQ){
      if (c === '"'){ if (text[i+1] === '"'){ field += '"'; i++; } else inQ = false; }
      else field += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ','){ row.push(field); field = ''; }
      else if (c === '\n'){ row.push(field); field = ''; rows.push(row); row = []; }
      else if (c === '\r'){ /* skip */ }
      else field += c;
    }
  }
  if (field.length || row.length){ row.push(field); rows.push(row); }
  // drop trailing empty rows
  while (rows.length && rows[rows.length-1].every(f => !f.trim())) rows.pop();
  return rows;
}

function detectScopus(rows){
  if (!rows.length) return null;
  const h = rows[0].map(x => x.toLowerCase().trim());
  const col = names => { for (const n of names){ const i = h.indexOf(n); if (i !== -1) return i; } return -1; };
  const map = {
    authors: col(['authors', 'author full names', 'author(s)']),
    authKw: col(['author keywords']),
    idxKw: col(['index keywords']),
    year: col(['year']),
    cited: col(['cited by', 'citations']),
    title: col(['title', 'document title']),
    source: col(['source title'])
  };
  if (map.authKw === -1 && map.idxKw === -1 && map.authors === -1) return null;
  return map;
}

function normKey(s){ return s.trim().toLowerCase().replace(/\s+/g, ' '); }

function displayForm(variants){
  // pick most frequent original casing; prefer one that is not ALL CAPS
  let best = null, bestN = -1;
  for (const [form, n] of variants){
    const bonus = (form === form.toUpperCase()) ? 0 : 0.5;
    if (n + bonus > bestN){ bestN = n + bonus; best = form; }
  }
  return best;
}

function buildCooccurrenceDocs(docList, opts, weightLabel){
  const occ = new Map();      // key -> count
  const forms = new Map();    // key -> Map(originalForm -> count)
  const yearSum = new Map(), yearN = new Map(), citSum = new Map();
  const docs = [];
  for (const d of docList){
    let toks = (d.tokens || []).map(t => Thesaurus.apply(String(t).trim())).filter(Boolean).map(t => String(t).trim()).filter(Boolean);
    if (!toks.length) continue;
    // unique per document
    const seen = new Set(), uniq = [];
    for (const t of toks){
      const k = normKey(t); if (seen.has(k)) continue; seen.add(k); uniq.push({k, t});
      occ.set(k, (occ.get(k) || 0) + 1);
      if (!forms.has(k)) forms.set(k, new Map());
      const fm = forms.get(k); fm.set(t, (fm.get(t) || 0) + 1);
    }
    const year = d.year != null ? d.year : NaN;
    const cited = d.tc != null ? d.tc : NaN;
    for (const {k} of uniq){
      if (!isNaN(year)){ yearSum.set(k, (yearSum.get(k) || 0) + year); yearN.set(k, (yearN.get(k) || 0) + 1); }
      if (!isNaN(cited)) citSum.set(k, (citSum.get(k) || 0) + cited);
    }
    docs.push(uniq.map(u => u.k));
  }
  // threshold
  let keys = Array.from(occ.keys()).filter(k => occ.get(k) >= opts.minOcc);
  keys.sort((a, b) => occ.get(b) - occ.get(a));
  if (keys.length > opts.maxItems) keys = keys.slice(0, opts.maxItems);
  const keep = new Set(keys);
  const index = new Map(); keys.forEach((k, i) => index.set(k, i));
  // pair counts
  const pair = new Map();
  for (const doc of docs){
    const present = doc.filter(k => keep.has(k));
    for (let i = 0; i < present.length; i++)
      for (let j = i + 1; j < present.length; j++){
        const a = index.get(present[i]), b = index.get(present[j]);
        const key = a < b ? a * 100000 + b : b * 100000 + a;
        pair.set(key, (pair.get(key) || 0) + (opts.fractional && present.length > 1 ? 1 / (present.length - 1) : 1));
      }
  }
  let items = keys.map((k, i) => {
    const n = occ.get(k);
    const it = { id: String(i + 1), label: displayForm(forms.get(k)), x: null, y: null, cluster: null,
      weights: {[weightLabel || 'Occurrences']: n}, scores: {} };
    if (yearN.get(k)) it.scores['Avg. pub. year'] = +(yearSum.get(k) / yearN.get(k)).toFixed(2);
    if (citSum.has(k)) it.scores['Avg. citations'] = +(citSum.get(k) / n).toFixed(2);
    it.weight = n;
    return it;
  });
  let links = [];
  for (const [key, w] of pair){
    const a = Math.floor(key / 100000), b = key % 100000;
    links.push({s: a, t: b, w: +(+w).toFixed(3)});
  }
  if (opts.largestComp){ const lc = largestComponent(items, links); items = lc.items; links = lc.links; items.forEach((it, i) => it.id = String(i + 1)); }
  return {items, links, meta: {source: 'records', weightLabel: weightLabel || 'Occurrences', docCount: docs.length}};
}

function splitList(s){ return String(s || '').split(';').map(x => x.trim()).filter(x => x && x !== '[No author name available]'); }

function normalizedLinks(g){
  const str = new Array(g.items.length).fill(0);
  let total = 0;
  for (const l of g.links){ str[l.s] += l.w; str[l.t] += l.w; total += l.w; }
  return g.links.map(l => ({ s: l.s, t: l.t, w: l.w, a: (2 * total * l.w) / Math.max(1e-9, str[l.s] * str[l.t]) }));
}

function louvain(nNodes, links, resolution, seed){
  resolution = resolution || 1;
  const rng = RNG(seed || 42);

  function onePass(n, adj, m2, gamma){
    // adj: array of arrays [{j,w}] ; m2 = total weight*2
    const community = new Array(n); for (let i = 0; i < n; i++) community[i] = i;
    const ktot = new Array(n).fill(0);
    for (let i = 0; i < n; i++) for (const e of adj[i]) ktot[i] += e.w;
    const sigmaTot = ktot.slice();
    let improved = false, moved = true, guard = 0;
    const order = Array.from({length: n}, (_, i) => i);
    while (moved && guard++ < 100){
      moved = false;
      // shuffle order
      for (let i = n - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
      for (const v of order){
        const cv = community[v];
        // weights to neighboring communities
        const wTo = new Map();
        for (const e of adj[v]){ if (e.j === v) continue; const c = community[e.j]; wTo.set(c, (wTo.get(c) || 0) + e.w); }
        // remove v
        sigmaTot[cv] -= ktot[v];
        let bestC = cv, bestGain = (wTo.get(cv) || 0) - gamma * sigmaTot[cv] * ktot[v] / m2;
        for (const [c, w] of wTo){
          if (c === cv) continue;
          const gain = w - gamma * sigmaTot[c] * ktot[v] / m2;
          if (gain > bestGain + 1e-12){ bestGain = gain; bestC = c; }
        }
        sigmaTot[bestC] += ktot[v];
        if (bestC !== cv){ community[v] = bestC; moved = true; improved = true; }
      }
    }
    return {community, improved};
  }

  // build initial adjacency
  let n = nNodes;
  let adj = Array.from({length: n}, () => []);
  let m2 = 0;
  for (const l of links){
    if (l.s === l.t) continue;
    adj[l.s].push({j: l.t, w: l.w}); adj[l.t].push({j: l.s, w: l.w}); m2 += 2 * l.w;
  }
  if (m2 === 0) return new Array(nNodes).fill(1);

  let mapping = Array.from({length: nNodes}, (_, i) => i); // node -> current super-node
  let level = 0;
  while (level++ < 12){
    const {community, improved} = onePass(n, adj, m2, resolution);
    // compact community ids
    const ids = new Map(); let next = 0;
    const comp = community.map(c => { if (!ids.has(c)) ids.set(c, next++); return ids.get(c); });
    mapping = mapping.map(s => comp[s]);
    if (!improved || next === n) break;
    // aggregate graph
    const agg = new Map();
    for (let i = 0; i < n; i++) for (const e of adj[i]){
      const a = comp[i], b = comp[e.j];
      if (a > b) continue; // count each undirected pair once (i<j) and self loops once
      const key = a * 1000000 + b;
      agg.set(key, (agg.get(key) || 0) + (a === b ? e.w / 2 : e.w));
    }
    n = next;
    adj = Array.from({length: n}, () => []);
    for (const [key, w] of agg){
      const a = Math.floor(key / 1000000), b = key % 1000000;
      if (a === b){ adj[a].push({j: a, w: w * 2}); } else { adj[a].push({j: b, w}); adj[b].push({j: a, w}); }
    }
  }
  // renumber clusters by size (1 = largest)
  const sizes = new Map();
  mapping.forEach(c => sizes.set(c, (sizes.get(c) || 0) + 1));
  const ranked = Array.from(sizes.keys()).sort((a, b) => sizes.get(b) - sizes.get(a));
  const rank = new Map(); ranked.forEach((c, i) => rank.set(c, i + 1));
  return mapping.map(c => rank.get(c));
}

function canonCountry(s){
  s = String(s || '').trim().replace(/\.+$/, '').trim();
  if (!s || /\d/.test(s) || s.length < 3 || s.length > 40) return null;
  const k = s.toLowerCase();
  const fixed = COUNTRY_FIX[k] || s;
  return fixed.replace(/\b\w/g, c => c.toUpperCase()).replace(/\bOf\b/g, 'of').replace(/\bAnd\b/g, 'and');
}

function countriesFromAffil(text, sep){
  const cs = new Set();
  for (const chunk of String(text || '').split(sep || ';')){
    if (!chunk.trim()) continue;
    let c = null;
    if (/\bUSA\.?\s*$/.test(chunk)) c = 'United States';
    else { const parts = chunk.split(','); c = canonCountry(parts[parts.length - 1] || ''); }
    if (c) cs.add(c);
  }
  return Array.from(cs);
}

function scopusToRecords(rows, cols){
  const h = rows[0].map(x => x.toLowerCase().trim());
  const iAff = h.indexOf('affiliations'), iAwa = h.indexOf('authors with affiliations');
  const iAbs = h.indexOf('abstract'), iRef = h.indexOf('references');
  const iDoi = h.indexOf('doi');
  const iDt = h.indexOf('document type'); let iLa = h.indexOf('language of original document'); if (iLa === -1) iLa = h.indexOf('language');
  const recs = [];
  for (let r = 1; r < rows.length; r++){
    const row = rows[r]; if (!row || row.length < 2) continue;
    const rec = {
      authors: cols.authors !== -1 ? splitList(row[cols.authors]) : [],
      year: cols.year !== -1 ? (parseInt(row[cols.year]) || null) : null,
      tc: cols.cited !== -1 ? (parseInt(row[cols.cited]) || 0) : 0,
      title: cols.title !== -1 ? String(row[cols.title] || '').trim() : '',
      source: cols.source !== -1 ? String(row[cols.source] || '').trim() : '',
      akw: cols.authKw !== -1 ? splitList(row[cols.authKw]) : [],
      ikw: cols.idxKw !== -1 ? splitList(row[cols.idxKw]) : [],
      countries: countriesFromAffil(iAff !== -1 ? row[iAff] : (iAwa !== -1 ? row[iAwa] : '')),
      affil: iAff !== -1 ? String(row[iAff] || '') : (iAwa !== -1 ? String(row[iAwa] || '') : ''),
      abs: iAbs !== -1 ? String(row[iAbs] || '').trim() : '',
      refs: iRef !== -1 ? String(row[iRef] || '').split(';').map(s => s.trim()).filter(s => s.length > 8) : [],
      doi: iDoi !== -1 ? cleanDOI(row[iDoi]) : '',
      doctype: iDt !== -1 ? String(row[iDt] || '').trim() : '',
      lang: iLa !== -1 ? String(row[iLa] || '').trim() : ''
    };
    if (rec.title || rec.authors.length || rec.akw.length) recs.push(rec);
  }
  return recs.length ? recs : null;
}

function surnameOf(a){
  a = String(a || '').trim();
  if (!a) return 'Anon';
  if (a.includes(',')) return a.split(',')[0].trim();
  const p = a.split(/\s+/);
  if (p.length === 1) return p[0];
  const last = p[p.length - 1];
  if (/^[A-Za-z]\.?([A-Za-z]\.?)?$/.test(last)) return p.slice(0, -1).join(' ');  // trailing initials: "Smith J." / "Smith J.K."
  return last;
}

function refKey(refStr){
  const s = String(refStr || '').trim();
  if (s.length < 8) return null;
  let m = s.match(/^([A-ZÀ-Ý][^,(]{1,28}?)[, ].{0,160}?\((\d{4})\)/);   // Scopus "Author X., …, (1999)"
  if (!m) m = s.match(/^([A-ZÀ-Ý][^,]{1,28}),\s*(\d{4})/);              // WoS "Author C, 1999, J …"
  if (m){
    const surname = m[1].trim().replace(/\s+[A-Z]\.?$/, '');
    return surname.toLowerCase().replace(/[^a-zà-ý' -]/g, '') + ' (' + m[2] + ')';
  }
  return s.slice(0, 40).toLowerCase();
}

function refYear(key){ const m = key.match(/\((\d{4})\)/); return m ? parseInt(m[1]) : null; }

function buildCocitation(records, opts){
  const docs = records.map(r => ({
    tokens: (r.refs || []).slice(0, 250).map(refKey).filter(Boolean),
    year: r.year, tc: r.tc
  }));
  const g = buildCooccurrenceDocs(docs, opts, 'Citations');
  // year score of the cited reference itself (intellectual base age)
  g.items.forEach(it => { const y = refYear(it.label); if (y) it.scores['Ref. year'] = y; });
  g.meta.docCount = records.length;
  g.meta.unit = 'cited references';
  return g;
}

function buildCoupling(records, opts){
  // items = corpus documents; link = number of shared cited references
  const withRefs = records.map((r, i) => ({r, i, keys: new Set((r.refs || []).slice(0, 250).map(refKey).filter(Boolean))}))
                          .filter(d => d.keys.size >= 2);
  // invert
  const refToDocs = new Map();
  withRefs.forEach((d, di) => { for (const k of d.keys){ if (!refToDocs.has(k)) refToDocs.set(k, []); refToDocs.get(k).push(di); } });
  const pair = new Map();
  for (const [, ds] of refToDocs){
    if (ds.length < 2 || ds.length > 200) continue;
    for (let a = 0; a < ds.length; a++)
      for (let b = a + 1; b < ds.length; b++){
        const key = ds[a] * 100000 + ds[b];
        pair.set(key, (pair.get(key) || 0) + 1);
      }
  }
  let items = withRefs.map((d, di) => {
    const r = d.r;
    const first = surnameOf(r.authors[0]);
    const it = {
      id: String(di + 1),
      label: `${first} (${r.year || '?'})`,
      x: null, y: null, cluster: null,
      weights: {'Citations': r.tc || 0, 'References': d.keys.size},
      scores: {}, weight: Math.max(1, r.tc || 0), _title: r.title
    };
    if (r.year) it.scores['Avg. pub. year'] = r.year;
    if (r.tc != null) it.scores['Avg. citations'] = r.tc;
    return it;
  });
  let links = [];
  for (const [key, w] of pair){
    if (w < (opts.minOcc || 2)) continue;
    links.push({s: Math.floor(key / 100000), t: key % 100000, w});
  }
  // drop isolated, cap items by weight
  const used = new Set(); links.forEach(l => { used.add(l.s); used.add(l.t); });
  const keep = items.map((_, i) => i).filter(i => used.has(i));
  keep.sort((a, b) => (items[b].weight) - (items[a].weight));
  const kept = new Set(keep.slice(0, opts.maxItems || 300));
  const remap = new Map(); const newItems = [];
  items.forEach((it, i) => { if (kept.has(i)){ remap.set(i, newItems.length); it.id = String(newItems.length + 1); newItems.push(it); } });
  links = links.filter(l => remap.has(l.s) && remap.has(l.t)).map(l => ({s: remap.get(l.s), t: remap.get(l.t), w: l.w}));
  let g = {items: newItems, links, meta: {source: 'records', weightLabel: 'Citations', docCount: records.length, unit: 'documents'}};
  if (opts.largestComp){ const lc = largestComponent(g.items, g.links); g.items = lc.items; g.links = lc.links; g.items.forEach((it, i) => it.id = String(i + 1)); }
  return g;
}

function cleanDOI(s){
  s = String(s || '').trim().toLowerCase();
  return s.replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '') || '';
}

function gIndex(tcs){
  const s = tcs.slice().sort((a, b) => b - a);
  let cum = 0, g = 0;
  for (let i = 0; i < s.length; i++){ cum += s[i]; if (cum >= (i + 1) * (i + 1)) g = i + 1; else break; }
  return g;
}

function hIndex(tcs){
  const s = tcs.slice().sort((a, b) => b - a);
  let h = 0; while (h < s.length && s[h] >= h + 1) h++;
  return h;
}

function bradford(records){
  const m = new Map();
  records.forEach(r => { if (r.source){ const k = r.source.trim(); m.set(k, (m.get(k) || 0) + 1); } });
  if (!m.size) return null;
  const rows = Array.from(m.entries()).map(([source, n]) => ({source, n})).sort((a, b) => b.n - a.n);
  const total = rows.reduce((s, r) => s + r.n, 0);
  const third = total / 3;
  let cum = 0, rank = 0;
  const zoneCounts = [0, 0, 0], zoneArticles = [0, 0, 0];
  for (const r of rows){
    rank++;
    r.rank = rank;
    const before = cum;            // cumulative BEFORE this journal
    cum += r.n; r.cum = cum;
    // zone by which third the journal's starting point falls in → first journal always core
    r.zone = Math.min(3, Math.floor(before / third) + 1);
    zoneCounts[r.zone - 1]++; zoneArticles[r.zone - 1] += r.n;
  }
  const core = rows.filter(r => r.zone === 1);
  return {rows, total, zones: [1, 2, 3].map(z => ({zone: z, journals: zoneCounts[z - 1], articles: zoneArticles[z - 1]})), core};
}

function lotka(records){
  const pubs = new Map();      // author -> #docs
  records.forEach(r => { const seen = new Set(); r.authors.forEach(a => { const k = a.trim().toLowerCase(); if (k && !seen.has(k)){ seen.add(k); pubs.set(k, (pubs.get(k) || 0) + 1); } }); });
  if (pubs.size < 3) return null;
  const dist = new Map();       // n papers -> #authors
  for (const c of pubs.values()) dist.set(c, (dist.get(c) || 0) + 1);
  const xs = Array.from(dist.keys()).sort((a, b) => a - b);
  const totalAuthors = pubs.size;
  const rows = xs.map(x => ({papers: x, authors: dist.get(x), prop: dist.get(x) / totalAuthors}));
  // fit beta by least squares on log(authors) = log(C) - beta*log(papers)
  let sx = 0, sy = 0, sxx = 0, sxy = 0, k = 0;
  for (const r of rows){ const lx = Math.log(r.papers), ly = Math.log(r.authors); sx += lx; sy += ly; sxx += lx * lx; sxy += lx * ly; k++; }
  const beta = k > 1 ? -((k * sxy - sx * sy) / (k * sxx - sx * sx)) : 2;
  const C = rows[0].authors;   // authors with 1 paper ≈ C (theoretical 1/1^beta)
  // theoretical Lotka with classic beta=2: f(n)= f(1)/n^2
  rows.forEach(r => { r.theoretical = +(C / Math.pow(r.papers, 2) / totalAuthors).toFixed(4); r.prop = +r.prop.toFixed(4); });
  const singlePct = (dist.get(1) || 0) / totalAuthors;
  return {rows, beta: +beta.toFixed(3), totalAuthors, singlePct: +singlePct.toFixed(3), maxPapers: xs[xs.length - 1]};
}

function corpusStats(records){
  const n = records.length;
  const yrs = records.map(r => r.year).filter(Boolean);
  const y0 = yrs.length ? Math.min(...yrs) : null, y1 = yrs.length ? Math.max(...yrs) : null;
  const perYear = {}; if (y0 != null) for (let y = y0; y <= y1; y++) perYear[y] = 0;
  yrs.forEach(y => perYear[y] = (perYear[y] || 0) + 1);
  const cites = records.map(r => r.tc || 0);
  const totalC = cites.reduce((a, b) => a + b, 0);
  const meanC = n ? totalC / n : 0;
  const sorted = cites.slice().sort((a, b) => b - a);
  let h = 0; while (h < sorted.length && sorted[h] >= h + 1) h++;
  let g = 0, cum = 0; for (let i = 0; i < sorted.length; i++){ cum += sorted[i]; if (cum >= (i + 1) * (i + 1)) g = i + 1; else break; }
  const srcs = new Map(), auths = new Map(), ctry = new Map(), kw = new Map();
  let intl = 0;
  records.forEach(r => {
    if (r.source){ const s = r.source.trim(); if (s) srcs.set(s, (srcs.get(s) || 0) + 1); }
    (r.authors || []).forEach(a => auths.set(a, (auths.get(a) || 0) + 1));
    const cset = new Set(r.countries || []); if (cset.size > 1) intl++; cset.forEach(c => ctry.set(c, (ctry.get(c) || 0) + 1));
    const seen = new Set(); r.akw.concat(r.ikw).forEach(k => { const nk = normKey(k); if (nk && !seen.has(nk)){ seen.add(nk); kw.set(nk, (kw.get(nk) || 0) + 1); } });
  });
  const cagr = (y0 && y1 && y1 > y0 && perYear[y0] > 0) ? (Math.pow((perYear[y1] || 1) / (perYear[y0] || 1), 1 / (y1 - y0)) - 1) : null;
  const top = (m, k) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, k || 10);
  return {n, y0, y1, perYear, totalC, meanC, h, g, nSources: srcs.size, nAuthors: auths.size, nCountries: ctry.size,
    intlPct: n ? intl / n * 100 : 0, cagr, topKeywords: top(kw, 15), topSources: top(srcs, 10), topAuthors: top(auths, 10), topCountries: top(ctry, 10),
    kwMap: kw, doiSet: new Set(records.map(r => r.doi).filter(Boolean))};
}

function networkMetrics(){
  const g = State.graph; if (!g || !g.items.length) return null;
  const n = g.items.length, links = g.links || [];
  const L = links.length;
  const adj = new Map();
  for (let i = 0; i < n; i++) adj.set(i, new Set());
  for (const l of links){ adj.get(l.s).add(l.t); adj.get(l.t).add(l.s); }
  const deg = Array.from(adj.values(), s => s.size);
  const avgDeg = deg.reduce((a, b) => a + b, 0) / n;
  const isolates = deg.filter(d => d === 0).length;
  const seen = new Array(n).fill(false); let comps = 0, largest = [], cur;
  for (let i = 0; i < n; i++){
    if (seen[i]) continue;
    comps++; cur = []; const q = [i]; seen[i] = true;
    while (q.length){ const u = q.pop(); cur.push(u); for (const v of adj.get(u)) if (!seen[v]){ seen[v] = true; q.push(v); } }
    if (cur.length > largest.length) largest = cur;
  }
  let cc = 0, ccN = 0;
  const sample = largest.length > 400 ? largest.filter((_, k) => k % Math.ceil(largest.length / 400) === 0) : largest;
  for (const u of sample){
    const nb = Array.from(adj.get(u)); if (nb.length < 2) continue;
    let tri = 0, pairs = 0;
    for (let a = 0; a < nb.length; a++) for (let b = a + 1; b < nb.length; b++){ pairs++; if (adj.get(nb[a]).has(nb[b])) tri++; }
    if (pairs){ cc += tri / pairs; ccN++; }
  }
  let dia = 0, pathSum = 0, pathN = 0;
  const srcs = largest.length > 60 ? largest.filter((_, k) => k % Math.ceil(largest.length / 60) === 0) : largest;
  for (const s0 of srcs){
    const dist = new Map([[s0, 0]]); const q = [s0];
    for (let qi = 0; qi < q.length; qi++){
      const u = q[qi], du = dist.get(u);
      for (const v of adj.get(u)) if (!dist.has(v)){ dist.set(v, du + 1); q.push(v); }
    }
    for (const d of dist.values()){ if (d > dia) dia = d; if (d > 0){ pathSum += d; pathN++; } }
  }
  return {
    items: n, links: L,
    density: n > 1 ? (2 * L / (n * (n - 1))) : 0,
    avgDeg, comps, isolates,
    largestPct: Math.round(largest.length / n * 100),
    clustering: ccN ? cc / ccN : 0,
    avgPath: pathN ? pathSum / pathN : 0,
    diameter: dia, approx: largest.length > 60
  };
}

const MetricsX = {
betweenness(n, adjIdx){
    const cb = new Float64Array(n);
    const dist = new Int32Array(n), sigma = new Float64Array(n), delta = new Float64Array(n);
    const order = new Int32Array(n), queue = new Int32Array(n);
    const preds = Array.from({length: n}, () => []);
    for (let s = 0; s < n; s++){
      dist.fill(-1); sigma.fill(0); delta.fill(0);
      for (let i = 0; i < n; i++) preds[i].length = 0;
      let qh = 0, qt = 0, oi = 0;
      dist[s] = 0; sigma[s] = 1; queue[qt++] = s;
      while (qh < qt){
        const v = queue[qh++]; order[oi++] = v;
        for (const e of adjIdx[v]){
          const w = e.j;
          if (dist[w] < 0){ dist[w] = dist[v] + 1; queue[qt++] = w; }
          if (dist[w] === dist[v] + 1){ sigma[w] += sigma[v]; preds[w].push(v); }
        }
      }
      for (let i = oi - 1; i > 0; i--){
        const w = order[i];
        for (const v of preds[w]) delta[v] += sigma[v] / sigma[w] * (1 + delta[w]);
        if (w !== s) cb[w] += delta[w];
      }
    }
    const norm = (n - 1) * (n - 2); // undirected counted twice → /2 then /((n-1)(n-2)/2)
    const out = new Float64Array(n);
    if (norm > 0) for (let i = 0; i < n; i++) out[i] = cb[i] / norm;
    return out;
  },
kleinberg(years, events, trials, s, gamma){
    s = s || 2; gamma = gamma || 1;
    const T = years.length;
    let R = 0, D = 0;
    for (let t = 0; t < T; t++){ R += events[t]; D += trials[t]; }
    if (!R || !D || T < 2) return null;
    const p0 = Math.min(0.9999, R / D), p1 = Math.min(0.9999, p0 * s);
    if (p1 <= p0) return null;
    const lnTrans = gamma * Math.log(T);
    const cost = (c, d, p) => -(c * Math.log(p) + Math.max(0, d - c) * Math.log(1 - p));
    // Viterbi over states {0,1}
    const INF = 1e18;
    let c0 = 0, c1 = INF;
    const back0 = new Int8Array(T), back1 = new Int8Array(T);
    for (let t = 0; t < T; t++){
      const e0 = cost(events[t], trials[t], p0), e1 = cost(events[t], trials[t], p1);
      const n0 = Math.min(c0, c1) + e0;          back0[t] = c0 <= c1 ? 0 : 1;
      const n1 = Math.min(c0 + lnTrans, c1) + e1; back1[t] = (c0 + lnTrans) <= c1 ? 0 : 1;
      c0 = n0; c1 = n1;
    }
    // backtrack
    const states = new Int8Array(T);
    let st = c1 < c0 ? 1 : 0;
    for (let t = T - 1; t >= 0; t--){ states[t] = st; st = st === 1 ? back1[t] : back0[t]; }
    // collect strongest burst interval
    let best = null, cur = null;
    for (let t = 0; t < T; t++){
      if (states[t] === 1){
        const gain = cost(events[t], trials[t], p0) - cost(events[t], trials[t], p1);
        if (!cur) cur = {from: years[t], to: years[t], strength: 0};
        cur.to = years[t]; cur.strength += gain;
      } else if (cur){ if (!best || cur.strength > best.strength) best = cur; cur = null; }
    }
    if (cur && (!best || cur.strength > best.strength)) best = cur;
    if (best) best.strength = +best.strength.toFixed(2);
    return best;
  },
modularityQ(items, links){
    let m2 = 0;
    const ktot = new Map(), within = new Map();
    for (const l of links){
      m2 += 2 * l.w;
      const ca = items[l.s].cluster, cb = items[l.t].cluster;
      ktot.set(ca, (ktot.get(ca) || 0) + l.w);
      ktot.set(cb, (ktot.get(cb) || 0) + l.w);
      if (ca === cb) within.set(ca, (within.get(ca) || 0) + l.w);
    }
    if (!m2) return null;
    let q = 0;
    for (const [c, kt] of ktot){
      const win = within.get(c) || 0;
      q += (2 * win) / m2 - Math.pow(kt / m2, 2);
    }
    return +q.toFixed(3);
  }
};

function rpysCore(recs){
  const counts = new Map(); let any = 0;
  for (const r of recs) for (const ref of (r.refs || [])){ const y = refYear(ref); if (y && y >= 1800 && y <= 2030){ counts.set(y, (counts.get(y) || 0) + 1); any++; } }

const years = Array.from(counts.keys()).sort((a, b) => a - b);
  const y0 = years[0], y1 = years[years.length - 1];
  const seq = [];
  for (let y = y0; y <= y1; y++) seq.push({y, n: counts.get(y) || 0});
  seq.forEach((d, i) => { const win = []; for (let k = -2; k <= 2; k++){ const j = i + k; if (j >= 0 && j < seq.length) win.push(seq[j].n); } win.sort((a, b) => a - b); d.dev = d.n - win[Math.floor(win.length / 2)]; });
  return { counts, seq };
}
module.exports = { RNG, parseCSV, detectScopus, normKey, displayForm, buildCooccurrenceDocs, splitList, normalizedLinks, louvain, canonCountry, countriesFromAffil, scopusToRecords, surnameOf, refKey, refYear, buildCocitation, buildCoupling, cleanDOI, gIndex, hIndex, bradford, lotka, corpusStats, networkMetrics, MetricsX, rpysCore, State };
