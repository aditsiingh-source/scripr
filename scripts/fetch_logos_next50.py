"""
Fetch official logos for the Nifty Next 50 constituents (additive: never touches existing logos).

Resolution: Wikipedia page -> Wikidata P154 (official logo) -> Commons file download.
Fallback: company website icon (Google favicon service, 128px).
Anything that cannot be resolved is simply left out; the UI falls back to a monogram.
"""
from __future__ import annotations

import csv
import json
import re
import sys
import time
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_logos import (  # noqa: E402
    fetch_bytes,
    fetch_json,
    ext_from_content_and_url,
    validate_image,
)

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "ind_niftynext50list.csv"
DATA_DIR = ROOT / "data" / "nifty50"
OUT_DIR = ROOT / "web" / "public" / "logos"
TS_OUT = ROOT / "web" / "src" / "lib" / "logos.ts"

WIKI_TITLES = {
    "ABB": "ABB India",
    "ADANIENSOL": "Adani Energy Solutions",
    "ADANIGREEN": "Adani Green Energy",
    "ADANIPOWER": "Adani Power",
    "AMBUJACEM": "Ambuja Cements",
    "DMART": "Avenue Supermarts",
    "BAJAJHLDNG": "Bajaj Holdings & Investment",
    "BANKBARODA": "Bank of Baroda",
    "BPCL": "Bharat Petroleum",
    "BOSCHLTD": "Bosch Limited",
    "BRITANNIA": "Britannia Industries",
    "CGPOWER": "CG Power and Industrial Solutions",
    "CANBK": "Canara Bank",
    "CHOLAFIN": "Cholamandalam Investment and Finance Company",
    "CUMMINSIND": "Cummins India",
    "DLF": "DLF Limited",
    "DIVISLAB": "Divi's Laboratories",
    "GAIL": "GAIL",
    "GODREJCP": "Godrej Consumer Products",
    "HDFCAMC": "HDFC Asset Management Company",
    "HAL": "Hindustan Aeronautics",
    "HINDZINC": "Hindustan Zinc",
    "POWERINDIA": "Hitachi Energy India",
    "HYUNDAI": "Hyundai Motor India",
    "IOC": "Indian Oil Corporation",
    "IRFC": "Indian Railway Finance Corporation",
    "JINDALSTEL": "Jindal Steel & Power",
    "LTM": "LTIMindtree",
    "MAZDOCK": "Mazagon Dock Shipbuilders",
    "MUTHOOTFIN": "Muthoot Finance",
    "PIDILITIND": "Pidilite",
    "POLYCAB": "Polycab India",
    "PFC": "Power Finance Corporation",
    "PNB": "Punjab National Bank",
    "MOTHERSON": "Motherson Group",
    "ENRIN": "Siemens Energy",
    "SIEMENS": "Siemens India",
    "SOLARINDS": "Solar Industries",
    "TVSMOTOR": "TVS Motor Company",
    "TATACAP": "Tata Capital",
    "TMCV": "Tata Motors",
    "TATAPOWER": "Tata Power",
    "TORNTPHARM": "Torrent Pharmaceuticals",
    "UNIONBANK": "Union Bank of India",
    "VBL": "Varun Beverages",
    "VAML": "Vedanta Limited",
    "VEDL": "Vedanta Limited",
    "IDEA": "Vodafone Idea",
    "WIPRO": "Wipro",
    "ZYDUSLIFE": "Zydus Lifesciences",
}

BAD = ("flag", "emblem", "map", "commons-logo", "wiki", "building", "headquarters", "plant")


def qid_for(title: str) -> str | None:
    url = (
        "https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageprops"
        "&ppprop=wikibase_item&format=json&titles=" + urllib.parse.quote(title)
    )
    pages = fetch_json(url)["query"]["pages"]
    for p in pages.values():
        q = p.get("pageprops", {}).get("wikibase_item")
        if q:
            return q
    return None


def logo_file_for(qid: str) -> str | None:
    url = (
        "https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P154&entity="
        + qid
    )
    claims = fetch_json(url).get("claims", {}).get("P154", [])
    # Prefer the most recent (last) preferred/normal claim
    for c in reversed(claims):
        try:
            return c["mainsnak"]["datavalue"]["value"]
        except Exception:
            continue
    return None


def download(url: str) -> tuple[bytes, str] | None:
    try:
        data, ctype = fetch_bytes(url, timeout=25)
    except Exception:
        return None
    ext = ext_from_content_and_url(url, ctype, data)
    if not ext:
        return None
    ok, _ = validate_image(data, ext)
    return (data, ext) if ok else None


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        syms = [r["Symbol"].strip() for r in csv.DictReader(f) if r.get("Symbol")]

    found: dict[str, str] = {}
    for sym in syms:
        existing = [p for p in OUT_DIR.glob(f"{sym}.*")]
        if existing:
            found[sym] = f"/logos/{existing[0].name}"
            continue
        result = None
        method = ""
        try:
            title = WIKI_TITLES.get(sym)
            qid = qid_for(title) if title else None
            fname = logo_file_for(qid) if qid else None
            if fname and not any(b in fname.lower() for b in BAD):
                url = "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(fname)
                result = download(url)
                method = "wikidata"
        except Exception as exc:  # noqa: BLE001
            print(f"  {sym}: wikidata error {exc}")

        if not result:
            try:
                site = None
                p = DATA_DIR / f"{sym}.json"
                if p.exists():
                    site = (json.loads(p.read_text(encoding="utf-8"))["meta"].get("website") or "")
                host = re.sub(r"^https?://(www\.)?", "", site).split("/")[0] if site else ""
                if host:
                    result = download(f"https://www.google.com/s2/favicons?domain={host}&sz=128")
                    method = "favicon"
            except Exception as exc:  # noqa: BLE001
                print(f"  {sym}: favicon error {exc}")

        if result:
            data, ext = result
            (OUT_DIR / f"{sym}{ext}").write_bytes(data)
            found[sym] = f"/logos/{sym}{ext}"
            print(f"[ok ] {sym:12s} {method:9s} {ext}")
        else:
            print(f"[MISS] {sym}")
        time.sleep(0.4)

    # Merge into logos.ts without disturbing existing entries
    ts = TS_OUT.read_text(encoding="utf-8")
    add_lines = []
    for sym, path in sorted(found.items()):
        key = f'"{sym}":'
        if key not in ts:
            add_lines.append(f'  "{sym}": "{path}",')
    if add_lines:
        ts = ts.replace("};\n\nexport function getStockLogo", "\n".join(add_lines) + "\n};\n\nexport function getStockLogo", 1)
        ts = ts.replace("\r\n", "\n")
        TS_OUT.write_text(ts, encoding="utf-8")
    print(f"\nLogos resolved: {len(found)}/{len(syms)}; added to logos.ts: {len(add_lines)}")


if __name__ == "__main__":
    main()
