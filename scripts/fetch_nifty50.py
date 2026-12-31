"""
Enriched Nifty 50 dataset builder (v2):
Downloads exact fundamentals, multi-year statements, daily/weekly prices vs ^NSEI,
14-day RSI, 50/200-DMA + Golden/Death Cross date, 30-week MA Weinstein Stage,
5-phase Lifecycle Stage, 10Y Dividend history + streak + CAGR + payout ratio,
Valuation Band zones (P/E, P/B, P/S), Management officers, and metric-backed
Top Pros & Top Cons.

Zero LLM APIs. Zero TradingView. Zero fabricated data (missing -> None).
"""

from __future__ import annotations

import argparse
import bisect
import csv
import datetime as dt
import json
import math
import time
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import yfinance as yf

IST = timezone(dt.timedelta(hours=5, minutes=30))

ROOT = Path(__file__).resolve().parent.parent
CSV_SOURCES = [
    (ROOT / "data" / "ind_nifty50list.csv", "NIFTY50"),
    (ROOT / "data" / "ind_niftynext50list.csv", "NIFTYNEXT50"),
    (ROOT / "data" / "ind_nifty500list.csv", "NIFTY500"),
]
OUT_DIR = ROOT / "data" / "nifty50"
INDEX_PATH = ROOT / "data" / "nifty50_index.json"
BENCHMARK_500_PATH = ROOT / "data" / "nifty500_benchmark.json"


def safe_float(val: Any, ndigits: int = 2) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, ndigits)
    except (TypeError, ValueError):
        return None


def safe_int(val: Any) -> int | None:
    f = safe_float(val, 0)
    return None if f is None else int(f)


def pct(val: Any, ndigits: int = 2) -> float | None:
    f = safe_float(val, ndigits + 4)
    if f is None:
        return None
    return round(f * 100.0, ndigits)


def pct_diff(a: float | None, b: float | None) -> float | None:
    if a is None or b is None or b == 0:
        return None
    return round(((a - b) / b) * 100.0, 2)


_FX_CACHE: dict[str, float] = {}


def fx_to_inr(ccy: str | None) -> float:
    """Latest spot rate for converting a reporting currency to INR (1.0 for INR / unknown)."""
    if not ccy or ccy.upper() == "INR":
        return 1.0
    ccy = ccy.upper()
    if ccy not in _FX_CACHE:
        rate = None
        try:
            h = yf.Ticker(f"{ccy}INR=X").history(period="5d")
            if not h.empty:
                rate = float(h["Close"].dropna().iloc[-1])
        except Exception:
            rate = None
        if not rate or rate <= 0:
            raise RuntimeError(f"Cannot resolve {ccy}->INR FX rate; refusing to publish mixed-currency numbers")
        _FX_CACHE[ccy] = rate
    return _FX_CACHE[ccy]


def to_crore(val: float | None) -> float | None:
    if val is None:
        return None
    return round(val / 1e7, 2)


def normalize_div_yield(raw: Any) -> float | None:
    """yfinance 1.x returns dividendYield directly as a percentage (e.g. 0.21 = 0.21%, 4.6 = 4.6%)."""
    f = safe_float(raw, 4)
    if f is None or f < 0:
        return None
    return round(f, 2)


def extract_row(df: pd.DataFrame | None, candidates: list[str]) -> pd.Series | None:
    if df is None or df.empty:
        return None
    idx_map = {str(k).strip().lower(): k for k in df.index}
    for name in candidates:
        key = idx_map.get(name.strip().lower())
        if key is not None:
            return df.loc[key]
    return None


def extract_statement(df: pd.DataFrame | None, field_map: dict[str, list[str]], max_periods: int = 5) -> list[dict[str, Any]]:
    if df is None or df.empty:
        return []
    cols = sorted(list(df.columns))[-max_periods:]
    by_period: dict[str, dict[str, Any]] = {}
    for col in cols:
        period = col.strftime("%Y-%m-%d") if hasattr(col, "strftime") else str(col)[:10]
        entry: dict[str, Any] = {"period": period}
        has_any = False
        for out_key, candidates in field_map.items():
            series = extract_row(df, candidates)
            val = safe_float(series[col], 2) if series is not None and col in series.index else None
            entry[out_key] = val
            if val is not None:
                has_any = True
        if has_any:
            by_period[period] = entry
    return [by_period[p] for p in sorted(by_period.keys())]


def compute_rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = (-delta).clip(lower=0)
    avg_gain = gain.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    return 100 - (100 / (1 + rs))


def compute_cross_status(close: pd.Series) -> dict[str, Any]:
    if len(close) < 205:
        return {"status": "N/A", "since": None}
    ma50 = close.rolling(50).mean()
    ma200 = close.rolling(200).mean()
    diff = (ma50 - ma200).dropna()
    if diff.empty:
        return {"status": "N/A", "since": None}
    is_golden = bool(diff.iloc[-1] >= 0)
    status = "Golden Cross" if is_golden else "Death Cross"
    # Walk back to find when the current cross began
    since_dt = diff.index[0]
    for i in range(len(diff) - 1, -1, -1):
        if (diff.iloc[i] >= 0) != is_golden:
            since_dt = diff.index[min(i + 1, len(diff) - 1)]
            break
    return {
        "status": status,
        "since": since_dt.strftime("%Y-%m-%d"),
    }


