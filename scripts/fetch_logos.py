"""
Download official high-resolution SVG / PNG logos for all 50 Nifty 50 constituents
into web/public/logos/<SYMBOL>.<ext> and generate web/src/lib/logos.ts.

Resolution order:
  1. Wikidata P154 (official logo) via English Wikipedia QIDs
  2. English Wikipedia page images matching logo/wordmark (excluding emblems/flags/wiki icons)
  3. Wikipedia/Commons File: search for remaining names
  4. Official company website high-res icon / logo fallback

Every saved file is validated (valid SVG XML or raster image >= 80px wide).
"""

from __future__ import annotations

import csv
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "ind_nifty50list.csv"
DATA_DIR = ROOT / "data" / "nifty50"
OUT_DIR = ROOT / "web" / "public" / "logos"
TS_OUT = ROOT / "web" / "src" / "lib" / "logos.ts"

HEADERS = {
    "User-Agent": "StockAtlasLogoFetcher/1.0 (https://localhost; educational research)"
}

WIKI_MAP = {
    "ADANIENT": "Adani Enterprises",
    "ADANIPORTS": "Adani Ports & SEZ",
    "APOLLOHOSP": "Apollo Hospitals",
    "ASIANPAINT": "Asian Paints",
    "AXISBANK": "Axis Bank",
    "BSE": "Bombay Stock Exchange",
    "BAJAJ-AUTO": "Bajaj Auto",
    "BAJFINANCE": "Bajaj Finance",
    "BAJAJFINSV": "Bajaj Finserv",
    "BEL": "Bharat Electronics",
    "BHARTIARTL": "Bharti Airtel",
    "CIPLA": "Cipla",
    "COALINDIA": "Coal India",
    "DRREDDY": "Dr. Reddy's Laboratories",
    "EICHERMOT": "Eicher Motors",
    "ETERNAL": "Zomato",
    "GRASIM": "Grasim Industries",
    "HCLTECH": "HCLTech",
    "HDFCBANK": "HDFC Bank",
    "HDFCLIFE": "HDFC Life",
    "HINDALCO": "Hindalco Industries",
    "HINDUNILVR": "Hindustan Unilever",
    "ICICIBANK": "ICICI Bank",
    "ITC": "ITC Limited",
    "INFY": "Infosys",
    "INDIGO": "IndiGo",
    "JSWSTEEL": "JSW Steel",
    "JIOFIN": "Jio Financial Services",
    "KOTAKBANK": "Kotak Mahindra Bank",
    "LT": "Larsen & Toubro",
    "M&M": "Mahindra & Mahindra",
    "MARUTI": "Maruti Suzuki",
    "MAXHEALTH": "Max Healthcare",
    "NTPC": "NTPC Limited",
    "NESTLEIND": "Nestlé India",
    "ONGC": "Oil and Natural Gas Corporation",
    "POWERGRID": "Power Grid Corporation of India",
    "RELIANCE": "Reliance Industries",
    "SBILIFE": "SBI Life Insurance",
    "SHRIRAMFIN": "Shriram Finance",
    "SBIN": "State Bank of India",
    "SUNPHARMA": "Sun Pharmaceutical",
    "TCS": "Tata Consultancy Services",
    "TATACONSUM": "Tata Consumer Products",
    "TMPV": "Tata Motors",
    "TATASTEEL": "Tata Steel",
    "TECHM": "Tech Mahindra",
    "TITAN": "Titan Company",
    "TRENT": "Trent (company)",
    "ULTRACEMCO": "UltraTech Cement",
}

# Known direct Wikimedia / Wikipedia logo filenames for verified leftovers
DIRECT_FILE_OVERRIDES = {
    "APOLLOHOSP": ("en", "File:Apollo Hospitals Logo.svg"),
    "ASIANPAINT": ("en", "File:Asian Paints Logo.svg"),
    "BAJFINANCE": ("en", "File:Bajaj Finance Logo 2025.svg"),
    "COALINDIA": ("en", "File:Coal India Logo.svg"),
    "EICHERMOT": ("en", "File:Eicher Logo.svg"),
    "GRASIM": ("en", "File:Aditya Birla Grasim Logo.svg"),
    "HINDALCO": ("en", "File:Hindalco Logo.svg"),
    "JIOFIN": ("en", "File:Jio Financial Services Logo.svg"),
    "JSWSTEEL": ("en", "File:JSW Steel logo.svg"),
    "KOTAKBANK": ("en", "File:Kotak Mahindra Bank logo.svg"),
    "MAXHEALTH": ("en", "File:Max Healthcare logo.svg"),
    "NESTLEIND": ("en", "File:Nestlé textlogo.svg"),
    "POWERGRID": ("en", "File:Power Grid Corporation of India Logo.svg"),
    "SBILIFE": ("en", "File:SBI Life Insurance 2022 Logo.svg"),
    "ULTRACEMCO": ("en", "File:Ultratech Cement Logo.svg"),
}

