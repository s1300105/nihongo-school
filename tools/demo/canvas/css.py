"""Writes the canvas stylesheet (root/project/app.css) from the web build's CSS.

Only the latin and latin-ext Inter faces are kept, pointed at the font files already uploaded to the
canvas artifact (their asset ids below). Run it in $CANVAS_DIR after `npm run build` in apps/web.
"""

import glob
import os
import re
import sys

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "apps", "web", ".next", "static", "chunks")
BLOB = {"latin-ext": "/_blob/1fe85d16cc837f5bad290caacb400ef5", "latin": "/_blob/c6917288558d4254b0d65c7b2030be89"}

css = "".join(open(f).read() for f in sorted(glob.glob(os.path.join(WEB, "*.css"))))
if not css:
    sys.exit("no CSS found: build apps/web first")


def face(m: re.Match) -> str:
    src = re.search(r"inter-([a-z-]+)-wght-normal", m.group(0))
    if not src or src.group(1) not in BLOB:
        return ""
    return re.sub(r"url\([^)]*\)", f"url({BLOB[src.group(1)]})", m.group(0))


out = re.sub(r"@font-face\{[^}]*\}", face, css)
os.makedirs("root/project", exist_ok=True)
open("root/project/app.css", "w").write(out)
print(len(out) // 1024, "KB")
