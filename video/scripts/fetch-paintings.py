#!/usr/bin/env python3
"""
Fetch and prepare curated CC0 Chinese classical paintings from the
Cleveland Museum of Art Open Access API for Remotion video backgrounds.
All selected artworks are CC0 Public Domain.
"""
import json
import os
import urllib.request
from PIL import Image, ImageEnhance

UA = {"User-Agent": "ZhuangziSiteVideoBot/1.0 (CC0 Open Access)"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "paintings")
MANIFEST_PATH = os.path.join(ROOT, "src", "ink-art", "paintings-manifest.json")

# Curated CC0 Chinese classical paintings (ID, slug, style, mood, cropBox (l,t,r,b), contrast, color, brightness)
CURATED = [
    (132926, "wuling-stream", "ink", "water", (0.03, 0.04, 0.97, 0.94), 1.12, 1.05, 1.02),
    (160137, "immortal-peaks", "bluegreen", "cosmic", (0.08, 0.03, 0.84, 0.96), 1.22, 1.38, 1.10),
    (160736, "green-cliff", "ink", "mountain", (0.02, 0.02, 0.98, 0.98), 1.14, 1.15, 1.02),
    (149613, "daoist-crane", "ink", "sage", (0.04, 0.12, 0.89, 0.89), 1.12, 1.08, 1.02),
    (142642, "spring-landscape", "ink", "valley", (0.03, 0.05, 0.97, 0.95), 1.14, 1.10, 1.03),
    (132930, "misty-river", "ink", "water", (0.03, 0.04, 0.97, 0.95), 1.12, 1.05, 1.02),
    (113945, "cloudy-mountains", "ink", "cloud", (0.14, 0.05, 0.86, 0.95), 1.18, 1.08, 1.06),
    (173659, "tao-yuanming", "color", "sage", (0.10, 0.10, 0.90, 0.90), 1.14, 1.16, 1.04),
    (160946, "herdboy-buffalo", "ink", "nature", (0.05, 0.08, 0.95, 0.92), 1.16, 1.05, 1.04),
    (129861, "flying-geese", "ink", "sky", (0.19, 0.14, 0.81, 0.87), 1.18, 1.05, 1.08),
    (130361, "streams-mountains", "ink", "mountain", (0.07, 0.04, 0.95, 0.96), 1.20, 1.05, 1.08),
    (160728, "daochang-mountain", "color", "mountain", (0.02, 0.02, 0.98, 0.98), 1.14, 1.18, 1.03),
    (160737, "grotto-mountain", "color", "valley", (0.02, 0.02, 0.98, 0.98), 1.14, 1.18, 1.03),
    (132835, "seasonal-landscape", "ink", "nature", (0.03, 0.04, 0.97, 0.95), 1.14, 1.08, 1.03),
]


def fetch_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest = []

    for oid, slug, style, mood, box, contrast, color, bright in CURATED:
        out_file = os.path.join(OUT_DIR, f"cma-{slug}.jpg")
        raw_file = os.path.join(OUT_DIR, f"_raw-{oid}.jpg")

        try:
            meta = fetch_json(f"https://openaccess-api.clevelandart.org/api/artworks/{oid}")["data"]
        except Exception as e:
            print(f"[warn] failed meta {oid}: {e}")
            continue

        imgs = meta.get("images") or {}
        url = (imgs.get("print") or imgs.get("web") or {}).get("url")
        if not url:
            print(f"[warn] no image for {oid}")
            continue

        if not os.path.exists(out_file):
            if not os.path.exists(raw_file):
                print(f"[fetch] {slug} ({meta.get('title')})")
                req = urllib.request.Request(url, headers=UA)
                with urllib.request.urlopen(req, timeout=45) as r, open(raw_file, "wb") as f:
                    f.write(r.read())
            im = Image.open(raw_file).convert("RGB")
            w, h = im.size
            l, t, r_, b = box
            im = im.crop((int(w * l), int(h * t), int(w * r_), int(h * b)))
            im = ImageEnhance.Contrast(im).enhance(contrast)
            im = ImageEnhance.Color(im).enhance(color)
            im = ImageEnhance.Brightness(im).enhance(bright)
            # Resize for fast Remotion rendering while keeping full HD sharpness
            max_dim = 2200 if (im.size[0] / max(1, im.size[1]) > 2.2) else 1600
            im.thumbnail((max_dim, 1600), Image.Resampling.LANCZOS)
            im.save(out_file, quality=88, optimize=True)
            if os.path.exists(raw_file):
                os.remove(raw_file)
            print(f"  -> saved cma-{slug}.jpg {im.size}")
        else:
            im = Image.open(out_file)
            print(f"[cached] cma-{slug}.jpg {im.size}")

        with Image.open(out_file) as im_check:
            fw, fh = im_check.size

        manifest.append(
            {
                "id": slug,
                "file": f"paintings/cma-{slug}.jpg",
                "style": style,
                "mood": mood,
                "width": fw,
                "height": fh,
                "isWideScroll": (fw / max(1, fh)) >= 2.0,
                "cmaId": oid,
                "title": meta.get("title", ""),
                "date": meta.get("creation_date", ""),
                "license": "CC0 1.0 Public Domain (Cleveland Museum of Art)",
            }
        )

    os.makedirs(os.path.dirname(MANIFEST_PATH), exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"[done] Wrote {len(manifest)} paintings to {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
