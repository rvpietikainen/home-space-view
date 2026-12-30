#!/usr/bin/env python3
"""Fetches city names (CC0) from Wikidata for the places used by build_data.py.
Usage: wikidata_labels.py ne_10m_populated_places.geojson wd_labels.json"""
import json, sys, urllib.request, urllib.parse, time
src = sys.argv[1]; out = sys.argv[2]
LANGS = ["en","fi","sv","nb","da","de","fr","es","it","nl","pt","pl","zh","ja"]
d = json.load(open(src)); qids = []
for f in d["features"]:
    p = f["properties"]
    if p["SCALERANK"] > 5 and not p["ADM0CAP"]: continue
    if p.get("WIKIDATAID"): qids.append(p["WIKIDATAID"])
res = {}
for i in range(0, len(qids), 300):
    chunk = qids[i:i+300]
    q = "SELECT ?item ?l WHERE { VALUES ?item { %s } ?item rdfs:label ?l . FILTER(LANG(?l) IN (%s)) }" % (" ".join("wd:" + x for x in chunk), ",".join('"%s"' % l for l in LANGS))
    req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(), headers={"User-Agent": "space-globe-card-build/0.2 (data build script)", "Accept": "application/sparql-results+json"})
    r = json.load(urllib.request.urlopen(req, timeout=60))
    for b in r["results"]["bindings"]:
        qid = b["item"]["value"].rsplit("/", 1)[1]; res.setdefault(qid, {})[b["l"]["xml:lang"]] = b["l"]["value"]
    print(i, len(res), file=sys.stderr); time.sleep(2)
json.dump(res, open(out, "w"), ensure_ascii=False)
