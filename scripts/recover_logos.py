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
OUT_DIR = ROOT / "web" / "public" / "logos"
TS_OUT = ROOT / "web" / "src" / "lib" / "logos.ts"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36"


def ext_from(data: bytes, ctype: str) -> str:
    h = data[:64].lstrip().lower()
    if h.startswith(b"<svg") or h.startswith(b"<?xml") or "svg" in ctype:
        return ".svg"
    if data[:8] == b"\x89PNG\r\n\x1a\n" or "png" in ctype:
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[:3] == b"\xff\xd8\xff" or "jpeg" in ctype or "jpg" in ctype:
        return ".jpg"
    return ".png"


def try_sym(sym: str, host: str) -> tuple[str, str | None]:
    hosts = [host]
    if host.startswith("www."):
        hosts.append(host[4:])
    urls: list[str] = []
    for h in hosts:
        q = urllib.parse.quote(h)
        urls.extend([
            f"https://unavatar.io/{q}?fallback=false",
            f"https://favicon.im/{q}?larger=true",
            f"https://www.google.com/s2/favicons?domain_url=https://{q}&sz=128",
        ])
    for u in urls:
        try:
            req = urllib.request.Request(u, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=6) as r:
                data = r.read()
                ctype = (r.headers.get("Content-Type") or "").lower()
            if data and len(data) >= 180 and b"<html" not in data[:120].lower() and "text/" not in ctype:
                ext = ext_from(data, ctype)
                (OUT_DIR / f"{sym}{ext}").write_bytes(data)
                return sym, f"/logos/{sym}{ext}"
        except Exception:
            continue
    return sym, None


def main() -> None:
    text = TS_OUT.read_text(encoding="utf-8")
    existing = {
        m.group(1): m.group(2)
        for m in re.finditer(r'^\s*"([^"]+)":\s*"([^"]+)",?\s*$', text, flags=re.M)
    }
    idx = json.loads((ROOT / "data" / "nifty50_index.json").read_text(encoding="utf-8"))

    todo: list[tuple[str, str]] = []
    for row in idx["stocks"]:
        s = row["symbol"]
        if s in existing:
            continue
        w = (json.loads((DATA_DIR / f"{s}.json").read_text(encoding="utf-8")).get("meta") or {}).get("website")
        if w:
            w = w.strip()
            if not w.startswith("http"):
                w = "https://" + w
            host = urllib.parse.urlparse(w).netloc.lower()
            if host:
                todo.append((s, host))

    print(f"Recovering {len(todo)} logos...", flush=True)
    got: dict[str, str] = {}
    still: list[str] = []
    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = [pool.submit(try_sym, s, h) for s, h in todo]
        for fut in as_completed(futs):
            s, p = fut.result()
            if p:
                got[s] = p
            else:
                still.append(s)

    merged = dict(existing)
    for k in sorted(got):
        merged[k] = got[k]
    lines = [
        "// Auto-generated — local high-res Nifty 500 brand logos",
        "export const STOCK_LOGOS: Record<string, string> = {",
    ]
    for k, v in merged.items():
        lines.append(f'  "{k}": "{v}",')
    lines.extend(["};", ""])
    TS_OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Done! Recovered +{len(got)} -> {len(merged)} total logos in logos.ts | Still missing: {len(still)}", flush=True)
    if still:
        print("Still missing:", ", ".join(sorted(still)), flush=True)


if __name__ == "__main__":
    main()
