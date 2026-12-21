"""Makes the stand-in word pictures: content/syllabus/<rank>/pictures.json (word -> Noto Emoji code point; n5, or --rank n4) into
apps/web/public/words/<word code>.webp, from the 3D PNGs of a Noto Emoji checkout (github.com/googlefonts/noto-emoji,
3D/png/512). Needs ImageMagick (convert). A word whose file is already an illustration (not listed in
public/words/stand-ins.json) is left alone.

  python3 -I tools/syllabus/pictures.py /path/to/noto-emoji
  python3 -I tools/syllabus/pictures.py /path/to/noto-emoji --rank n4
"""

import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "apps", "web", "public", "words")


def main():
    args = sys.argv[1:]
    rank = "n5"
    if "--rank" in args:
        i = args.index("--rank")
        rank = args[i + 1]
        del args[i : i + 2]
    noto = args[0]
    syllabus = json.load(open(os.path.join(ROOT, "content", "syllabus", rank, "syllabus.json"), encoding="utf-8"))
    words = [i for p in syllabus["places"] for i in p["items"] if i["kind"] == "word"]
    labels = [w["label"] for w in words]
    key = lambda w: f"{w['label']}:{w['reading']}" if labels.count(w["label"]) > 1 else w["label"]
    code_of = {key(w): w["code"] for w in words}
    wanted = {k: v for k, v in json.load(open(os.path.join(ROOT, "content", "syllabus", rank, "pictures.json"), encoding="utf-8")).items() if not k.startswith("_")}
    os.makedirs(OUT, exist_ok=True)
    stand_ins_path = os.path.join(OUT, "stand-ins.json")
    stand_ins = json.load(open(stand_ins_path)) if os.path.exists(stand_ins_path) else {}
    missing = []
    for word, cp in wanted.items():
        code = code_of.get(word)
        if not code:
            sys.exit(f"{word}: not a word of the syllabus")
        dest = os.path.join(OUT, f"{code}.webp")
        if os.path.exists(dest) and code not in stand_ins:
            continue  # an illustration: keep it
        src = os.path.join(noto, "3D", "png", "512", f"emoji_u{cp}.png")
        if not os.path.exists(src):
            missing.append(f"{word} ({cp})")
            continue
        subprocess.run(["convert", src, "-resize", "256x256", "-quality", "82", dest], check=True)
        stand_ins[code] = {"word": word, "noto": cp}
    json.dump(dict(sorted(stand_ins.items())), open(stand_ins_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if missing:
        sys.exit("not in the checkout: " + ", ".join(missing))
    print(f"{len(stand_ins)} stand-in pictures in {OUT}")


if __name__ == "__main__":
    main()