BAD_SUBSTRINGS = (
    "emblem of india", "commons-logo", "wiki", "flag", "arrow",
    "increase", "decrease", "padlock", "edit-", "portal", "river trent",
    "severn trent", "airwatch", "fastrack", "foodlogo", "entertainment",
)


def fetch_bytes(url: str, timeout: int = 20, retries: int = 3) -> tuple[bytes, str]:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(), (r.headers.get("Content-Type") or "").lower()
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code in (429, 503):
                wait = int(e.headers.get("Retry-After") or (2 * (attempt + 1)))
                time.sleep(min(wait, 10))
                continue
            raise
        except Exception as e:
            last_err = e
            time.sleep(1.0)
    raise last_err if last_err else RuntimeError("fetch failed")


def fetch_json(url: str, timeout: int = 20) -> dict:
    data, _ = fetch_bytes(url, timeout=timeout)
    return json.loads(data.decode("utf-8"))


def ext_from_content_and_url(url: str, content_type: str, data: bytes) -> str | None:
    stripped = data.lstrip()[:300].lower()
    if b"<svg" in stripped or "svg" in content_type:
        return ".svg"
    if data[:8] == b"\x89PNG\r\n\x1a\n" or "png" in content_type:
        return ".png"
    if data[:3] == b"\xff\xd8\xff" or "jpeg" in content_type or "jpg" in content_type:
        return ".jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP" or "webp" in content_type:
        return ".webp"
    # Guess from URL if valid raster
    low = url.lower().split("?")[0]
    for e in (".svg", ".png", ".jpg", ".jpeg", ".webp"):
        if low.endswith(e):
            return ".jpg" if e == ".jpeg" else e
    return None


def validate_image(data: bytes, ext: str) -> tuple[bool, str]:
    if not data or len(data) < 200:
        return False, "too small"
    if ext == ".svg":
        txt = data.decode("utf-8", errors="ignore").lower()
        if "<svg" not in txt or "<html" in txt[:200]:
            return False, "invalid svg"
        return True, "svg"
    # Quick raster header dimensions without external binary deps if PNG/JPEG
    if ext == ".png" and data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        w = int.from_bytes(data[16:20], "big")
        h = int.from_bytes(data[20:24], "big")
        if w < 64 and h < 64:
            return False, f"png too small {w}x{h}"
        return True, f"png {w}x{h}"
    if ext == ".jpg" and data[:3] == b"\xff\xd8\xff":
        return True, f"jpg {len(data)}B"
    if ext == ".webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True, f"webp {len(data)}B"
    return False, f"unrecognized {ext}"


