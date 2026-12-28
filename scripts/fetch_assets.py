"""Download agent icons and map images from the public valorant-api.com into site/assets.

Usage:  py scripts/fetch_assets.py        (needs: py -m pip install pillow)
Only needed once, or when a new agent/map shows up in the spreadsheet.
Images are resized to small WebP files so the site stays fast on phones.
Images are Riot Games property, used here under Riot's fan content policy.
"""
import io
import json
import re
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "site" / "assets"
AGENT_PX = 160      # square icon size
MAP_W = 640         # map banner width


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "tourney-stats-site"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def slug(name):
    return re.sub(r"[^a-z0-9]+", "", name.lower())


def save_resized(raw, dest, width, quality):
    im = Image.open(io.BytesIO(raw))
    im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
    h = round(im.height * width / im.width)
    im.resize((width, h), Image.LANCZOS).save(dest, "WEBP", quality=quality, method=6)


def main():
    (ASSETS / "agents").mkdir(parents=True, exist_ok=True)
    (ASSETS / "maps").mkdir(parents=True, exist_ok=True)

    agents = json.loads(get("https://valorant-api.com/v1/agents?isPlayableCharacter=true"))["data"]
    for a in agents:
        dest = ASSETS / "agents" / f"{slug(a['displayName'])}.webp"
        if not dest.exists():
            save_resized(get(a["displayIcon"]), dest, AGENT_PX, 82)
            print("agent", a["displayName"])

    # Only real competitive maps (they have a tactical description); skip the range, TDM maps, etc.
    maps = json.loads(get("https://valorant-api.com/v1/maps"))["data"]
    for m in maps:
        if not m.get("listViewIcon") or not m.get("tacticalDescription"):
            continue
        dest = ASSETS / "maps" / f"{slug(m['displayName'])}.webp"
        if not dest.exists():
            save_resized(get(m["listViewIcon"]), dest, MAP_W, 72)
            print("map", m["displayName"])


if __name__ == "__main__":
    main()
