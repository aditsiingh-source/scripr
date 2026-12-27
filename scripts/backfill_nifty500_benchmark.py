"""Backfill exact Nifty 500 (^CRSLDX) closing prices onto all stock JSONs using daily bars."""
from __future__ import annotations

import bisect
import datetime as dt
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(r"c:\AI\nifty50-simplifier")
INDEX_FILE = ROOT / "web" / "data" / "nifty50_index.json"
MIRROR_ROOT = ROOT / "data"


def fetch_nifty500_daily() -> list[tuple[dt.date, float]]:
    url = "https://query1.finance.yahoo.com/v8/finance/chart/%5ECRSLDX?range=5y&interval=1d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    payload = json.loads(urllib.request.urlopen(req, timeout=20).read().decode("utf-8"))
    result = payload["chart"]["result"][0]
    timestamps = result["timestamp"]
    closes = result["indicators"]["quote"][0]["close"]
    tz_offset = dt.timedelta(seconds=result["meta"].get("gmtoffset", 19800))
    out: dict[dt.date, float] = {}
    for ts, cl in zip(timestamps, closes):
        if cl is None:
            continue
        # Convert to exchange local date (IST +05:30) so trading dates match NSE exactly.
        d = (dt.datetime.fromtimestamp(ts, dt.timezone.utc) + tz_offset).date()
        out[d] = round(float(cl), 2)
    return sorted(out.items())


def close_on_or_before(target: dt.date, dates: list[dt.date], values: list[float], max_days: int = 7) -> float | None:
    i = bisect.bisect_right(dates, target) - 1
    if i >= 0 and (target - dates[i]).days <= max_days:
        return values[i]
    return None


def main() -> None:
    series = fetch_nifty500_daily()
    dates = [d for d, _ in series]
    values = [v for _, v in series]
    print(f"Fetched ^CRSLDX daily: {len(series)} bars ({dates[0]} -> {dates[-1]}, last={values[-1]})")

    bench_path = ROOT / "web" / "data" / "nifty500_benchmark.json"
    bench_data = {
        "symbol": "^CRSLDX",
        "name": "NIFTY 500",
        "interval": "1d",
        "count": len(series),
        "last_date": dates[-1].isoformat(),
        "last_close": values[-1],
        "bars": [{"date": d.isoformat(), "close": v} for d, v in series],
    }
    bench_path.write_text(json.dumps(bench_data, indent=2), encoding="utf-8")
    (MIRROR_ROOT / "nifty500_benchmark.json").write_text(json.dumps(bench_data, indent=2), encoding="utf-8")

    idx = json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    updated_files = 0
    matched_bars = 0
    total_bars = 0

    for row in idx["stocks"]:
        rel = row["file"]
        web_path = ROOT / "web" / "data" / rel
        if not web_path.exists():
            continue
        stock = json.loads(web_path.read_text(encoding="utf-8"))
        bars = stock.get("price_history_weekly") or []
        for b in bars:
            total_bars += 1
            bd = dt.date.fromisoformat(b["date"])
            val = close_on_or_before(bd, dates, values, max_days=7)
            b["nifty500_close"] = val
            if val is not None:
                matched_bars += 1
        serialized = json.dumps(stock, separators=(",", ":"))
        web_path.write_text(serialized, encoding="utf-8")
        mirror_path = MIRROR_ROOT / rel
        if mirror_path.parent.exists():
            mirror_path.write_text(serialized, encoding="utf-8")
        updated_files += 1

    print(f"Updated {updated_files} stock files | matched {matched_bars}/{total_bars} weekly bars")


if __name__ == "__main__":
    main()
