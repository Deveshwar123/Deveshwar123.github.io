#!/usr/bin/env python3
"""
Builds the fonts for the hero name animation (the name flips through many fonts, then
settles on Outfit).

For each family below: download the Latin WOFF2 from Google Fonts (full family file, no
text parameter, so the name never leaves this machine), keep it only if its licence is the
SIL Open Font License and it has every letter of the name, subset it to those letters,
rename it inside the file (generic "Name Font NN", which also satisfies the OFL rule on
Reserved Font Names for modified versions) and write:
  assets/fonts/name/nNN.woff2
  js/name-fonts.js                 (the list the animation loads, in order)
  assets/fonts/OFL-name-fonts.txt  (each font's copyright line + the OFL text)

Usage: python3 scripts/build-name-fonts.py   (needs network + fontTools with brotli)
"""
import io, json, os, re, sys, urllib.request
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAME = "Deveshwar Vankeswaram"


def _headline():
    """The hero headline ("EXPLORE MY" / "PORTFOLIO") flips through the same fonts as the name."""
    import json
    def find(o):
        if isinstance(o, dict):
            if isinstance(o.get("headline"), list) and "portraitAlt" in o: return o["headline"]
            for v in o.values():
                r = find(v)
                if r: return r
        return None
    with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "site-config.json")) as f:
        return " ".join(find(json.load(f)) or [])


HEADLINE = _headline()
TEXT = NAME + " " + HEADLINE  # every letter a kept font must have
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
# (Google Fonts family spec, weight, style) - a wide mix, ordered for contrast between neighbours
FAMILIES = [
    ("Playfair Display:wght@700", 700, "normal"), ("Press Start 2P", 400, "normal"),
    ("UnifrakturMaguntia", 400, "normal"), ("Orbitron:wght@800", 800, "normal"),
    ("Lobster", 400, "normal"), ("Six Caps", 400, "normal"), ("Abril Fatface", 400, "normal"),
    ("VT323", 400, "normal"), ("Bungee", 400, "normal"), ("Great Vibes", 400, "normal"),
    ("Rubik Mono One", 400, "normal"), ("Cinzel:wght@700", 700, "normal"), ("Monoton", 400, "normal"),
    ("Caveat:wght@700", 700, "normal"), ("Black Ops One", 400, "normal"), ("Bodoni Moda:wght@700", 700, "normal"),
    ("Silkscreen", 400, "normal"), ("Shrikhand", 400, "normal"), ("Michroma", 400, "normal"),
    ("Creepster", 400, "normal"), ("Anton", 400, "normal"), ("Sacramento", 400, "normal"),
    ("Major Mono Display", 400, "normal"), ("Ultra", 400, "normal"), ("Comfortaa:wght@700", 700, "normal"),
    ("Rye", 400, "normal"), ("Syne:wght@800", 800, "normal"), ("Gruppo", 400, "normal"),
    ("Bangers", 400, "normal"), ("Yeseva One", 400, "normal"), ("Audiowide", 400, "normal"),
    ("Pacifico", 400, "normal"), ("Unbounded:wght@800", 800, "normal"), ("Alfa Slab One", 400, "normal"),
    ("Pixelify Sans:wght@600", 600, "normal"), ("Righteous", 400, "normal"), ("Bebas Neue", 400, "normal"),
    ("DM Serif Display:ital@1", 400, "italic"), ("Staatliches", 400, "normal"), ("Fredoka:wght@600", 600, "normal"),
    ("Space Grotesk:wght@300", 300, "normal"), ("Josefin Sans:wght@700", 700, "normal"),
]

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def latin_woff2(spec):
    css = fetch("https://fonts.googleapis.com/css2?family=" + spec.replace(" ", "+") + "&display=swap").decode()
    m = re.search(r"/\* latin \*/[^}]*?url\((https://[^)]+\.woff2)\)", css)
    urls = re.findall(r"url\((https://[^)]+\.woff2)\)", css)
    return fetch(m.group(1) if m else urls[-1])

def main():
    out_dir = os.path.join(ROOT, "assets", "fonts", "name")
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        if f.endswith(".woff2"): os.remove(os.path.join(out_dir, f))
    needed = {ord(c) for c in TEXT if c != " "}
    kept, notices = [], []
    for spec, weight, style in FAMILIES:
        fam = spec.split(":")[0]
        try:
            font = TTFont(io.BytesIO(latin_woff2(spec)))
        except Exception as e:  # network or parse problem: skip this family
            print(f"skip {fam}: {e}", file=sys.stderr); continue
        lic = " ".join(filter(None, [font["name"].getDebugName(13), font["name"].getDebugName(14)]))
        if "Open Font License" not in lic and "scripts.sil.org/OFL" not in lic and "openfontlicense.org" not in lic:
            print(f"skip {fam}: licence is not OFL", file=sys.stderr); continue
        cmap = font.getBestCmap() or {}
        if not needed.issubset(cmap):
            print(f"skip {fam}: missing letters", file=sys.stderr); continue
        copyright_line = (font["name"].getDebugName(0) or "").strip()
        opts = subset.Options(); opts.flavor = "woff2"; opts.layout_features = ["kern", "liga", "calt"]
        opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; opts.name_legacy = True; opts.notdef_outline = True
        sub = subset.Subsetter(opts); sub.populate(text=TEXT); sub.subset(font)
        n = len(kept) + 1
        generic = f"Name Font {n:02d}"
        for rec in font["name"].names:
            if rec.nameID in (1, 4, 16, 21): rec.string = generic
            elif rec.nameID == 3: rec.string = f"{generic}; subset"
            elif rec.nameID == 6: rec.string = generic.replace(" ", "")
        font.flavor = "woff2"
        file = f"n{n:02d}.woff2"
        font.save(os.path.join(out_dir, file))
        kept.append({"file": file, "weight": weight, "style": style})
        notices.append(f"{file} = {fam}: {copyright_line}")
        print(f"{file} {fam} {os.path.getsize(os.path.join(out_dir, file))} B")

    js = ("// Generated by scripts/build-name-fonts.py: the fonts the hero name flips through, in order.\n"
          "// Each is subset to the letters of the name; see assets/fonts/OFL-name-fonts.txt.\n"
          "export const NAME_FONTS = " + json.dumps(kept, indent=0).replace("\n", "") + ";\n")
    open(os.path.join(ROOT, "js", "name-fonts.js"), "w").write(js)

    ofl = open(os.path.join(ROOT, "assets", "fonts", "OFL-outfit.txt")).read()
    body = ofl[ofl.find("This Font Software is licensed"):] if "This Font Software is licensed" in ofl else ofl
    hdr = ("Fonts for the hero name animation (assets/fonts/name/*.woff2). Each is a modified version:\n"
           "subset to the letters of the name, converted to WOFF2 and renamed inside the file.\n\n")
    open(os.path.join(ROOT, "assets", "fonts", "OFL-name-fonts.txt"), "w").write(hdr + "\n".join(notices) + "\n\n" + body)
    print(f"kept {len(kept)} of {len(FAMILIES)}")

if __name__ == "__main__":
    main()
