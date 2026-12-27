"""
Upgrades low-resolution (< 2KB or < 64x64) and missing Nifty 500 logos using:
  1. Official website apple-touch-icon / og:image / SVG logo link scrape
  2. Google favicon at sz=256 (higher-res)
  3. Clearbit / unavatar high-res lookup
  4. Hardcoded official domains for the 14 missing tickers
Never degrades an existing logo; only replaces when strictly bigger/better.
Always preserves export function getStockLogo(...) in web/src/lib/logos.ts.
"""
from __future__ import annotations

import json
import re
import socket
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

socket.setdefaulttimeout(6)
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "nifty50"
INDEX_PATH = ROOT / "data" / "nifty50_index.json"
OUT_DIR = ROOT / "web" / "public" / "logos"
TS_OUT = ROOT / "web" / "src" / "lib" / "logos.ts"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36"

MANUAL_DOMAINS: dict[str, str] = {
    "BIRET": "brookfieldindiareit.in",
    "EMBASSY": "embassyofficeparks.com",
    "NAM-INDIA": "mf.nipponindiaim.com",
    "CEMPRO": "itdcem.co.in",
    "HONAUT": "honeywell.com",
    "IREDA": "ireda.in",
    "KIRLOSBROS": "kirloskarpumps.com",
    "LEMONTREE": "lemontreehotels.com",
    "NAUKRI": "infoedge.in",
    "NLCINDIA": "nlcindia.in",
    "NSLNISP": "nmdcltd.co.in",
    "RAILTEL": "railtel.in",
    "RVNL": "rvnl.org",
    "TENNIND": "tennind.com",
}


def ext_from(data: bytes, ctype: str, url: str = "") -> str:
    h = data[:80].lstrip().lower()
    if h.startswith(b"<svg") or h.startswith(b"<?xml") or "svg" in ctype or url.lower().endswith(".svg"):
        return ".svg"
    if data[:8] == b"\x89PNG\r\n\x1a\n" or "png" in ctype:
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[:3] == b"\xff\xd8\xff" or "jpeg" in ctype or "jpg" in ctype:
        return ".jpg"
    return ".png"


def png_dims(data: bytes) -> tuple[int, int] | None:
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    return None


def fetch_url(url: str) -> tuple[bytes, str] | None:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=6) as r:
            data = r.read(1_500_000)
            ctype = (r.headers.get("Content-Type") or "").lower()
        if not data or len(data) < 300:
            return None
        if b"<html" in data[:120].lower() or "text/html" in ctype:
            return None
        return data, ctype
    except Exception:
        return None