def compute_technicals_and_weekly(
    daily_5y: pd.DataFrame,
    nifty_5y_close: pd.Series,
    trailing_eps: float | None,
    bvps: float | None,
    revenue_per_share: float | None,
) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    if daily_5y is None or daily_5y.empty or len(daily_5y) < 60:
        empty_ws = {
            "stage": "N/A", "stage_number": None, "sub_stage": "Insufficient history",
            "ma_period_primary": "30-week", "price": None, "ma30w": None, "ma30w_pct_diff": None,
            "ma30w_slope_4w_pct": None, "ma50d": None, "ma50d_pct_diff": None, "ma200d": None,
            "ma200d_pct_diff": None, "rsi14": None, "cross_status": "N/A", "cross_since": None,
            "fifty_two_week_high": None, "fifty_two_week_low": None, "pct_from_52w_high": None,
            "pct_from_52w_low": None, "rs_3m_vs_nifty_pct": None, "rs_6m_vs_nifty_pct": None,
            "rs_12m_vs_nifty_pct": None, "volume_ratio_20w": None, "breakout_level": None,
            "support_level": None, "reasoning": ["Insufficient price history."],
        }
        return empty_ws, [], {"pe_bands": None, "pb_bands": None, "ps_bands": None, "series": []}

    d = daily_5y.copy()
    d = d[~d.index.duplicated(keep="last")].sort_index()
    if d.index.tz is not None:
        d.index = d.index.tz_localize(None)

    n_d = nifty_5y_close.copy()
    if n_d.index.tz is not None:
        n_d.index = n_d.index.tz_localize(None)

    close_d = d["Close"].astype(float)
    d["ma50d"] = close_d.rolling(50).mean()
    d["ma200d"] = close_d.rolling(200).mean()
    d["rsi14"] = compute_rsi(close_d, 14)

    price = safe_float(close_d.iloc[-1], 2)
    ma50d = safe_float(d["ma50d"].iloc[-1], 2) if len(close_d) >= 50 else None
    ma200d = safe_float(d["ma200d"].iloc[-1], 2) if len(close_d) >= 200 else None
    rsi14 = safe_float(d["rsi14"].iloc[-1], 1) if len(close_d) >= 20 else None
    cross = compute_cross_status(close_d)

    tail_252 = d.iloc[-252:] if len(d) >= 252 else d
    hi52 = safe_float(tail_252["High"].max(), 2)
    lo52 = safe_float(tail_252["Low"].min(), 2)

    # Weekly resample across 5 years
    weekly = d.resample("W-FRI").agg({
        "Open": "first",
        "High": "max",
        "Low": "min",
        "Close": "last",
        "Volume": "sum",
        "ma50d": "last",
        "ma200d": "last",
        "rsi14": "last",
    }).dropna(subset=["Close"])

    weekly["ma30w"] = weekly["Close"].rolling(30).mean()
    weekly["vol20w"] = weekly["Volume"].rolling(20).mean()

    n_weekly = n_d.resample("W-FRI").last().dropna()
    aligned_nifty = n_weekly.reindex(weekly.index, method="ffill")
    weekly["nifty_close"] = aligned_nifty

    # Normalize RS over the last 104 weeks for the chart
    tail_idx = weekly.index[-104:] if len(weekly) > 104 else weekly.index
    rs_raw_full = weekly["Close"] / aligned_nifty.replace(0, np.nan)
    rs_slice = rs_raw_full.loc[tail_idx].dropna()
    if not rs_slice.empty:
        weekly["rs_norm"] = (rs_raw_full / rs_slice.iloc[0]) * 100.0
    else:
        weekly["rs_norm"] = np.nan

    ma30w = safe_float(weekly["ma30w"].iloc[-1], 2) if len(weekly) >= 30 else None
    ma30w_prev4 = safe_float(weekly["ma30w"].iloc[-5], 2) if len(weekly) >= 34 else None
    ma30w_slope_4w = pct_diff(ma30w, ma30w_prev4)
    ma30w_diff = pct_diff(price, ma30w)

    # Completed-week volume ratio
    last_daily_dt = d.index[-1]
    last_weekly_dt = weekly.index[-1]
    vol_idx = -2 if (last_weekly_dt > last_daily_dt and len(weekly) >= 21) else -1
    vol_latest = safe_float(weekly["Volume"].iloc[vol_idx], 0)
    vol_avg20 = safe_float(weekly["vol20w"].iloc[vol_idx], 0) if len(weekly) >= 20 else None
    vol_ratio = round(vol_latest / vol_avg20, 2) if (vol_latest and vol_avg20 and vol_avg20 > 0) else None

    def rs_period(weeks_back: int) -> float | None:
        if len(weekly) <= weeks_back:
            return None
        s_ret = pct_diff(safe_float(weekly["Close"].iloc[-1], 4), safe_float(weekly["Close"].iloc[-1 - weeks_back], 4))
        n_ret = pct_diff(safe_float(aligned_nifty.iloc[-1], 4), safe_float(aligned_nifty.iloc[-1 - weeks_back], 4))
        if s_ret is None or n_ret is None:
            return None
        return round(s_ret - n_ret, 2)

    rs_3m = rs_period(13)
    rs_6m = rs_period(26)
    rs_12m = rs_period(52)

    # Weinstein classification
    reasoning: list[str] = []
    stage_num: int | None = None
    stage_label = "N/A"
    sub_stage = ""

    if ma30w is not None and ma30w_diff is not None and ma30w_slope_4w is not None:
        rising = ma30w_slope_4w >= 0.6
        falling = ma30w_slope_4w <= -0.6
        above = ma30w_diff >= 2.0
        below = ma30w_diff <= -2.0
        near = not above and not below
        pct_from_hi = pct_diff(price, hi52) or 0.0
        pct_from_lo = pct_diff(price, lo52) or 0.0

        if above and rising:
            stage_num = 2
            stage_label = "Stage 2: Advancing"
            sub_stage = "Early / Breakout" if pct_from_lo < 35 else ("Extended" if ma30w_diff > 20 else "Mid-Trend")
            reasoning.append(f"Price is {ma30w_diff:+.1f}% above a rising 30-week MA ({ma30w_slope_4w:+.2f}% 4-wk slope).")
        elif below and falling:
            stage_num = 4
            stage_label = "Stage 4: Declining"
            sub_stage = "Early Breakdown" if pct_from_hi > -18 else "Deep Downtrend"
            reasoning.append(f"Price is {ma30w_diff:+.1f}% below a falling 30-week MA ({ma30w_slope_4w:+.2f}% 4-wk slope).")
        elif (near or (above and not rising)) and pct_from_hi > -15:
            stage_num = 3
            stage_label = "Stage 3: Topping"
            sub_stage = "Distribution / Consolidation"
            reasoning.append(f"30-week MA is flattening ({ma30w_slope_4w:+.2f}% 4-wk slope) while price trades within {abs(pct_from_hi):.1f}% of 52-wk high.")
        elif above and falling:
            stage_num = 1
            stage_label = "Stage 1: Basing"
            sub_stage = "Recovery Attempt (1B)"
            reasoning.append(f"Price reclaimed {ma30w_diff:+.1f}% above 30-week MA, though MA slope is still {ma30w_slope_4w:+.2f}%.")
        elif below and rising:
            stage_num = 3
            stage_label = "Stage 3: Topping"
            sub_stage = "Pullback Testing MA"
            reasoning.append(f"Price slipped {ma30w_diff:+.1f}% below a still-rising 30-week MA ({ma30w_slope_4w:+.2f}%).")
        else:
            stage_num = 1
            stage_label = "Stage 1: Basing"
            sub_stage = "Accumulation Range"
            reasoning.append(f"30-week MA is flat ({ma30w_slope_4w:+.2f}% 4-wk slope) with price chopping {ma30w_diff:+.1f}% vs. MA.")

        if rs_6m is not None:
            rel_word = "outperforming" if rs_6m > 2 else ("underperforming" if rs_6m < -2 else "in line with")
            reasoning.append(f"6M relative return is {rs_6m:+.1f}% vs. Nifty 500 ({rel_word}).")
        if rsi14 is not None:
            rsi_word = "overbought" if rsi14 >= 70 else ("oversold" if rsi14 <= 30 else "neutral")
            reasoning.append(f"14-day RSI sits at {rsi14:.1f} ({rsi_word}).")
        if cross["status"] != "N/A":
            reasoning.append(f"{cross['status']} active since {cross['since']}.")

    # Export weekly tail (last 130 bars ~2.5 yrs — crisp & compact!)
    weekly_export = weekly.iloc[-130:]
    series: list[dict[str, Any]] = []
    for dt, row in weekly_export.iterrows():
        series.append({
            "date": dt.strftime("%Y-%m-%d"),
            "open": safe_float(row["Open"], 2),
            "high": safe_float(row["High"], 2),
            "low": safe_float(row["Low"], 2),
            "close": safe_float(row["Close"], 2),
            "volume": safe_int(row["Volume"]),
            "ma30w": safe_float(row["ma30w"], 2),
            "ma50d": safe_float(row["ma50d"], 2),
            "ma200d": safe_float(row["ma200d"], 2),
            "nifty_close": safe_float(row["nifty_close"], 2),
            "rs_norm": safe_float(row["rs_norm"], 2),
        })

    # Valuation Bands over 5Y weekly close (quantile zones on price -> exact implied multiples!)
    def build_bands(denominator: float | None, label: str) -> dict[str, Any] | None:
        if denominator is None or denominator <= 0 or price is None:
            return None
        closes = weekly["Close"].dropna().astype(float)
        if len(closes) < 40:
            return None
        mults = closes / denominator
        q10, q30, q50, q70, q90 = [safe_float(v, 2) for v in np.quantile(mults, [0.10, 0.30, 0.50, 0.70, 0.90])]
        current_m = safe_float(price / denominator, 2)
        if None in (q10, q30, q50, q70, q90, current_m):
            return None
        if current_m <= q30:
            zone = "Cheap"
        elif current_m <= q70:
            zone = "Fair"
        elif current_m <= q90:
            zone = "Rich"
        else:
            zone = "Expensive"
        return {
            "label": label,
            "current": current_m,
            "denominator": safe_float(denominator, 2),
            "zone": zone,
            "q10": q10, "q30": q30, "q50": q50, "q70": q70, "q90": q90,
            "price_at_q10": safe_float(q10 * denominator, 2),
            "price_at_q30": safe_float(q30 * denominator, 2),
            "price_at_q50": safe_float(q50 * denominator, 2),
            "price_at_q70": safe_float(q70 * denominator, 2),
            "price_at_q90": safe_float(q90 * denominator, 2),
        }

    # Weekly valuation series (sample every 2 weeks over up to 5y = ~130 points max!)
    band_weekly = weekly.iloc[::2].copy()
    if band_weekly.index[-1] != weekly.index[-1]:
        band_weekly = pd.concat([band_weekly, weekly.iloc[[-1]]])
    band_series = [
        {"date": dt.strftime("%Y-%m-%d"), "close": safe_float(r["Close"], 2)}
        for dt, r in band_weekly.iterrows()
    ]

    valuation_bands = {
        "note": "Historical price bands anchored to current trailing EPS / BVPS / Revenue-per-share.",
        "pe": build_bands(trailing_eps, "Trailing P/E"),
        "pb": build_bands(bvps, "Price / Book"),
        "ps": build_bands(revenue_per_share, "Price / Sales"),
        "series": band_series,
    }

    stage_dict = {
        "stage": stage_label,
        "stage_number": stage_num,
        "sub_stage": sub_stage,
        "ma_period_primary": "30-week",
        "price": price,
        "ma30w": ma30w,
        "ma30w_pct_diff": ma30w_diff,
        "ma30w_slope_4w_pct": ma30w_slope_4w,
        "ma50d": ma50d,
        "ma50d_pct_diff": pct_diff(price, ma50d),
        "ma200d": ma200d,
        "ma200d_pct_diff": pct_diff(price, ma200d),
        "rsi14": rsi14,
        "cross_status": cross["status"],
        "cross_since": cross["since"],
        "fifty_two_week_high": hi52,
        "fifty_two_week_low": lo52,
        "pct_from_52w_high": pct_diff(price, hi52),
        "pct_from_52w_low": pct_diff(price, lo52),
        "rs_3m_vs_nifty_pct": rs_3m,
        "rs_6m_vs_nifty_pct": rs_6m,
        "rs_12m_vs_nifty_pct": rs_12m,
        "volume_ratio_20w": vol_ratio,
        "breakout_level": hi52,
        "support_level": ma30w if (ma30w and price and price > ma30w) else ma200d,
        "reasoning": reasoning,
    }
    return stage_dict, series, valuation_bands


def compute_dividends(
    t: yf.Ticker,
    annual_income: list[dict[str, Any]],
    current_yield: float | None,
    current_payout: float | None,
    price: float | None = None,
) -> dict[str, Any]:
    try:
        divs = t.dividends
    except Exception:
        divs = pd.Series(dtype=float)

    if divs is None or divs.empty:
        return {
            "has_dividends": False,
            "current_yield_pct": current_yield,
            "payout_ratio_pct": current_payout,
            "streak_years": 0,
            "cagr_3y_pct": None,
            "cagr_5y_pct": None,
            "latest_hike_pct": None,
            "status_label": "No Dividend",
            "annual_dps": [],
        }

    s = divs.copy()
    if s.index.tz is not None:
        s.index = s.index.tz_localize(None)
    by_year = s.groupby(s.index.year).sum()

    # True trailing-12-month yield (includes special dividends): TTM cash DPS / current price
    cutoff = pd.Timestamp.now() - pd.Timedelta(days=365)
    ttm_dps = float(s[s.index >= cutoff].sum())
    if price and price > 0:
        current_yield = round(ttm_dps / price * 100.0, 2)

    # Keep up to 10 most recent complete-or-current years
    eps_by_year: dict[int, float] = {}
    for row in annual_income:
        if row.get("diluted_eps") and row["diluted_eps"] > 0:
            yr = int(row["period"][:4])
            eps_by_year[yr] = float(row["diluted_eps"])

    years = sorted([int(y) for y in by_year.index])[-10:]
    annual_dps: list[dict[str, Any]] = []
    for y in years:
        dps = safe_float(by_year.loc[y], 2) or 0.0
        eps = eps_by_year.get(y)
        payout = round((dps / eps) * 100.0, 1) if (eps and eps > 0 and dps >= 0) else None
        annual_dps.append({"year": y, "dps": dps, "payout_pct": payout})

    # Compute streak: consecutive calendar years with positive dividend paid (no missing year gap)
    streak = 0
    for i in range(len(annual_dps) - 1, -1, -1):
        if annual_dps[i]["dps"] > 0:
            if i == len(annual_dps) - 1 or annual_dps[i]["year"] == annual_dps[i + 1]["year"] - 1:
                streak += 1
            else:
                break
        else:
            break

    def cagr(years_back: int) -> float | None:
        # Compare last completed/latest year with years_back earlier
        valid = [r for r in annual_dps if r["dps"] > 0]
        if len(valid) <= years_back:
            return None
        end = valid[-1]["dps"]
        start = valid[-1 - years_back]["dps"]
        if start <= 0 or end <= 0:
            return None
        return round(((end / start) ** (1.0 / years_back) - 1.0) * 100.0, 1)

    latest_hike = None
    if len(annual_dps) >= 2 and annual_dps[-2]["dps"] > 0:
        latest_hike = round(((annual_dps[-1]["dps"] - annual_dps[-2]["dps"]) / annual_dps[-2]["dps"]) * 100.0, 1)

    # A streak only counts if the company is still paying (latest payout in current or previous calendar year)
    paying_now = annual_dps[-1]["dps"] > 0 and annual_dps[-1]["year"] >= datetime.now().year - 1
    if not paying_now:
        streak = 0

    cagr_3y = cagr(3)
    cagr_5y = cagr(5)
    if streak >= 5 and (cagr_5y or 0) > 2:
        status_label = "Dividend Grower"
    elif (current_yield or 0) >= 2.5:
        status_label = "Income Payer"
    elif not paying_now:
        status_label = "No Recent Dividend"
    elif annual_dps[-1]["dps"] > 0:
        status_label = "Consistent Payer"
    else:
        status_label = "Irregular"

    return {
        "has_dividends": paying_now,
        "current_yield_pct": current_yield,
        "payout_ratio_pct": current_payout,
        "streak_years": streak,
        "cagr_3y_pct": cagr_3y,
        "cagr_5y_pct": cagr_5y,
        "latest_hike_pct": latest_hike,
        "status_label": status_label,
        "annual_dps": annual_dps,
    }


