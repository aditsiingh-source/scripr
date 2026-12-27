"""Fetch real latest shareholding/ownership % (Promoters, FIIs, DIIs, Govt, Public) from Screener.in."""
from __future__ import annotations

import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(r"c:\AI\nifty50-simplifier")
IDX_FILE = ROOT / "web" / "data" / "nifty50_index.json"
MIRROR = ROOT / "data"


def parse_shareholding(html: str) -> dict | None:
    m = re.search(r'<section id="shareholding".*?</section>', html, re.S)
    if not m:
        return None
    sec = m.group(0)
    # Grab header dates (latest quarter is the last column in the first table)
    dates = re.findall(r'<th[^>]*>\s*([A-Z][a-z]{2}\s+\d{4})\s*</th>', sec)
    as_of = dates[-1] if dates else None

    rows = re.findall(r'<tr[^>]*>(.*?)</tr>', sec, re.S)
    data: dict[str, float] = {}
    for row in rows:
        cells = [
            re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', c)).replace('&nbsp;', ' ').replace('+', '').strip()
            for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', row, re.S)
        ]
        if len(cells) < 2:
            continue
        label = cells[0].lower()
        # Take the last non-empty percentage cell
        val_str = None
        for c in reversed(cells[1:]):
            if '%' in c:
                val_str = c.replace('%', '').replace(',', '').strip()
                break
        if not val_str:
            continue
        try:
            val = round(float(val_str), 2)
        except ValueError:
            continue
        if 'promoter' in label:
            data['promoters_pct'] = val
        elif 'fii' in label:
            data['fii_pct'] = val
        elif 'dii' in label:
            data['dii_pct'] = val
        elif 'government' in label or 'govt' in label:
            data['govt_pct'] = val
        elif 'public' in label:
            data['public_pct'] = val
        elif 'other' in label:
            data['others_pct'] = val

    if not data:
        return None
    return {
        "as_of": as_of,
        "promoters_pct": data.get("promoters_pct", 0.0),
        "fii_pct": data.get("fii_pct", 0.0),
        "dii_pct": data.get("dii_pct", 0.0),
        "govt_pct": data.get("govt_pct", 0.0),
        "public_pct": data.get("public_pct", 0.0),
        "others_pct": data.get("others_pct", 0.0),
    }


def fetch_symbol(symbol: str) -> dict | None:
    enc = symbol.replace('&', '%26')
    for variant in ("consolidated/", ""):
        url = f"https://www.screener.in/company/{enc}/{variant}"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
        )
        for attempt in range(3):
            try:
                html = urllib.request.urlopen(req, timeout=12).read().decode("utf-8", "ignore")
                parsed = parse_shareholding(html)
                if parsed:
                    return parsed
                break
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    wait = 4.0 * (attempt + 1)
                    time.sleep(wait)
                    continue
                break
            except Exception:
                break
    return None


def main() -> None:
    only_n50 = "--nifty50" in sys.argv
    skip_existing = "--skip-existing" in sys.argv
    idx = json.loads(IDX_FILE.read_text(encoding="utf-8"))
    stocks = [
        s for s in idx["stocks"]
        if (not only_n50) or (s.get("universe") or "NIFTY50") == "NIFTY50"
    ]
    ok = 0
    fail = 0
    for i, row in enumerate(stocks, 1):
        sym = row["symbol"]
        wp = ROOT / "web" / "data" / row["file"]
        if not wp.exists():
            continue
        stock = json.loads(wp.read_text(encoding="utf-8"))
        if skip_existing and stock.get("ownership"):
            ok += 1
            continue
        own = fetch_symbol(sym)
        if own:
            stock["ownership"] = own
            raw = json.dumps(stock, separators=(",", ":"))
            wp.write_text(raw, encoding="utf-8")
            mp = MIRROR / row["file"]
            if mp.parent.exists():
                mp.write_text(raw, encoding="utf-8")
            ok += 1
            if i <= 10 or i % 25 == 0:
                print(f"[{i}/{len(stocks)}] OK {sym}: P={own['promoters_pct']}% FII={own['fii_pct']}% DII={own['dii_pct']}% Pub={own['public_pct']}% ({own['as_of']})")
        else:
            fail += 1
            print(f"[{i}/{len(stocks)}] MISS {sym}")
        time.sleep(1.5)
    print(f"DONE: ok={ok}, fail={fail}, total={len(stocks)}")


if __name__ == "__main__":
    main()