def scrape_site_icons(host: str) -> list[str]:
    urls: list[str] = []
    try:
        req = urllib.request.Request(f"https://{host}", headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=6) as r:
            html = r.read(150_000).decode("utf-8", errors="ignore")
    except Exception:
        return urls

    # Prefer apple-touch-icon, high-res icon, og:image
    for m in re.finditer(r'<link[^>]+rel=["\'][^"\']*(?:apple-touch-icon|shortcut icon|icon)[^"\']*["\'][^>]+href=["\']([^"\']+)["\']', html, flags=re.I):
        href = urllib.parse.urljoin(f"https://{host}", m.group(1))
        urls.append(href)
    for m in re.finditer(r'<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\'][^"\']*(?:apple-touch-icon|shortcut icon|icon)[^"\']*["\']', html, flags=re.I):
        href = urllib.parse.urljoin(f"https://{host}", m.group(1))
        urls.append(href)
    for m in re.finditer(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', html, flags=re.I):
        href = urllib.parse.urljoin(f"https://{host}", m.group(1))
        urls.append(href)
    return urls[:8]


def upgrade_one(sym: str, host: str, current_size: int) -> tuple[str, str | None, int, str]:
    candidates: list[str] = []
    bare = host[4:] if host.startswith("www.") else host
    for h in (host, bare):
        q = urllib.parse.quote(h)
        candidates.extend([
            f"https://www.google.com/s2/favicons?domain={q}&sz=256",
            f"https://unavatar.io/{q}?fallback=false",
            f"https://favicon.im/{q}?larger=true",
        ])
    # Also scrape site's own high-res apple-touch-icon / icon
    candidates = scrape_site_icons(host) + candidates

    best: tuple[bytes, str, int] | None = None
    for u in candidates:
        res = fetch_url(u)
        if not res:
            continue
        data, ctype = res
        ext = ext_from(data, ctype, u)
        dims = png_dims(data)
        score = len(data)
        if ext == ".svg":
            score = max(score, 50_000)
        elif dims and dims[0] >= 96 and dims[1] >= 96:
            score = max(score, 20_000 + dims[0])
        elif dims and dims[0] < 48:
            continue  # skip tiny icons
        if best is None or score > best[2]:
            best = (data, ext, score)
        if best and best[2] >= 25_000:
            break

    if best and (current_size == 0 or best[2] > max(current_size + 500, 3_000)):
        data, ext, _ = best
        # Remove old differing extension only if it was ours (no ?v= query)
        out_path = OUT_DIR / f"{sym}{ext}"
        out_path.write_bytes(data)
        return sym, f"/logos/{sym}{ext}", len(data), "upgraded"
    return sym, None, current_size, "kept"


def main() -> None:
    text = TS_OUT.read_text(encoding="utf-8")
    existing = {
        m.group(1): m.group(2)
        for m in re.finditer(r'^\s*"([^"]+)":\s*"([^"]+)",?\s*$', text, flags=re.M)
    }
    idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))

    # Find missing OR low-res (< 2KB or < 64x64 PNG, excluding versioned original Nifty 100 logos)
    todo: list[tuple[str, str, int]] = []
    for row in idx["stocks"]:
        sym = row["symbol"]
        entry = existing.get(sym)
        is_missing = entry is None
        cur_size = 0
        needs_upgrade = is_missing

        if entry and "?v=" not in entry:
            clean = entry.split("?")[0].lstrip("/")
            p = ROOT / "web" / "public" / clean
            if p.exists() and p.suffix.lower() != ".svg":
                cur_size = p.stat().st_size
                raw = p.read_bytes()
                dims = png_dims(raw)
                if cur_size < 2500 or (dims is not None and (dims[0] < 64 or dims[1] < 64)):
                    needs_upgrade = True

        if not needs_upgrade:
            continue

        host = MANUAL_DOMAINS.get(sym)
        if not host:
            data_file = DATA_DIR / f"{sym}.json"
            if data_file.exists():
                w = (json.loads(data_file.read_text(encoding="utf-8")).get("meta") or {}).get("website")
                if w:
                    w = w.strip()
                    if not w.startswith("http"):
                        w = "https://" + w
                    host = urllib.parse.urlparse(w).netloc.lower() or None
        if host:
            todo.append((sym, host, cur_size))

    print(f"Total in logos.ts: {len(existing)} | Targets to upgrade/fill: {len(todo)}", flush=True)
    upgraded = 0
    filled = 0
    for_ts = dict(existing)

    with ThreadPoolExecutor(max_workers=14) as pool:
        futs = [pool.submit(upgrade_one, sym, host, sz) for sym, host, sz in todo]
        done = 0
        for fut in as_completed(futs):
            done += 1
            sym, new_path, new_sz, status = fut.result()
            if new_path and status == "upgraded":
                if sym not in for_ts:
                    filled += 1
                else:
                    upgraded += 1
                for_ts[sym] = new_path
            if done % 20 == 0 or done == len(todo):
                print(f"[{done:03d}/{len(todo):03d}] filled={filled} upgraded={upgraded}", flush=True)

    lines = [
        "// Auto-generated — local high-res Nifty 500 brand logos",
        "export const STOCK_LOGOS: Record<string, string> = {",
    ]
    for k, v in for_ts.items():
        lines.append(f'  "{k}": "{v}",')
    lines.extend([
        "};",
        "",
        "export function getStockLogo(symbol: string): string | null {",
        "  return STOCK_LOGOS[symbol.toUpperCase().trim()] ?? null;",
        "}",
        "",
    ])
    TS_OUT.write_text("\n".join(lines), encoding="utf-8")

    missing_after = [r["symbol"] for r in idx["stocks"] if r["symbol"] not in for_ts]
    print(f"\nDone! Total={len(for_ts)}/499 (+{filled} filled, {upgraded} upgraded) | Still missing ({len(missing_after)}): {', '.join(missing_after)}", flush=True)


if __name__ == "__main__":
    main()