def extract_officers(info: dict[str, Any]) -> list[dict[str, Any]]:
    raw = info.get("companyOfficers") or []
    out: list[dict[str, Any]] = []
    for o in raw[:8]:
        name = o.get("name")
        title = o.get("title")
        if not name or not title:
            continue
        pay_raw = o.get("totalPay")
        pay_cr = round(float(pay_raw) / 1e7, 2) if isinstance(pay_raw, (int, float)) and pay_raw > 0 else None
        out.append({
            "name": str(name).strip(),
            "title": str(title).strip(),
            "age": safe_int(o.get("age")),
            "total_pay_cr": pay_cr,
        })
    return out


def compute_lifecycle_stage(
    info: dict[str, Any],
    annual_income: list[dict[str, Any]],
    annual_cashflow: list[dict[str, Any]],
    is_financial: bool,
) -> dict[str, Any]:
    rev_growth_yoy = pct(info.get("revenueGrowth"))
    earn_growth_yoy = pct(info.get("earningsGrowth"))
    op_margin = pct(info.get("operatingMargins"))
    profit_margin = pct(info.get("profitMargins"))
    div_yield = normalize_div_yield(info.get("dividendYield"))
    payout = pct(info.get("payoutRatio"))
    fcf = safe_float(info.get("freeCashflow"), 0)

    rev_cagr: float | None = None
    revs = [r["revenue"] for r in annual_income if r.get("revenue") is not None and r["revenue"] > 0]
    if len(revs) >= 2:
        try:
            rev_cagr = round(((revs[-1] / revs[0]) ** (1.0 / (len(revs) - 1)) - 1.0) * 100.0, 2)
        except Exception:
            rev_cagr = None

    growth_signal = rev_cagr if rev_cagr is not None else rev_growth_yoy
    latest_ni = annual_income[-1].get("net_income") if annual_income else None
    profitable = (profit_margin is not None and profit_margin > 0) or (latest_ni is not None and latest_ni > 0)

    margin_expanding = False
    if len(annual_income) >= 2:
        r0, r1 = annual_income[0], annual_income[-1]
        if r0.get("revenue") and r1.get("revenue") and r0.get("net_income") is not None and r1.get("net_income") is not None:
            margin_expanding = ((r1["net_income"] / r1["revenue"]) - (r0["net_income"] / r0["revenue"])) * 100.0 > 1.0

    positive_fcf = (fcf is not None and fcf > 0) or (
        annual_cashflow and (annual_cashflow[-1].get("free_cash_flow") or 0) > 0
    )

    reasoning: list[str] = []
    if growth_signal is not None and growth_signal < 0 and (earn_growth_yoy is not None and earn_growth_yoy < -5):
        stage = "Decline"
        phase_number = 5
        reasoning.append(f"Revenue trend ({growth_signal:+.1f}%) and earnings growth ({earn_growth_yoy:+.1f}% YoY) are contracting.")
    elif not profitable and (growth_signal is not None and growth_signal >= 18 or positive_fcf):
        stage = "Hyper Growth"
        phase_number = 2
        reasoning.append(f"Rapid top-line expansion ({growth_signal if growth_signal is not None else 'N/A'}%) while net profit is temporarily compressed or scaling.")
    elif not profitable:
        stage = "Startup"
        phase_number = 1
        reasoning.append("Company is currently unprofitable on a trailing/latest-year basis.")
    elif growth_signal is not None and growth_signal >= 22 and not is_financial:
        stage = "Hyper Growth"
        phase_number = 2
        reasoning.append(f"High revenue growth ({growth_signal:+.1f}%) well above mature blue-chip averages.")
    elif (
        (payout is not None and payout >= 30)
        or (div_yield is not None and div_yield >= 1.8)
    ) and (growth_signal is None or growth_signal < 14):
        stage = "Capital Return"
        phase_number = 4
        if div_yield is not None:
            reasoning.append(f"Mature dividend profile (~{div_yield:.2f}% yield) with steady growth ({growth_signal if growth_signal is not None else 'N/A'}%).")
        if payout is not None:
            reasoning.append(f"Payout ratio sits near ~{payout:.1f}% of earnings.")
    elif (growth_signal is not None and growth_signal >= 12) or margin_expanding:
        stage = "Operating Leverage"
        phase_number = 3
        if growth_signal is not None:
            reasoning.append(f"Healthy compounding growth ({growth_signal:+.1f}%) with positive profitability.")
        if margin_expanding:
            reasoning.append("Net margins expanded across the multi-year filing window.")
        if positive_fcf and not is_financial:
            reasoning.append("Generating positive free cash flow.")
    else:
        stage = "Capital Return"
        phase_number = 4
        reasoning.append(f"Mature, profitable franchise (growth {growth_signal if growth_signal is not None else 'N/A'}%, net margin {profit_margin if profit_margin is not None else 'N/A'}%).")

    focus_map = {
        "Startup": ["Cash runway", "Product-market fit", "Unit economics"],
        "Hyper Growth": ["Revenue growth", "Gross margin", "Path to breakeven"],
        "Operating Leverage": ["Operating/net margin expansion", "FCF conversion", "ROIC / ROE"],
        "Capital Return": ["FCF yield", "Dividend & buyback durability", "P/E or P/B vs. ROE"],
        "Decline": ["Balance sheet survival", "Turnaround catalysts", "Asset liquidation / yield"],
    }

    return {
        "stage": stage,
        "phase_number": phase_number,
        "recommended_focus": focus_map[stage],
        "metrics_used": {
            "revenue_cagr_pct": rev_cagr,
            "revenue_growth_yoy_pct": rev_growth_yoy,
            "earnings_growth_yoy_pct": earn_growth_yoy,
            "operating_margin_pct": op_margin,
            "profit_margin_pct": profit_margin,
            "dividend_yield_pct": div_yield,
            "payout_ratio_pct": payout,
            "is_financial": is_financial,
            "positive_fcf": None if is_financial else positive_fcf,
            "margin_expanding": margin_expanding,
        },
        "reasoning": reasoning,
    }


