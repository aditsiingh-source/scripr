"""
Downloads crisp vector SVG logos from TradingView (s3-symbol-logo.tradingview.com)
for all NIFTY500 stocks EXCEPT the original top 100 (NIFTY50 + NIFTYNEXT50).
Preserves all 100 original Nifty 50 / Next 50 logos and export function getStockLogo().
"""
from __future__ import annotations

import json
import re
import socket
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

socket.setdefaulttimeout(8)
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "nifty50"
INDEX_PATH = ROOT / "data" / "nifty50_index.json"
OUT_DIR = ROOT / "web" / "public" / "logos"
TS_OUT = ROOT / "web" / "src" / "lib" / "logos.ts"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36"


def load_existing_ts() -> dict[str, str]:
    text = TS_OUT.read_text(encoding="utf-8")
    return {
        m.group(1): m.group(2)
        for m in re.finditer(r'^\s*"([^"]+)":\s*"([^"]+)",?\s*$', text, flags=re.M)
    }


def fetch_tv_logoids(symbols: list[str]) -> dict[str, str]:
    tickers = [f"NSE:{s}" for s in symbols]
    body = json.dumps({
        "symbols": {"tickers": tickers},
        "columns": ["name", "logoid"],
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://scanner.tradingview.com/india/scan",
        data=body,
        headers={"Content-Type": "application/json", "User-Agent": UA},
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        payload = json.loads(r.read().decode("utf-8"))
    out: dict[str, str] = {}
    for row in payload.get("data", []):
        name, logoid = row.get("d", [None, None])[:2]
        if name and logoid:
            out[name] = logoid
    return out


def download_svg(sym: str, logoid: str) -> tuple[str, str | None]:
    for url in (
        f"https://s3-symbol-logo.tradingview.com/{logoid}--big.svg",
        f"https://s3-symbol-logo.tradingview.com/{logoid}.svg",
    ):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=8) as r:
                data = r.read(500_000)
            if data and b"<svg" in data[:300].lower():
                # Clean up any old raster file for this NIFTY500 symbol
                for ext in (".png", ".jpg", ".webp", ".ico"):
                    old = OUT_DIR / f"{sym}{ext}"
                    if old.exists():
                        old.unlink()
                (OUT_DIR / f"{sym}.svg").write_bytes(data)
                return sym, f"/logos/{sym}.svg?tv=1"
        except Exception:
            continue
    return sym, None


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    existing = load_existing_ts()
    idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))

    # Target ONLY stocks outside NIFTY50 & NIFTYNEXT50
    targets = [
        r["symbol"]
        for r in idx["stocks"]
        if r.get("universe") not in ("NIFTY50", "NIFTYNEXT50")
    ]
    print(f"Fetching TradingView logoids for {len(targets)} NIFTY500 stocks (keeping top 100 untouched)...", flush=True)

    logoids = fetch_tv_logoids(targets)
    print(f"Resolved {len(logoids)}/{len(targets)} TradingView logoids!", flush=True)

    updated = 0
    missed: list[str] = []
    merged = dict(existing)

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = [pool.submit(download_svg, sym, logoids[sym]) for sym in targets if sym in logoids]
        for done, fut in enumerate(as_completed(futs), start=1):
            sym, path = fut.result()
            if path:
                merged[sym] = path
                updated += 1
            else:
                missed.append(sym)
            if done % 50 == 0 or done == len(futs):
                print(f"[{done:03d}/{len(futs):03d}] svg_ok={updated} missed={len(missed)}", flush=True)

    no_id = [s for s in targets if s not in logoids]
    all_missed = sorted(set(missed + no_id))

    lines = [
        "// Auto-generated — local high-res Nifty 500 brand logos (top 100 original + TradingView SVGs)",
        "export const STOCK_LOGOS: Record<string, string> = {",
    ]
    for k, v in merged.items():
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

    missing_total = [r["symbol"] for r in idx["stocks"] if r["symbol"] not in merged]
    print(f"\nDone! Replaced/added {updated} crisp TradingView SVGs | Total logos: {len(merged)}/499", flush=True)
    if all_missed:
        print(f"No TV SVG for ({len(all_missed)}): {', '.join(all_missed)}", flush=True)
    if missing_total:
        print(f"Still unmapped ({len(missing_total)}): {', '.join(missing_total)}", flush=True)


if __name__ == "__main__":
    main()
