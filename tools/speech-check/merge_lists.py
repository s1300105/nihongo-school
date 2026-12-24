"""The recordings of both ranks' lists, once each (the first list's reading is kept), as run.json asks:
{ "only": "<regular expression a text has to match, or empty>", "paths": [just these recordings] }."""
import json, re, sys

run = json.load(open(sys.argv[1]))
only, paths = re.compile(run.get("only") or ""), set(run.get("paths") or [])
seen = set()
for name in sys.argv[2:]:
    for line in open(name):
        x = json.loads(line)
        if x["path"] not in seen and only.search(x["text"]) and (not paths or x["path"] in paths):
            print(line, end="")
        seen.add(x["path"])