def build_pros_and_cons(
    market: dict[str, Any],
    health: dict[str, Any],
    weinstein: dict[str, Any],
    lifecycle: dict[str, Any],
    is_financial: bool,
) -> dict[str, list[str]]:
    pros: list[str] = []
    cons: list[str] = []

    roe = health.get("roe_pct")
    rev_g = health.get("revenue_growth_yoy_pct")
    earn_g = health.get("earnings_growth_yoy_pct")
    pm = health.get("profit_margin_pct")
    de = health.get("debt_to_equity")
    fcf = health.get("free_cashflow_cr")
    pe = market.get("trailing_pe")
    pb = market.get("price_to_book")
    dy = market.get("dividend_yield_pct")
    upside = pct_diff(market.get("analyst_target_mean"), market.get("current_price"))
    st_num = weinstein.get("stage_number")
    rs6 = weinstein.get("rs_6m_vs_nifty_pct")
    rs12 = weinstein.get("rs_12m_vs_nifty_pct")
    p52_hi = weinstein.get("pct_from_52w_high")

    if roe is not None and roe >= 15:
        pros.append(f"Strong return on equity (ROE {roe:.1f}%).")
    if not is_financial and rev_g is not None and rev_g >= 12:
        pros.append(f"Healthy top-line momentum (+{rev_g:.1f}% YoY revenue growth).")
    elif is_financial and rev_g is not None and 10 <= rev_g <= 40:
        pros.append(f"Healthy top-line momentum (+{rev_g:.1f}% YoY total income growth).")
    if earn_g is not None and earn_g >= 15:
        pros.append(f"Strong earnings growth (+{earn_g:.1f}% YoY).")
    if pm is not None and pm >= 18:
        pros.append(f"High net profitability ({pm:.1f}% TTM net margin).")
    if not is_financial and fcf is not None and fcf > 0:
        pros.append(f"Positive trailing free cash flow (₹{fcf:,.0f} Cr).")
    if not is_financial and de is not None and de < 35:
        pros.append(f"Low leverage (Debt/Equity {de:.1f}%).")
    if dy is not None and dy >= 2.0:
        pros.append(f"Meaningful dividend yield ({dy:.2f}%).")
    if st_num == 2:
        pros.append(f"Constructive technical trend ({weinstein['stage']}; {weinstein['ma30w_pct_diff']:+.1f}% vs. 30-wk MA).")
    if rs6 is not None and rs6 >= 5:
        pros.append(f"Outperforming Nifty 500 over 6M ({rs6:+.1f}% relative).")
    if upside is not None and upside >= 12:
        pros.append(f"Analyst consensus mean target implies {upside:+.1f}% upside.")

    if roe is not None and roe < 10:
        cons.append(f"Muted capital efficiency (ROE {roe:.1f}%).")
    if rev_g is not None and rev_g < 5:
        cons.append(f"Sluggish revenue growth ({rev_g:+.1f}% YoY).")
    if earn_g is not None and earn_g < 0:
        cons.append(f"Contracting earnings ({earn_g:+.1f}% YoY).")
    if pe is not None and pe >= 45:
        cons.append(f"Rich trailing valuation ({pe:.1f}x P/E) leaves less margin of safety.")
    if is_financial and pb is not None and pb >= 3.5:
        cons.append(f"Elevated bank/financial valuation ({pb:.2f}x P/B).")
    if not is_financial and de is not None and de > 120:
        cons.append(f"High leverage (Debt/Equity {de:.1f}%).")
    if not is_financial and fcf is not None and fcf < 0:
        cons.append(f"Negative trailing free cash flow (₹{fcf:,.0f} Cr).")
    if pm is not None and 0 <= pm < 7:
        cons.append(f"Thin TTM net profit margin ({pm:.1f}%).")
    if st_num == 4:
        cons.append(f"Weak technical structure ({weinstein['stage']}; {weinstein['ma30w_pct_diff']:+.1f}% vs. 30-wk MA).")
    if st_num == 3:
        cons.append("Price action shows Stage 3 topping/consolidation around the 30-week MA.")
    if rs6 is not None and rs6 <= -5:
        cons.append(f"Lagging Nifty 500 over 6M ({rs6:+.1f}% relative).")
    if rs12 is not None and rs12 <= -8:
        cons.append(f"Trailed Nifty 500 over 12M ({rs12:+.1f}% relative).")
    if p52_hi is not None and p52_hi <= -12:
        cons.append(f"Trading {abs(p52_hi):.1f}% below its 52-week high (overhead supply).")
    if upside is not None and upside < -3:
        cons.append(f"Trading above analyst consensus mean target ({upside:+.1f}%).")

    if not pros:
        pros.append(f"Established Nifty 500 constituent currently in {lifecycle['stage']} lifecycle stage.")
    if not cons:
        cons.append("No major quantitative red flags triggered; review qualitative filings & governance manually.")

    return {"pros": pros[:5], "cons": cons[:5]}


def fetch_with_retry(fn, attempts: int = 3, base_delay: float = 1.0):
    last_exc = None
    for attempt in range(attempts):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if attempt < attempts - 1:
                time.sleep(base_delay * (2 ** attempt))
    if last_exc:
        raise last_exc
    return None


def fetch_yahoo_v8_quote(yf_sym: str, timeout: int = 8) -> dict[str, Any] | None:
    """Fetch authoritative post-close/live NSE quote directly from Yahoo v8 Chart metadata (never lags like 5y EOD cache)."""
    encoded = urllib.parse.quote(yf_sym, safe="")
    hosts = ("query1.finance.yahoo.com", "query2.finance.yahoo.com")
    for attempt in range(2):
        host = hosts[attempt % len(hosts)]
        url = f"https://{host}/v8/finance/chart/{encoded}?range=5d&interval=1d"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            res_list = (payload.get("chart") or {}).get("result") or []
            if not res_list:
                continue
            res = res_list[0]
            meta = res.get("meta") or {}
            px = safe_float(meta.get("regularMarketPrice"), 2)
            ts = meta.get("regularMarketTime")
            if px is None or px <= 0 or not ts:
                continue
            ist_date = datetime.fromtimestamp(int(ts), IST).date()
            hi = safe_float(meta.get("regularMarketDayHigh"), 2)
            lo = safe_float(meta.get("regularMarketDayLow"), 2)
            vol_raw = meta.get("regularMarketVolume")
            vol = int(vol_raw) if isinstance(vol_raw, (int, float)) and math.isfinite(vol_raw) and vol_raw >= 0 else 0
            # Extract today's open if available in the 5d quote array
            open_px = px
            quotes = ((res.get("indicators") or {}).get("quote") or [{}])[0]
            opens = quotes.get("open") or []
            for ov in reversed(opens):
                fv = safe_float(ov, 2)
                if fv is not None and fv > 0:
                    open_px = fv
                    break
            return {
                "date": ist_date,
                "price": px,
                "open": open_px,
                "high": max(hi or px, px),
                "low": min(lo or px, px),
                "volume": vol,
            }
        except Exception:
            if attempt == 0:
                time.sleep(0.25)
    return None


def overlay_live_quote_on_df(df: pd.DataFrame, quote: dict[str, Any] | None) -> pd.DataFrame:
    """Ensure daily OHLCV DataFrame includes the exact latest NSE closing bar from Yahoo v8 metadata."""
    if df is None or df.empty or "Close" not in df.columns:
        return pd.DataFrame()
    clean = df.dropna(subset=["Close"]).copy()
    clean = clean[~clean.index.duplicated(keep="last")].sort_index()
    if clean.empty or not quote:
        return clean

    q_date: dt.date = quote["date"]
    q_px: float = quote["price"]
    q_open: float = quote["open"]
    q_hi: float = quote["high"]
    q_lo: float = quote["low"]
    q_vol: int = quote["volume"]

    last_ts = clean.index[-1]
    last_date = last_ts.date()

    if q_date > last_date:
        tz = getattr(clean.index, "tz", None)
        new_idx = pd.Timestamp(q_date, tz=tz) if tz is not None else pd.Timestamp(q_date)
        row: dict[str, Any] = {}
        for col in clean.columns:
            if col == "Open":
                row[col] = q_open
            elif col == "High":
                row[col] = q_hi
            elif col == "Low":
                row[col] = q_lo
            elif col == "Close":
                row[col] = q_px
            elif col == "Adj Close":
                row[col] = q_px
            elif col == "Volume":
                row[col] = q_vol
            else:
                row[col] = 0.0
        clean.loc[new_idx] = row
        clean = clean.sort_index()
    elif q_date == last_date:
        clean.loc[last_ts, "Close"] = q_px
        if "Adj Close" in clean.columns:
            clean.loc[last_ts, "Adj Close"] = q_px
        if "High" in clean.columns:
            cur_hi = safe_float(clean.loc[last_ts, "High"], 2) or q_hi
            clean.loc[last_ts, "High"] = max(cur_hi, q_hi, q_px)
        if "Low" in clean.columns:
            cur_lo = safe_float(clean.loc[last_ts, "Low"], 2) or q_lo
            clean.loc[last_ts, "Low"] = min(cur_lo, q_lo, q_px)
        if "Volume" in clean.columns and q_vol > 0:
            cur_vol = safe_float(clean.loc[last_ts, "Volume"], 0) or 0
            clean.loc[last_ts, "Volume"] = max(int(cur_vol), q_vol)

    return clean


def fetch_live_quotes_parallel(symbols: list[str], max_workers: int = 12) -> dict[str, dict[str, Any]]:
    """Fetch exact latest NSE closing prices for all symbols concurrently in ~10s."""
    quotes: dict[str, dict[str, Any]] = {}
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        fut_map = {pool.submit(fetch_yahoo_v8_quote, f"{sym}.NS"): sym for sym in symbols}
        for fut in as_completed(fut_map):
            sym = fut_map[fut]
            try:
                q = fut.result()
                if q:
                    quotes[sym] = q
            except Exception:
                pass
    return quotes


def fetch_benchmark_history(ticker: str, label: str) -> pd.DataFrame:
    for attempt in range(4):
        try:
            df = yf.Ticker(ticker).history(period="5y", interval="1d", auto_adjust=False)
            if df is not None and not df.empty and "Close" in df.columns and not df["Close"].dropna().empty:
                df = df.dropna(subset=["Close"])
                df = df[~df.index.duplicated(keep="last")].sort_index()
                live_q = fetch_yahoo_v8_quote(ticker)
                if live_q:
                    df = overlay_live_quote_on_df(df, live_q)
                return df
        except Exception as exc:
            print(f"  [warn] {label} ({ticker}) attempt {attempt + 1}/4 failed: {exc}")
        time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {label} ({ticker}) 5y history after retries.")


def build_nifty500_lookup(n500_df: pd.DataFrame | None) -> tuple[list[dt.date], list[float]]:
    if n500_df is None or n500_df.empty:
        return [], []
    s = n500_df["Close"].dropna()
    if s.index.tz is not None:
        s.index = s.index.tz_localize(None)
    dates = [ts.date() for ts in s.index]
    values = [round(float(v), 2) for v in s.values]
    return dates, values


def apply_nifty500_close(
    bars: list[dict[str, Any]],
    n500_dates: list[dt.date],
    n500_values: list[float],
    max_days: int = 7,
) -> None:
    if not bars or not n500_dates:
        return
    for b in bars:
        date_str = b.get("date")
        if not date_str:
            continue
        try:
            bd = dt.date.fromisoformat(date_str[:10])
        except ValueError:
            continue
        i = bisect.bisect_right(n500_dates, bd) - 1
        if i >= 0 and (bd - n500_dates[i]).days <= max_days:
            b["nifty500_close"] = n500_values[i]