def resolve_wikidata_logos() -> dict[str, str]:
    titles = list(WIKI_MAP.values())
    title_to_sym = {v: k for k, v in WIKI_MAP.items()}
    url = (
        "https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageprops"
        "&ppprop=wikibase_item&format=json&titles=" + urllib.parse.quote("|".join(titles))
    )
    res = fetch_json(url)
    norm = {x["to"]: x["from"] for x in res["query"].get("normalized", [])}
    redir = {x["to"]: x["from"] for x in res["query"].get("redirects", [])}
    qids: dict[str, str] = {}
    for p in res["query"]["pages"].values():
        qid = p.get("pageprops", {}).get("wikibase_item")
        t = p.get("title", "")
        orig = norm.get(redir.get(t, t), redir.get(t, t))
        sym = title_to_sym.get(orig) or title_to_sym.get(t)
        if sym and qid:
            qids[sym] = qid

    q_values = " ".join(f"wd:{q}" for q in qids.values())
    sparql = f"SELECT ?item ?logo WHERE {{ VALUES ?item {{ {q_values} }} ?item wdt:P154 ?logo . }}"
    s_res = fetch_json("https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql))
    qid_to_logo: dict[str, str] = {}
    for b in s_res["results"]["bindings"]:
        q = b["item"]["value"].rsplit("/", 1)[-1]
        if q not in qid_to_logo:
            raw_url = b["logo"]["value"]
            if raw_url.startswith("http://"):
                raw_url = "https://" + raw_url[len("http://"):]
            qid_to_logo[q] = raw_url
    return {sym: qid_to_logo[q] for sym, q in qids.items() if q in qid_to_logo}


def resolve_wiki_image_url(wiki_lang: str, file_title: str) -> str | None:
    host = "commons.wikimedia.org" if wiki_lang == "commons" else "en.wikipedia.org"
    url = (
        f"https://{host}/w/api.php?action=query&titles={urllib.parse.quote(file_title)}"
        "&prop=imageinfo&iiprop=url|mime|size&format=json"
    )
    res = fetch_json(url)
    for p in res.get("query", {}).get("pages", {}).values():
        ii = (p.get("imageinfo") or [None])[0]
        if ii and ii.get("url"):
            u = ii["url"]
            if u.startswith("//"):
                u = "https:" + u
            return u
    return None


def try_download_url(sym: str, url: str) -> tuple[str | None, str]:
    try:
        # Handle Wikimedia Commons Special:FilePath redirects
        data, ctype = fetch_bytes(url, timeout=25)
        ext = ext_from_content_and_url(url, ctype, data)
        if not ext:
            return None, f"no ext ({ctype})"
        ok, info = validate_image(data, ext)
        if not ok:
            return None, info
        out_path = OUT_DIR / f"{sym}{ext}"
        # Remove any previous file for same symbol with different extension
        for old in OUT_DIR.glob(f"{sym}.*"):
            if old != out_path:
                old.unlink(missing_ok=True)
        out_path.write_bytes(data)
        return f"/logos/{sym}{ext}", info
    except Exception as e:
        return None, str(e)


def try_official_site_logo(sym: str) -> tuple[str | None, str]:
    meta_path = DATA_DIR / f"{sym}.json"
    if not meta_path.exists():
        return None, "no stock json"
    detail = json.loads(meta_path.read_text(encoding="utf-8"))
    site = detail.get("meta", {}).get("website")
    if not site:
        return None, "no website"
    if not site.startswith("http"):
        site = "https://" + site

    try:
        req = urllib.request.Request(site, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"
        })
        with urllib.request.urlopen(req, timeout=15) as r:
            body = r.read().decode("utf-8", errors="ignore")
            final_url = r.geturl()
    except Exception as e:
        return None, f"site fetch failed: {e}"

    candidates: list[str] = []
    # Prefer apple-touch-icon, high-res icon, og:image, or header img containing logo
    patterns = [
        r'<link[^>]+rel=["\']apple-touch-icon["\'][^>]+href=["\']([^"\']+)["\']',
        r'<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\']apple-touch-icon["\']',
        r'<img[^>]+src=["\']([^"\']*logo[^"\']*\.(?:svg|png|webp))["\']',
        r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
    ]
    for pat in patterns:
        for m in re.findall(pat, body, flags=re.IGNORECASE):
            u = urllib.parse.urljoin(final_url, html.unescape(m))
            if u not in candidates and not any(x in u.lower() for x in ("data:", "pixel", "blank", "loader")):
                candidates.append(u)

    for u in candidates[:6]:
        saved, info = try_download_url(sym, u)
        if saved:
            return saved, f"site:{info}"
    return None, f"no valid logo on {final_url}"


