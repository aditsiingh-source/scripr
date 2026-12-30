"""
Fast batched 10-year calendar-year return backfill for all 500 Nifty 500 stocks.
Stores split-adjusted yearly % returns (last 10 calendar years, or since listing)
plus `prev_year_close` so the current year's YTD bar auto-updates on every daily close.
"""
from __future__ import annotations

import json
import math
import shutil
import time
from datetime import datetime
from pathlib import Path

import pandas as pd
import yfinance as yf

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "nifty50"
WEB_DATA_DIR = ROOT / "web" / "data" / "nifty50"


def compute_yearly_returns(close_series: pd.Series, current_price: float | None, as_of_date: str | None) -> dict | None:
    s = close_series.dropna()
    if s.empty:
        return None
    s = s[s > 0]
    if len(s) < 2:
        return None

    # Always use the real latest trading bar year (never W-FRI resampled next-year dates)
    real_today = datetime.now()
    latest_ts = s.index[-1]
    cur_year = min(int(latest_ts.year), real_today.year)

    # Group weekly closes by calendar year (clamping any end-of-week rollover into cur_year)
    by_year: dict[int, float] = {}
    first_by_year: dict[int, float] = {}
    series_by_year: dict[int, list[tuple[int, float]]] = {}
    for ts, val in s.items():
        yr = min(int(ts.year), cur_year)
        fval = float(val)
        if not math.isfinite(fval) or fval <= 0:
            continue
        if yr not in first_by_year:
            first_by_year[yr] = fval
        by_year[yr] = fval
        doy = int(ts.dayofyear) if int(ts.year) == yr else 365
        series_by_year.setdefault(yr, []).append((doy, fval))

    # Anchor latest year close to live current_price when available
    if current_price and math.isfinite(current_price) and current_price > 0:
        by_year[cur_year] = float(current_price)
        cur_doy = min(365, real_today.timetuple().tm_yday)
        cur_pts = series_by_year.setdefault(cur_year, [])
        if cur_pts and cur_pts[-1][0] >= cur_doy - 2:
            cur_pts[-1] = (cur_doy, float(current_price))
        else:
            cur_pts.append((cur_doy, float(current_price)))

    min_target_year = cur_year - 9  # 10 calendar years inclusive (e.g., 2017..2026)
    years_out: list[dict] = []

    for yr in sorted(by_year.keys()):
        if yr < min_target_year or yr > cur_year:
            continue
        end_px = by_year[yr]
        if (yr - 1) in by_year and by_year[yr - 1] > 0:
            base_px = by_year[yr - 1]
        elif yr == min(by_year.keys()) and yr in first_by_year and first_by_year[yr] > 0 and yr < cur_year:
            # Partial IPO year: measure from first available close in that year
            base_px = first_by_year[yr]
            if abs(end_px - base_px) / base_px < 1e-6:
                continue
        else:
            continue

        ret = round(((end_px / base_px) - 1.0) * 100.0, 2)
        if not math.isfinite(ret):
            continue

        entry: dict = {"year": yr, "pct": ret}
        if yr == cur_year:
            entry["ytd"] = True
        years_out.append(entry)

    if not years_out:
        return None

    as_of_clean = (
        as_of_date
        if (as_of_date and len(as_of_date) >= 10 and int(as_of_date[:4]) <= cur_year)
        else min(latest_ts.strftime("%Y-%m-%d"), real_today.strftime("%Y-%m-%d"))
    )
    prev_year_close = by_year.get(cur_year - 1)
    return {
        "prev_year_close": round(prev_year_close, 4) if prev_year_close else None,
        "cur_year": cur_year,
        "as_of": as_of_clean,
        "years": years_out[-10:],
    }


def main() -> None:
    files = sorted(DATA_DIR.glob("*.json"))
    symbols = [p.stem for p in files]
    print(f"Backfilling 10Y annual returns for {len(symbols)} stocks...")

    batch_size = 50
    updated = 0
    failed: list[str] = []

    for i in range(0, len(symbols), batch_size):
        batch = symbols[i : i + batch_size]
        tickers = [f"{s}.NS" for s in batch]
        try:
            df = yf.download(
                tickers,
                period="12y",
                interval="1wk",
                auto_adjust=True,
                progress=False,
                threads=True,
                group_by="ticker",
            )
        except Exception as exc:
            print(f"Batch {i} error: {exc}")
            failed.extend(batch)
            continue

        for sym in batch:
            tkr = f"{sym}.NS"
            p = DATA_DIR / f"{sym}.json"
            try:
                if isinstance(df.columns, pd.MultiIndex):
                    if tkr not in df.columns.get_level_values(0):
                        failed.append(sym)
                        continue
                    sub = df[tkr]
                    close_s = sub["Close"] if "Close" in sub else pd.Series(dtype=float)
                else:
                    close_s = df["Close"] if "Close" in df else pd.Series(dtype=float)

                doc = json.loads(p.read_text(encoding="utf-8"))
                cur_px = doc.get("market", {}).get("current_price")
                as_of = doc.get("meta", {}).get("as_of_date") or (
                    str(doc.get("meta", {}).get("last_updated", ""))[:10] or None
                )
                res = compute_yearly_returns(close_s, cur_px, as_of)
                if res:
                    doc["annual_returns"] = res
                    text = json.dumps(doc, ensure_ascii=False, indent=2)
                    p.write_text(text, encoding="utf-8")
                    web_p = WEB_DATA_DIR / f"{sym}.json"
                    if WEB_DATA_DIR.exists():
                        web_p.write_text(text, encoding="utf-8")
                    updated += 1
                else:
                    failed.append(sym)
            except Exception as exc:
                print(f"  {sym}: {exc}")
                failed.append(sym)

        print(f"  Processed {min(i + batch_size, len(symbols))}/{len(symbols)} (updated={updated})")
        time.sleep(0.3)

    print(f"Done! Updated {updated}/{len(symbols)}. Missing/too-new: {len(failed)} {failed[:15]}")


if __name__ == "__main__":
    main()
