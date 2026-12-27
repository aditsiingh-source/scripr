"""
Fast concurrent logo fetcher for the ~399 Nifty 500 stocks missing from web/src/lib/logos.ts.
Never touches existing Nifty 50 / Next 50 logos.
Reuses any logo file already downloaded in web/public/logos/.
Uses Google Favicon (128px) from each company's official website with strict 6s timeouts.
"""
from __future__ import annotations

import json
import re
import socket
import sys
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


def load_existing_ts_entries() -> dict[str, str]:
    text = TS_OUT.read_text(encoding="utf-8")
    entries: dict[str, str] = {}
    for m in re.finditer(r'^\s*"([^"]+)":\s*"([^"]+)",?\s*$', text, flags=re.M):
        entries[m.group(1)] = m.group(2)
    return entries


def find_existing_disk_logo(sym: str) -> str | None:
    for ext in (".svg", ".webp", ".png", ".jpg", ".ico"):
        p = OUT_DIR / f"{sym}{ext}"
        if p.exists() and p.stat().st_size >= 200:
            return f"/logos/{sym}{ext}"
    return None


def domain_from_website(website: str | None) -> str | None:
    if not website:
        return None
    w = website.strip()
    if not w:
        return None
    if not w.startswith("http"):
        w = "https://" + w
    try:
        host = urllib.parse.urlparse(w).netloc.lower()
        return host or None
    except Exception:
        return None


def ext_from_bytes(data: bytes, ctype: str) -> str:
    head = data[:64].lstrip().lower()
    if head.startswith(b"<svg") or head.startswith(b"<?xml") or "svg" in ctype:
        return ".svg"
    if data[:8] == b"\x89PNG\r\n\x1a\n" or "png" in ctype:
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[:3] == b"\xff\xd8\xff" or "jpeg" in ctype or "jpg" in ctype:
        return ".jpg"
    if data[:4] == b"\x00\x00\x01\x00" or "icon" in ctype:
        return ".ico"
    return ".png"


def download_favicon(host: str) -> tuple[bytes, str] | None:
    for url in (
        f"https://www.google.com/s2/favicons?domain={urllib.parse.quote(host)}&sz=128",
        f"https://icons.duckduckgo.com/ip3/{urllib.parse.quote(host)}.ico",
    ):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=6) as resp:
                data = resp.read()
                ctype = (resp.headers.get("Content-Type") or "").lower()
            if data and len(data) >= 250 and b"<html" not in data[:120].lower():
                ext = ext_from_bytes(data, ctype)
                return data, ext
        except Exception:
            continue
    return None


def resolve_one(sym: str, website: str | None) -> tuple[str, str | None, str]:
    on_disk = find_existing_disk_logo(sym)
    if on_disk:
        return sym, on_disk, "disk"

    host = domain_from_website(website)
    if host:
        res = download_favicon(host)
        if res:
            data, ext = res
            (OUT_DIR / f"{sym}{ext}").write_bytes(data)
            return sym, f"/logos/{sym}{ext}", "favicon"

    return sym, None, "miss"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    existing = load_existing_ts_entries()
    idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))

    todo: list[tuple[str, str | None]] = []
    for row in idx["stocks"]:
        sym = row["symbol"]
        if sym in existing:
            continue
        p = DATA_DIR / f"{sym}.json"
        website = None
        if p.exists():
            try:
                website = json.loads(p.read_text(encoding="utf-8")).get("meta", {}).get("website")
            except Exception:
                pass
        todo.append((sym, website))

    print(f"Existing logos kept: {len(existing)} | Missing to resolve: {len(todo)}", flush=True)
    disk_ok = 0
    fav_ok = 0
    misses: list[str] = []
    new_entries: dict[str, str] = {}

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = {pool.submit(resolve_one, sym, web): sym for sym, web in todo}
        done = 0
        for fut in as_completed(futs):
            done += 1
            sym, path, src = fut.result()
            if path:
                new_entries[sym] = path
                if src == "disk":
                    disk_ok += 1
                else:
                    fav_ok += 1
            else:
                misses.append(sym)
            if done % 25 == 0 or done == len(todo):
                print(f"[{done:03d}/{len(todo):03d}] disk={disk_ok} favicon={fav_ok} miss={len(misses)}", flush=True)

    merged = dict(existing)
    for k in sorted(new_entries):
        merged[k] = new_entries[k]

    lines = [
        "// Auto-generated — local high-res Nifty 500 brand logos",
        "export const STOCK_LOGOS: Record<string, string> = {",
    ]
    for k, v in merged.items():
        lines.append(f'  "{k}": "{v}",')
    lines.append("};")
    lines.append("")
    TS_OUT.write_text("\n".join(lines), encoding="utf-8")

    print(f"\nUpdated {TS_OUT}: {len(merged)} total logos (+{len(new_entries)} new: {disk_ok} disk, {fav_ok} favicon, {len(misses)} missed)", flush=True)
    if misses:
        print("Missed:", ", ".join(sorted(misses)), flush=True)


if __name__ == "__main__":
    main()