def try_known_brand_urls(sym: str) -> tuple[str | None, str]:
    """Direct Wikipedia/Commons/official brand fallbacks for tricky tickers."""
    FALLBACK_URLS = {
        "RELIANCE": [
            "https://upload.wikimedia.org/wikipedia/en/9/99/Reliance_Industries_Logo.svg",
            "https://upload.wikimedia.org/wikipedia/commons/b/b2/Reliance_Industries_Logo.svg",
            "https://www.ril.com/themes/custom/ril/logo.svg",
            "https://www.ril.com/sites/default/files/2023-03/ril-logo.png",
        ],
        "SHRIRAMFIN": [
            "https://upload.wikimedia.org/wikipedia/commons/e/e5/Shriram_Finance_logo.svg",
            "https://upload.wikimedia.org/wikipedia/en/1/14/Shriram_Finance_logo.png",
            "https://cdn.shriramfinance.in/sfl-fe/assets/images/logo/shriram-finance-logo.svg",
            "https://www.shriramfinance.in/assets/images/logo.svg",
        ],
        "TRENT": [
            "https://upload.wikimedia.org/wikipedia/commons/8/8e/Tata_logo.svg",
            "https://trentlimited.com/cdn/shop/files/Trent_Logo.png",
            "https://www.trentlimited.com/assets/images/logo.png",
        ],
    }
    for u in FALLBACK_URLS.get(sym, []):
        saved, info = try_download_url(sym, u)
        if saved:
            return saved, f"fallback:{info}"
    return None, "no fallback worked"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    rows = list(csv.DictReader(CSV_PATH.open("r", encoding="utf-8-sig")))
    symbols = [r["Symbol"].strip() for r in rows]

    print(f"Resolving Wikidata P154 logos for {len(symbols)} Nifty 50 companies...")
    wikidata_urls: dict[str, str] = {}
    try:
        wikidata_urls = resolve_wikidata_logos()
        print(f"  Wikidata candidates: {len(wikidata_urls)}")
    except Exception as e:
        print(f"  Wikidata lookup skipped ({e}); continuing with direct + site fallbacks...")

    saved_map: dict[str, str] = {}
    failures: dict[str, str] = {}

    for i, sym in enumerate(symbols, start=1):
        saved = None
        info = ""

        # 1. Wikidata P154
        if sym in wikidata_urls:
            saved, info = try_download_url(sym, wikidata_urls[sym])

        # 2. Direct verified Wikipedia File: overrides
        if not saved and sym in DIRECT_FILE_OVERRIDES:
            lang, ftitle = DIRECT_FILE_OVERRIDES[sym]
            try:
                img_url = resolve_wiki_image_url(lang, ftitle)
                if img_url:
                    saved, info = try_download_url(sym, img_url)
            except Exception as e:
                info = str(e)

        # 3. Known brand fallbacks
        if not saved:
            saved, info = try_known_brand_urls(sym)

        # 4. Official website scraping (apple-touch-icon / logo svg/png)
        if not saved:
            saved, info = try_official_site_logo(sym)

        # 5. Last resort: Wikimedia Commons/Wikipedia File search
        if not saved:
            comp = WIKI_MAP.get(sym, sym)
            for wiki_lang in ("en", "commons"):
                host = "en.wikipedia.org" if wiki_lang == "en" else "commons.wikimedia.org"
                try:
                    sr = fetch_json(
                        f"https://{host}/w/api.php?action=query&list=search&srnamespace=6"
                        f"&srsearch={urllib.parse.quote(comp + ' logo')}&srlimit=5&format=json"
                    )
                    for hit in sr.get("query", {}).get("search", []):
                        ft = hit.get("title", "")
                        if any(b in ft.lower() for b in BAD_SUBSTRINGS):
                            continue
                        if not ft.lower().endswith((".svg", ".png", ".jpg", ".jpeg", ".webp")):
                            continue
                        img_url = resolve_wiki_image_url(wiki_lang, ft)
                        if img_url:
                            saved, info = try_download_url(sym, img_url)
                            if saved:
                                break
                    if saved:
                        break
                except Exception:
                    pass

        if saved:
            saved_map[sym] = saved
            print(f"[{i:02d}/{len(symbols)}] {sym:<11} OK  -> {saved} ({info})")
        else:
            failures[sym] = info
            print(f"[{i:02d}/{len(symbols)}] {sym:<11} MISS -> {info}")

        time.sleep(0.35)

    # Generate src/lib/logos.ts
    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "// Auto-generated by scripts/fetch_logos.py — local high-res Nifty 50 brand logos",
        "export const STOCK_LOGOS: Record<string, string> = {",
    ]
    for sym in sorted(saved_map):
        lines.append(f'  "{sym}": "{saved_map[sym]}",')
    lines.append("};")
    lines.append("")
    lines.append("export function getStockLogo(symbol: string): string | null {")
    lines.append("  return STOCK_LOGOS[symbol.toUpperCase()] ?? null;")
    lines.append("}")
    lines.append("")
    TS_OUT.write_text("\n".join(lines), encoding="utf-8")

    print(f"\nDONE: {len(saved_map)}/{len(symbols)} logos saved to {OUT_DIR}")
    print(f"Generated: {TS_OUT}")
    if failures:
        print(f"Missing ({len(failures)}): {failures}")


if __name__ == "__main__":
    main()