def recompute_rs_vs_nifty500(
    weinstein: dict[str, Any] | None,
    bars: list[dict[str, Any]] | None,
) -> None:
    """Align 3M / 6M / 12M relative returns with the exact Nifty 500 chart windows (13 / 26 / 52 bars)."""
    if not weinstein or not bars:
        return
    valid = [b for b in bars if b.get("close") is not None and b["close"] > 0]
    if len(valid) < 2:
        return

    def calc_rel(count: int) -> float | None:
        if len(valid) < count:
            return None
        sl = valid[-count:]
        b0 = next((b for b in sl if (b.get("nifty500_close") or b.get("nifty_close"))), None)
        b1 = sl[-1]
        if not b0:
            return None
        n0 = b0.get("nifty500_close") or b0.get("nifty_close")
        n1 = b1.get("nifty500_close") or b1.get("nifty_close")
        if not n0 or not n1 or n0 <= 0 or b0["close"] <= 0:
            return None
        s_ret = ((b1["close"] - b0["close"]) / b0["close"]) * 100.0
        n_ret = ((n1 - n0) / n0) * 100.0
        return round(s_ret - n_ret, 2)

    rs3 = calc_rel(13)
    rs6 = calc_rel(26)
    rs12 = calc_rel(52)
    if rs3 is not None:
        weinstein["rs_3m_vs_nifty_pct"] = rs3
    if rs6 is not None:
        weinstein["rs_6m_vs_nifty_pct"] = rs6
        rel_word = "outperforming" if rs6 > 2 else ("underperforming" if rs6 < -2 else "in line with")
        new_line = f"6M relative return is {rs6:+.1f}% vs. Nifty 500 ({rel_word})."
        reasons = weinstein.get("reasoning")
        if isinstance(reasons, list):
            replaced = False
            for idx, r in enumerate(reasons):
                if "6M relative return" in r:
                    reasons[idx] = new_line
                    replaced = True
                    break
            if not replaced:
                reasons.append(new_line)
    if rs12 is not None:
        weinstein["rs_12m_vs_nifty_pct"] = rs12


def save_nifty500_benchmark(n500_dates: list[dt.date], n500_values: list[float]) -> None:
    if not n500_dates:
        return
    bench_data = {
        "symbol": "^CRSLDX",
        "name": "NIFTY 500",
        "interval": "1d",
        "count": len(n500_dates),
        "last_date": n500_dates[-1].isoformat(),
        "last_close": n500_values[-1],
        "bars": [{"date": d.isoformat(), "close": v} for d, v in zip(n500_dates, n500_values)],
    }
    BENCHMARK_500_PATH.write_text(json.dumps(bench_data, indent=2), encoding="utf-8")


def _clean_statement_rows(rows: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    if not rows:
        return []
    by_period: dict[str, dict[str, Any]] = {}
    for r in rows:
        p = r.get("period")
        if p:
            by_period[str(p)] = r
    return [by_period[p] for p in sorted(by_period.keys())]


def merge_with_previous(data: dict[str, Any], prev_data: dict[str, Any] | None) -> dict[str, Any]:
    """Guarantee a refresh never downgrades valid cached data with empty/stale Yahoo responses."""
    px = (data.get("market") or {}).get("current_price")
    if px is None or px <= 0:
        raise RuntimeError("Missing or non-positive current_price from Yahoo Finance")

    # Always normalize statement chronology & uniqueness
    fin = data.setdefault("financials", {})
    for key in ("annual_income_cr", "annual_balance_cr", "annual_cashflow_cr", "quarterly_income_cr"):
        fin[key] = _clean_statement_rows(fin.get(key))

    if not prev_data:
        return data

    # Preserve ownership (fetched separately via fetch_ownership.py)
    if "ownership" not in data and prev_data.get("ownership"):
        data["ownership"] = prev_data["ownership"]

    # Preserve business_summary & officers if Yahoo returned empty
    if not (data["meta"].get("business_summary") or "").strip() and prev_data.get("meta", {}).get("business_summary"):
        data["meta"]["business_summary"] = prev_data["meta"]["business_summary"]
    if not data.get("officers") and prev_data.get("officers"):
        data["officers"] = prev_data["officers"]

    # Preserve non-empty / fresher financial statements (e.g. Screener.in patches)
    prev_fin = prev_data.get("financials") or {}
    for key in ("annual_income_cr", "annual_balance_cr", "annual_cashflow_cr", "quarterly_income_cr"):
        curr_rows = fin.get(key) or []
        prev_rows = _clean_statement_rows(prev_fin.get(key))
        if not prev_rows:
            continue
        if not curr_rows:
            fin[key] = prev_rows
        elif prev_rows[-1]["period"] > curr_rows[-1]["period"]:
            fin[key] = prev_rows
        elif prev_rows[-1]["period"] == curr_rows[-1]["period"] and len(prev_rows) > len(curr_rows):
            fin[key] = prev_rows

    # Preserve dividends history if Yahoo returned empty
    if not (data.get("dividends") or {}).get("annual_dps") and (prev_data.get("dividends") or {}).get("annual_dps"):
        data["dividends"] = prev_data["dividends"]

    # Preserve nifty500_close bars if not yet populated
    prev_n500 = {
        b["date"]: b["nifty500_close"]
        for b in prev_data.get("price_history_weekly", [])
        if b.get("date") and b.get("nifty500_close") is not None
    }
    if prev_n500:
        for b in data.get("price_history_weekly", []):
            if b.get("nifty500_close") is None and b.get("date") in prev_n500:
                b["nifty500_close"] = prev_n500[b["date"]]

    return data


def _extract_ticker_df(batch_df: pd.DataFrame | None, yf_sym: str, batch_size: int) -> pd.DataFrame:
    if batch_df is None or batch_df.empty:
        return pd.DataFrame()
    if isinstance(batch_df.columns, pd.MultiIndex):
        if yf_sym in batch_df.columns.get_level_values(0):
            sub = batch_df[yf_sym].copy()
        elif yf_sym in batch_df.columns.get_level_values(-1):
            sub = batch_df.xs(yf_sym, axis=1, level=-1).copy()
        else:
            return pd.DataFrame()
    elif batch_size == 1:
        sub = batch_df.copy()
    else:
        return pd.DataFrame()
    if "Close" not in sub.columns:
        return pd.DataFrame()
    sub = sub.dropna(subset=["Close"])
    if sub.empty:
        return pd.DataFrame()
    return sub[~sub.index.duplicated(keep="last")].sort_index()


def download_prices_batched(symbols: list[str], batch_size: int = 50) -> dict[str, pd.DataFrame]:
    """Fast, rate-limit-friendly 5y daily OHLCV downloader using Yahoo's Chart API in batches."""
    results: dict[str, pd.DataFrame] = {}
    missing: list[str] = []

    total_batches = (len(symbols) + batch_size - 1) // batch_size
    for b_idx in range(0, len(symbols), batch_size):
        chunk = symbols[b_idx : b_idx + batch_size]
        yf_syms = [f"{s}.NS" for s in chunk]
        batch_num = b_idx // batch_size + 1
        print(f"[Batch {batch_num}/{total_batches}] Downloading {len(chunk)} tickers (5y daily)...")
        batch_df = None
        for attempt in range(3):
            try:
                batch_df = yf.download(
                    tickers=yf_syms if len(yf_syms) > 1 else yf_syms[0],
                    period="5y",
                    interval="1d",
                    auto_adjust=False,
                    group_by="ticker",
                    threads=True,
                    progress=False,
                )
                if batch_df is not None and not batch_df.empty:
                    break
            except Exception as exc:
                print(f"  [warn] Batch {batch_num} attempt {attempt + 1}/3 error: {exc}")
            time.sleep(1.5 * (attempt + 1))

        for sym, yf_sym in zip(chunk, yf_syms):
            sub = _extract_ticker_df(batch_df, yf_sym, len(chunk))
            if not sub.empty and safe_float(sub["Close"].iloc[-1], 2) not in (None, 0):
                results[sym] = sub
            else:
                missing.append(sym)

        if b_idx + batch_size < len(symbols):
            time.sleep(0.4)

    # Individual retry pass for any ticker missed in batch download
    if missing:
        print(f"Retrying {len(missing)} missed ticker(s) individually...")
        for sym in missing:
            for attempt in range(3):
                try:
                    df = yf.Ticker(f"{sym}.NS").history(period="5y", interval="1d", auto_adjust=False)
                    if df is not None and not df.empty and "Close" in df.columns:
                        df = df.dropna(subset=["Close"])
                        if not df.empty and safe_float(df["Close"].iloc[-1], 2) not in (None, 0):
                            results[sym] = df[~df.index.duplicated(keep="last")].sort_index()
                            break
                except Exception:
                    pass
                time.sleep(0.8 * (attempt + 1))

    # Live NSE closing-quote overlay pass (guarantees today's 3:30 PM IST close even if 5y EOD cache lags)
    print(f"Overlaying live NSE closing quotes for {len(symbols)} stocks...")
    live_quotes = fetch_live_quotes_parallel(symbols, max_workers=12)
    overlaid = 0
    for sym, sub in list(results.items()):
        q = live_quotes.get(sym)
        if q:
            before_dt = sub.index[-1].date() if not sub.empty else None
            updated_sub = overlay_live_quote_on_df(sub, q)
            if not updated_sub.empty:
                results[sym] = updated_sub
                if before_dt != updated_sub.index[-1].date():
                    overlaid += 1
    print(f"Live quote overlay ready: {len(live_quotes)}/{len(symbols)} quotes fetched ({overlaid} newer bars appended).")

    return results


def update_stock_prices_only(
    prev_data: dict[str, Any],
    daily_5y: pd.DataFrame,
    nifty_5y_close: pd.Series,
    n500_dates: list[dt.date],
    n500_values: list[float],
) -> dict[str, Any]:
    """Update closing prices, price-derived ratios, technicals, and weekly bars without re-scraping fundamentals."""
    d = json.loads(json.dumps(prev_data))
    close_s = daily_5y["Close"].dropna().astype(float)
    if close_s.empty:
        raise RuntimeError("Empty close series")

    new_price = safe_float(close_s.iloc[-1], 2)
    if new_price is None or new_price <= 0:
        raise RuntimeError(f"Invalid closing price: {new_price}")
    prev_close = safe_float(close_s.iloc[-2], 2) if len(close_s) >= 2 else new_price

    market = d["market"]
    health = d["health"]
    dividends = d.get("dividends") or {}
    is_financial = bool(d["meta"].get("is_financial"))

    old_price = safe_float(market.get("current_price"), 4)
    old_ev = safe_float(market.get("enterprise_value_cr"), 4)
    old_ev_ebitda = safe_float(market.get("ev_to_ebitda"), 4)
    old_div_yield = safe_float(market.get("dividend_yield_pct"), 4)

    market["current_price"] = new_price
    market["previous_close"] = prev_close

    # Recompute price-derived valuation ratios cleanly
    shares_cr = safe_float(market.get("shares_outstanding_cr"), 4)
    if shares_cr and shares_cr > 0:
        market["market_cap_cr"] = round(shares_cr * new_price, 2)
    elif market.get("market_cap_cr") and old_price and old_price > 0:
        market["market_cap_cr"] = round(market["market_cap_cr"] * (new_price / old_price), 2)

    mcap = market.get("market_cap_cr")
    ttm_rev = health.get("revenue_ttm_cr")

    if not is_financial and mcap is not None:
        debt = health.get("total_debt_cr")
        cash = health.get("total_cash_cr")
        if debt is not None and cash is not None:
            market["enterprise_value_cr"] = round(mcap + debt - cash, 2)

    new_ev = market.get("enterprise_value_cr")
    trailing_eps = safe_float(market.get("trailing_eps"), 4)
    forward_eps = safe_float(market.get("forward_eps"), 4)
    bvps = safe_float(market.get("book_value_per_share"), 4)

    if trailing_eps and trailing_eps > 0:
        market["trailing_pe"] = round(new_price / trailing_eps, 2)
    if forward_eps and forward_eps > 0:
        market["forward_pe"] = round(new_price / forward_eps, 2)
    if bvps and bvps > 0:
        market["price_to_book"] = round(new_price / bvps, 2)
    if mcap and ttm_rev and ttm_rev > 0:
        market["price_to_sales"] = round(mcap / ttm_rev, 2)
    if new_ev and ttm_rev and ttm_rev > 0:
        market["ev_to_revenue"] = round(new_ev / ttm_rev, 2)
    if old_ev_ebitda and old_ev and old_ev > 0 and new_ev and new_ev > 0:
        market["ev_to_ebitda"] = round(old_ev_ebitda * (new_ev / old_ev), 2)
    if old_div_yield is not None and old_div_yield > 0 and old_price and old_price > 0:
        scaled_yield = round(old_div_yield * (old_price / new_price), 2)
        market["dividend_yield_pct"] = scaled_yield
        if dividends:
            dividends["current_yield_pct"] = scaled_yield
        lc_metrics = (d.get("stage_analysis") or {}).get("lifecycle", {}).get("metrics_used")
        if isinstance(lc_metrics, dict):
            lc_metrics["dividend_yield_pct"] = scaled_yield

    rev_per_share = (ttm_rev / shares_cr) if (ttm_rev and shares_cr and shares_cr > 0) else None
    weinstein, price_history_weekly, valuation_bands = compute_technicals_and_weekly(
        daily_5y, nifty_5y_close, trailing_eps, bvps, rev_per_share
    )

    if price_history_weekly:
        apply_nifty500_close(price_history_weekly, n500_dates, n500_values)
        recompute_rs_vs_nifty500(weinstein, price_history_weekly)
        d["price_history_weekly"] = price_history_weekly
        d["stage_analysis"]["weinstein"] = weinstein
        d["valuation_bands"] = valuation_bands
        market["fifty_two_week_high"] = weinstein.get("fifty_two_week_high") or market.get("fifty_two_week_high")
        market["fifty_two_week_low"] = weinstein.get("fifty_two_week_low") or market.get("fifty_two_week_low")
        market["pct_from_52w_high"] = weinstein.get("pct_from_52w_high")
        market["pct_from_52w_low"] = weinstein.get("pct_from_52w_low")
    else:
        # Recently listed stock (< 60 daily bars): still update 52W range from available bars
        hi = safe_float(daily_5y["High"].max(), 2) if "High" in daily_5y.columns else new_price
        lo = safe_float(daily_5y["Low"].min(), 2) if "Low" in daily_5y.columns else new_price
        market["fifty_two_week_high"] = max(hi or new_price, new_price)
        market["fifty_two_week_low"] = min(lo or new_price, new_price)
        market["pct_from_52w_high"] = pct_diff(new_price, market["fifty_two_week_high"])
        market["pct_from_52w_low"] = pct_diff(new_price, market["fifty_two_week_low"])
        if d.get("stage_analysis", {}).get("weinstein"):
            d["stage_analysis"]["weinstein"]["price"] = new_price
            d["stage_analysis"]["weinstein"]["fifty_two_week_high"] = market["fifty_two_week_high"]
            d["stage_analysis"]["weinstein"]["fifty_two_week_low"] = market["fifty_two_week_low"]
            d["stage_analysis"]["weinstein"]["pct_from_52w_high"] = market["pct_from_52w_high"]
            d["stage_analysis"]["weinstein"]["pct_from_52w_low"] = market["pct_from_52w_low"]

    lifecycle = d["stage_analysis"]["lifecycle"]
    d["pros_and_cons"] = build_pros_and_cons(market, health, d["stage_analysis"]["weinstein"], lifecycle, is_financial)

    # Keep current-year YTD bar in annual_returns live at every daily close
    last_dt = str(close_s.index[-1])[:10] if len(close_s) else datetime.now(IST).strftime("%Y-%m-%d")
    d["meta"]["price_as_of"] = last_dt
    ar = d.get("annual_returns")
    if isinstance(ar, dict) and ar.get("years") and new_price and new_price > 0:
        cur_yr = int(last_dt[:4]) if len(last_dt) >= 4 and last_dt[:4].isdigit() else ar.get("cur_year")
        prev_close_yr = ar.get("prev_year_close")
        # Roll over cleanly when a new calendar year begins
        if cur_yr and ar.get("cur_year") and cur_yr > ar["cur_year"]:
            prev_close_yr = old_price or new_price
            ar["prev_year_close"] = round(prev_close_yr, 4)
            ar["cur_year"] = cur_yr
            for yrow in ar["years"]:
                yrow.pop("ytd", None)
        if prev_close_yr and prev_close_yr > 0 and cur_yr:
            ytd_pct = round(((new_price / prev_close_yr) - 1.0) * 100.0, 2)
            years_list = ar["years"]
            if years_list and years_list[-1].get("year") == cur_yr:
                years_list[-1]["pct"] = ytd_pct
                years_list[-1]["ytd"] = True
            else:
                years_list.append({"year": cur_yr, "pct": ytd_pct, "ytd": True})
                ar["years"] = years_list[-10:]
            ar["as_of"] = last_dt

    d["meta"]["fetched_at"] = datetime.now(timezone.utc).isoformat()
    return d


def build_summary_row(data: dict[str, Any]) -> dict[str, Any]:
    sym = data["meta"]["symbol"]
    m = data["market"]
    h = data["health"]
    lc = data["stage_analysis"]["lifecycle"]
    ws = data["stage_analysis"]["weinstein"]
    dv = data["dividends"]
    return {
        "symbol": sym,
        "company_name": data["meta"]["company_name"],
        "nse_industry": data["meta"]["nse_industry"],
        "is_financial": data["meta"]["is_financial"],
        "universe": data["meta"].get("universe"),
        "current_price": m["current_price"],
        "market_cap_cr": m["market_cap_cr"],
        "trailing_pe": m["trailing_pe"],
        "price_to_book": m["price_to_book"],
        "dividend_yield_pct": m["dividend_yield_pct"],
        "dividend_streak": dv["streak_years"],
        "dividend_status": dv["status_label"],
        "roe_pct": h["roe_pct"],
        "revenue_growth_yoy_pct": h["revenue_growth_yoy_pct"],
        "profit_margin_pct": h["profit_margin_pct"],
        "lifecycle_stage": lc["stage"],
        "phase_number": lc["phase_number"],
        "weinstein_stage": ws["stage"],
        "weinstein_stage_number": ws["stage_number"],
        "ma30w_pct_diff": ws["ma30w_pct_diff"],
        "rsi14": ws["rsi14"],
        "rs_6m_vs_nifty_pct": ws["rs_6m_vs_nifty_pct"],
        "pct_from_52w_high": ws["pct_from_52w_high"],
        "annual_years": len(data["financials"]["annual_income_cr"]),
        "weekly_bars": len(data["price_history_weekly"]),
        "file": f"nifty50/{sym}.json",
    }


def fetch_stock(row: dict[str, str], nifty_5y_close: pd.Series) -> dict[str, Any]:
    symbol = row["Symbol"].strip()
    yf_sym = f"{symbol}.NS"
    t = yf.Ticker(yf_sym)

    try:
        info = fetch_with_retry(lambda: t.info or {}, attempts=3, base_delay=1.0) or {}
    except Exception:
        info = {}

    try:
        daily_5y = fetch_with_retry(
            lambda: t.history(period="5y", interval="1d", auto_adjust=False),
            attempts=3,
            base_delay=1.0,
        )
        if daily_5y is None:
            daily_5y = pd.DataFrame()
    except Exception:
        daily_5y = pd.DataFrame()

    try:
        inc_a = t.financials
    except Exception:
        inc_a = None
    try:
        bs_a = t.balance_sheet
    except Exception:
        bs_a = None
    try:
        cf_a = t.cashflow
    except Exception:
        cf_a = None
    try:
        inc_q = t.quarterly_financials
    except Exception:
        inc_q = None

    inc_map = {
        "revenue": ["Total Revenue", "Operating Revenue"],
        "gross_profit": ["Gross Profit"],
        "operating_income": ["Operating Income", "EBIT"],
        "ebitda": ["EBITDA", "Normalized EBITDA"],
        "net_income": ["Net Income", "Net Income Common Stockholders"],
        "diluted_eps": ["Diluted EPS"],
        "interest_expense": ["Interest Expense", "Interest Expense Non Operating"],
        "tax_provision": ["Tax Provision"],
        "depreciation": ["Reconciled Depreciation", "Depreciation And Amortization In Income Statement"],
        "salaries_wages": ["Salaries And Wages"],
        "insurance_claims": ["Insurance And Claims"],
        "other_ga": ["Other Gand A"],
        "occupancy_equip": ["Occupancy And Equipment"],
        "minority_interests": ["Minority Interests"],
    }
    bs_map = {
        "total_assets": ["Total Assets"],
        "total_liabilities": ["Total Liabilities Net Minority Interest", "Total Liabilities"],
        "total_equity": ["Stockholders Equity", "Total Equity Gross Minority Interest", "Common Stock Equity"],
        "total_debt": ["Total Debt"],
        "cash_and_equivalents": ["Cash And Cash Equivalents", "Cash Cash Equivalents And Short Term Investments"],
    }
    cf_map = {
        "operating_cash_flow": ["Operating Cash Flow", "Total Cash From Operating Activities"],
        "capex": ["Capital Expenditure"],
        "free_cash_flow": ["Free Cash Flow"],
        "dividends_paid": ["Common Stock Dividend Paid", "Cash Dividends Paid"],
        "stock_repurchases": ["Repurchase Of Capital Stock", "Common Stock Payments"],
    }

    # ---- Reporting-currency guard (Yahoo reports some filers, e.g. Infosys / HCLTech, in USD) ----
    fin_ccy = (info.get("financialCurrency") or "INR").upper()
    fx = fx_to_inr(fin_ccy)
    info_fx = fx  # info.* monetary fields (totalRevenue, cash, debt, cashflow) are in the financial currency
    stmt_fx = 1.0
    if fin_ccy != "INR":
        _rev_row = extract_row(inc_a, inc_map["revenue"])
        _stmt_rev = None
        if _rev_row is not None and not _rev_row.dropna().empty:
            _stmt_rev = float(_rev_row.dropna().iloc[0])
        _info_rev = safe_float(info.get("totalRevenue"), 0)
        # Same magnitude as info.totalRevenue => statements are in the foreign currency too; otherwise already INR
        if _stmt_rev and _info_rev and 0.4 < _stmt_rev / _info_rev < 2.5:
            stmt_fx = fx

    def stmt_to_cr(rows: list[dict[str, Any]], skip_keys: set[str]) -> list[dict[str, Any]]:
        out = []
        for r in rows:
            nr = {"period": r["period"]}
            for k, v in r.items():
                if k == "period":
                    continue
                if v is None:
                    nr[k] = None
                elif k in skip_keys:
                    nr[k] = round(v * stmt_fx, 2) if stmt_fx != 1.0 else v
                else:
                    nr[k] = to_crore(v * stmt_fx)
            out.append(nr)
        return out

    annual_income_cr = stmt_to_cr(extract_statement(inc_a, inc_map, 5), {"diluted_eps"})
    annual_balance_cr = stmt_to_cr(extract_statement(bs_a, bs_map, 5), set())
    annual_cashflow_cr = stmt_to_cr(extract_statement(cf_a, cf_map, 5), set())
    quarterly_income_cr = stmt_to_cr(extract_statement(inc_q, inc_map, 5), {"diluted_eps"})

    trailing_eps = safe_float(info.get("trailingEps"), 2)
    bvps = safe_float(info.get("bookValue"), 2)
    rev_per_share = safe_float(info.get("revenuePerShare"), 2)
    if rev_per_share is not None:
        rev_per_share = round(rev_per_share * info_fx, 2)

    weinstein, price_history_weekly, valuation_bands = compute_technicals_and_weekly(
        daily_5y, nifty_5y_close, trailing_eps, bvps, rev_per_share
    )

    sector = info.get("sector") or ""
    industry = info.get("industry") or row.get("Industry", "")
    is_financial = (
        row.get("Industry", "").strip().lower() == "financial services"
        or "financial" in sector.lower()
        or "bank" in industry.lower()
        or "insurance" in industry.lower()
    )

    div_yield = normalize_div_yield(info.get("dividendYield"))
    payout = pct(info.get("payoutRatio"))
    px_for_yield = safe_float(info.get("currentPrice") or info.get("regularMarketPrice") or weinstein.get("price"), 2)
    dividends = compute_dividends(t, annual_income_cr, div_yield, payout, px_for_yield)
    div_yield = dividends.get("current_yield_pct") if dividends.get("current_yield_pct") is not None else div_yield
    officers = extract_officers(info)

    current_price = safe_float(
        info.get("currentPrice")
        or info.get("regularMarketPrice")
        or weinstein.get("price")
        or (daily_5y["Close"].dropna().iloc[-1] if (daily_5y is not None and not daily_5y.empty and "Close" in daily_5y.columns and not daily_5y["Close"].dropna().empty) else None),
        2,
    )
    market = {
        "current_price": current_price,
        "previous_close": safe_float(info.get("previousClose"), 2),
        "market_cap_cr": to_crore(safe_float(info.get("marketCap"), 0)),
        "enterprise_value_cr": to_crore(safe_float(info.get("enterpriseValue"), 0)),
        "shares_outstanding_cr": round(info["sharesOutstanding"] / 1e7, 2) if info.get("sharesOutstanding") else None,
        "fifty_two_week_high": weinstein.get("fifty_two_week_high") or safe_float(info.get("fiftyTwoWeekHigh"), 2),
        "fifty_two_week_low": weinstein.get("fifty_two_week_low") or safe_float(info.get("fiftyTwoWeekLow"), 2),
        "pct_from_52w_high": weinstein.get("pct_from_52w_high"),
        "pct_from_52w_low": weinstein.get("pct_from_52w_low"),
        "beta": safe_float(info.get("beta"), 2),
        "trailing_pe": safe_float(info.get("trailingPE"), 2),
        "forward_pe": safe_float(info.get("forwardPE"), 2),
        "price_to_book": safe_float(info.get("priceToBook"), 2),
        "price_to_sales": safe_float(info.get("priceToSalesTrailing12Months"), 2),
        "ev_to_ebitda": safe_float(info.get("enterpriseToEbitda"), 2),
        "ev_to_revenue": safe_float(info.get("enterpriseToRevenue"), 2),
        "dividend_yield_pct": div_yield,
        "payout_ratio_pct": payout,
        "trailing_eps": trailing_eps,
        "forward_eps": safe_float(info.get("forwardEps"), 2),
        "book_value_per_share": bvps,
        "analyst_target_mean": safe_float(info.get("targetMeanPrice"), 2),
        "analyst_target_high": safe_float(info.get("targetHighPrice"), 2),
        "analyst_target_low": safe_float(info.get("targetLowPrice"), 2),
        "analyst_recommendation": info.get("recommendationKey"),
        "analyst_count": safe_int(info.get("numberOfAnalystOpinions")),
    }

    health = {
        "revenue_ttm_cr": to_crore((safe_float(info.get("totalRevenue"), 0) or 0) * info_fx or None),
        "revenue_growth_yoy_pct": pct(info.get("revenueGrowth")),
        "earnings_growth_yoy_pct": pct(info.get("earningsGrowth")),
        "gross_margin_pct": None if is_financial else pct(info.get("grossMargins")),
        "ebitda_margin_pct": None if is_financial else pct(info.get("ebitdaMargins")),
        "operating_margin_pct": pct(info.get("operatingMargins")),
        "profit_margin_pct": pct(info.get("profitMargins")),
        "roe_pct": pct(info.get("returnOnEquity")),
        "roa_pct": pct(info.get("returnOnAssets")),
        "total_cash_cr": to_crore((safe_float(info.get("totalCash"), 0) or 0) * info_fx or None),
        "total_debt_cr": to_crore((safe_float(info.get("totalDebt"), 0) or 0) * info_fx or None),
        "debt_to_equity": None if is_financial else safe_float(info.get("debtToEquity"), 2),
        "current_ratio": None if is_financial else safe_float(info.get("currentRatio"), 2),
        "quick_ratio": None if is_financial else safe_float(info.get("quickRatio"), 2),
        "free_cashflow_cr": None if is_financial else to_crore((safe_float(info.get("freeCashflow"), 0) or 0) * info_fx or None),
        "operating_cashflow_cr": None if is_financial else to_crore((safe_float(info.get("operatingCashflow"), 0) or 0) * info_fx or None),
    }

    _q4 = [r.get("revenue") for r in quarterly_income_cr[-4:]]
    if len(_q4) == 4 and all(x is not None for x in _q4):
        health["revenue_ttm_cr"] = round(sum(_q4), 2)
    _ttm = health.get("revenue_ttm_cr")
    _mcap = market.get("market_cap_cr")
    if _ttm and _ttm > 0 and _mcap:
        market["price_to_sales"] = round(_mcap / _ttm, 2)
    if fin_ccy != "INR":
        _debt, _cash = health.get("total_debt_cr"), health.get("total_cash_cr")
        if _mcap and _debt is not None and _cash is not None:
            market["enterprise_value_cr"] = round(_mcap + _debt - _cash, 2)
            if _ttm and _ttm > 0:
                market["ev_to_revenue"] = round(market["enterprise_value_cr"] / _ttm, 2)
            _ebitda = safe_float(info.get("ebitda"), 0)
            market["ev_to_ebitda"] = (
                round(market["enterprise_value_cr"] / ((_ebitda * info_fx) / 1e7), 2) if _ebitda and _ebitda > 0 else None
            )

    if len(annual_income_cr) >= 2:
        _prev, _curr = annual_income_cr[-2], annual_income_cr[-1]
        if _prev.get("revenue") and _curr.get("revenue") and _prev["revenue"] > 0:
            health["revenue_growth_yoy_pct"] = round((_curr["revenue"] / _prev["revenue"] - 1.0) * 100.0, 1)
        if _prev.get("net_income") and _curr.get("net_income") is not None and _prev["net_income"] > 0:
            health["earnings_growth_yoy_pct"] = round((_curr["net_income"] / _prev["net_income"] - 1.0) * 100.0, 1)

    lifecycle = compute_lifecycle_stage(info, annual_income_cr, annual_cashflow_cr, is_financial)
    pros_and_cons = build_pros_and_cons(market, health, weinstein, lifecycle, is_financial)

    return {
        "meta": {
            "symbol": symbol,
            "yahoo_ticker": yf_sym,
            "company_name": row["Company Name"].strip(),
            "nse_industry": row["Industry"].strip(),
            "series": row["Series"].strip(),
            "isin": row["ISIN Code"].strip(),
            "sector": sector or row["Industry"].strip(),
            "industry": industry,
            "is_financial": is_financial,
            "currency": info.get("currency") or "INR",
            "units": "INR Crore (except per-share ratios & prices)",
            "website": info.get("website"),
            "employees": safe_int(info.get("fullTimeEmployees")),
            "business_summary": info.get("longBusinessSummary"),
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "universe": row.get("_universe") or "NIFTY50",
            "financial_currency": fin_ccy,
            "fx_to_inr_applied": round(stmt_fx, 4) if stmt_fx != 1.0 else None,
            "source": "Yahoo Finance (yfinance) + NSE Indices official Nifty 50 / Nifty Next 50 lists",
        },
        "market": market,
        "health": health,
        "stage_analysis": {
            "lifecycle": lifecycle,
            "weinstein": weinstein,
        },
        "pros_and_cons": pros_and_cons,
        "valuation_bands": valuation_bands,
        "dividends": dividends,
        "officers": officers,
        "financials": {
            "annual_income_cr": annual_income_cr,
            "annual_balance_cr": annual_balance_cr,
            "annual_cashflow_cr": annual_cashflow_cr,
            "quarterly_income_cr": quarterly_income_cr,
        },
        "price_history_weekly": price_history_weekly,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--symbols", nargs="*", help="Optional subset of NSE symbols")
    parser.add_argument("--skip-existing", action="store_true", help="Skip symbols that already have JSON files")
    parser.add_argument("--prices-only", action="store_true", help="Fast daily mode: batch-update closing prices, ratios & technicals while preserving fundamentals")
    parser.add_argument("--batch-size", type=int, default=50, help="Batch size for --prices-only downloads")
    parser.add_argument("--delay", type=float, default=0.35)
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    constituents: list[dict[str, str]] = []
    seen_syms: set[str] = set()
    for csv_path, universe in CSV_SOURCES:
        if not csv_path.exists():
            continue
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                sym_u = (r.get("Symbol") or "").upper().strip()
                if not sym_u or sym_u in seen_syms:
                    continue
                seen_syms.add(sym_u)
                r["_universe"] = universe
                constituents.append(r)

    if args.symbols:
        wanted = {s.upper().strip() for s in args.symbols}
        constituents = [r for r in constituents if r["Symbol"].upper().strip() in wanted]
    elif args.skip_existing:
        constituents = [
            r for r in constituents
            if not (OUT_DIR / f"{r['Symbol'].strip()}.json").exists()
        ]

    print("Fetching Nifty 50 benchmark (^NSEI) 5y daily history...")
    nifty_5y = fetch_benchmark_history("^NSEI", "Nifty 50")
    nifty_5y_close = nifty_5y["Close"]

    print("Fetching Nifty 500 benchmark (^CRSLDX) 5y daily history...")
    n500_dates: list[dt.date] = []
    n500_values: list[float] = []
    try:
        n500_df = fetch_benchmark_history("^CRSLDX", "Nifty 500")
        n500_dates, n500_values = build_nifty500_lookup(n500_df)
        save_nifty500_benchmark(n500_dates, n500_values)
        print(f"Saved Nifty 500 benchmark ({len(n500_dates)} bars, last={n500_dates[-1]} @ {n500_values[-1]})")
    except Exception as exc:
        print(f"  [warn] Could not refresh ^CRSLDX benchmark ({exc}); preserving existing nifty500_close bars.")

    updated_count = 0
    preserved_count = 0
    errors: list[tuple[str, str]] = []

    if args.prices_only:
        all_syms = [r["Symbol"].strip() for r in constituents]
        price_map = download_prices_batched(all_syms, batch_size=args.batch_size)
        date_counts: Counter[str] = Counter()
        unchanged_count = 0
        for i, row in enumerate(constituents, start=1):
            sym = row["Symbol"].strip()
            out_path = OUT_DIR / f"{sym}.json"
            prev_data = None
            if out_path.exists():
                try:
                    prev_data = json.loads(out_path.read_text(encoding="utf-8"))
                except Exception:
                    prev_data = None

            try:
                if prev_data and sym in price_map:
                    df_sym = price_map[sym]
                    close_s = df_sym["Close"].dropna()
                    latest_dt = str(close_s.index[-1])[:10] if not close_s.empty else ""
                    latest_px = safe_float(close_s.iloc[-1], 2) if not close_s.empty else None
                    prev_px = safe_float((prev_data.get("market") or {}).get("current_price"), 2)
                    prev_as_of = (prev_data.get("meta") or {}).get("price_as_of")
                    date_counts[latest_dt or "unknown"] += 1

                    # Skip rewriting unchanged snapshots (e.g. market holidays or duplicate catch-up run)
                    if (
                        prev_as_of
                        and latest_dt == prev_as_of
                        and latest_px is not None
                        and prev_px is not None
                        and abs(latest_px - prev_px) < 0.005
                    ):
                        unchanged_count += 1
                        updated_count += 1
                        continue

                    data = update_stock_prices_only(prev_data, df_sym, nifty_5y_close, n500_dates, n500_values)
                    out_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
                    updated_count += 1
                elif not prev_data:
                    # Brand-new ticker not yet on disk: fall back to full fetch
                    data = fetch_stock(row, nifty_5y_close)
                    data = merge_with_previous(data, None)
                    apply_nifty500_close(data.get("price_history_weekly", []), n500_dates, n500_values)
                    out_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
                    updated_count += 1
                else:
                    preserved_count += 1
                    errors.append((sym, "No fresh price bars returned; kept previous snapshot"))
                    print(f"[{i:03d}/{len(constituents):03d}] {sym:<11} SKIP (kept previous valid snapshot)")
            except Exception as exc:
                preserved_count += 1
                errors.append((sym, str(exc)))
                print(f"[{i:03d}/{len(constituents):03d}] {sym:<11} ERROR (kept previous snapshot): {exc}")
        print(
            f"Prices-only pass complete: {updated_count} up-to-date "
            f"({updated_count - unchanged_count} changed, {unchanged_count} unchanged), "
            f"{preserved_count} preserved from cache."
        )
        print(f"Latest closing dates across Nifty 500: {dict(date_counts.most_common(5))}")
    else:
        for i, row in enumerate(constituents, start=1):
            sym = row["Symbol"].strip()
            out_path = OUT_DIR / f"{sym}.json"
            prev_data = None
            if out_path.exists():
                try:
                    prev_data = json.loads(out_path.read_text(encoding="utf-8"))
                except Exception:
                    prev_data = None

            try:
                data = fetch_stock(row, nifty_5y_close)
                data = merge_with_previous(data, prev_data)
                apply_nifty500_close(data.get("price_history_weekly", []), n500_dates, n500_values)
                recompute_rs_vs_nifty500(data.get("stage_analysis", {}).get("weinstein"), data.get("price_history_weekly", []))
                data["pros_and_cons"] = build_pros_and_cons(
                    data["market"],
                    data["health"],
                    data["stage_analysis"]["weinstein"],
                    data["stage_analysis"]["lifecycle"],
                    bool(data["meta"].get("is_financial")),
                )
                out_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
                updated_count += 1

                m = data["market"]
                lc = data["stage_analysis"]["lifecycle"]
                ws = data["stage_analysis"]["weinstein"]
                dv = data["dividends"]
                print(
                    f"[{i:03d}/{len(constituents):03d}] {sym:<11} "
                    f"Px={m['current_price']} | P{lc['phase_number']} {lc['stage']:<18} | "
                    f"WS{ws['stage_number']} RSI={ws['rsi14']} | DivYrs={len(dv['annual_dps'])} Off={len(data['officers'])}"
                )
            except Exception as exc:
                preserved_count += 1
                errors.append((sym, str(exc)))
                print(f"[{i:03d}/{len(constituents):03d}] {sym:<11} ERROR (kept previous snapshot): {exc}")

            if args.delay > 0 and i < len(constituents):
                time.sleep(args.delay)

    # Always rebuild index from ALL valid JSON files on disk so no stock is ever dropped
    summary_rows: list[dict[str, Any]] = []
    for fp in sorted(OUT_DIR.glob("*.json")):
        try:
            doc = json.loads(fp.read_text(encoding="utf-8"))
            if (doc.get("market") or {}).get("current_price"):
                summary_rows.append(build_summary_row(doc))
        except Exception as exc:
            print(f"  [warn] Skipping unreadable {fp.name} during index rebuild: {exc}")

    if summary_rows:
        summary_rows.sort(key=lambda r: (r["market_cap_cr"] or 0), reverse=True)
        nifty_clean_close = nifty_5y_close.dropna()
        index_payload = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "benchmark": "^NSEI",
            "nifty_last_close": safe_float(nifty_clean_close.iloc[-1], 2) if not nifty_clean_close.empty else None,
            "nifty_last_date": nifty_clean_close.index[-1].strftime("%Y-%m-%d") if not nifty_clean_close.empty else None,
            "count": len(summary_rows),
            "errors": [{"symbol": s, "error": e} for s, e in errors],
            "stocks": summary_rows,
        }
        # Only rewrite index if stock prices or benchmark close actually changed
        write_index = True
        if args.prices_only and INDEX_PATH.exists():
            try:
                old_idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
                old_px_map = {r["symbol"]: r.get("current_price") for r in old_idx.get("stocks", [])}
                new_px_map = {r["symbol"]: r.get("current_price") for r in summary_rows}
                if (
                    old_px_map == new_px_map
                    and old_idx.get("nifty_last_close") == index_payload["nifty_last_close"]
                    and old_idx.get("nifty_last_date") == index_payload["nifty_last_date"]
                ):
                    write_index = False
            except Exception:
                write_index = True
        if write_index:
            INDEX_PATH.write_text(json.dumps(index_payload, indent=2, ensure_ascii=False), encoding="utf-8")
            print(f"\nSaved enriched index: {INDEX_PATH} ({len(summary_rows)} stocks, {updated_count} up-to-date, {len(errors)} skipped)")
        else:
            print(f"\nIndex already up-to-date for {index_payload['nifty_last_date']} (no changes to write).")

    # Fail loudly only if a systemic outage prevented >15% of requested stocks from updating
    if constituents and updated_count < max(1, int(len(constituents) * 0.85)):
        raise SystemExit(
            f"Too many failures: only {updated_count}/{len(constituents)} stocks updated. Aborting publish."
        )


if __name__ == "__main__":
    main()
