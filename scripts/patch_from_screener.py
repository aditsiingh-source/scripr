"""
Screener.in fallback patcher for Nifty 50 JSON snapshots.

Yahoo Finance (yfinance) occasionally lags on quarterly results or annual
cash-flow statements for specific NSE tickers (e.g. HDFCBANK quarterly income
stuck in 2025, NESTLEIND annual cash flow stuck at FY25).

This script scans all files in data/nifty50/*.json, detects any ticker whose
latest quarterly_income_cr or annual_cashflow_cr lags the peer median latest
period (or has fewer than 4 quarters), fetches the consolidated (fallback:
standalone) statement table from Screener.in, and patches missing/stale rows.
"""

from __future__ import annotations

import calendar
import glob
import json
import re
import time
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "nifty50"
WEB_DATA_DIR = ROOT / "web" / "data" / "nifty50"

MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}


def parse_period_header(label: str) -> str | None:
    """Convert 'Sep 2026' or 'Mar 2026 (S)' -> '2026-09-30' / '2026-03-31'."""
    m = re.search(r"([A-Za-z]{3})\s+(\d{4})", label)
    if not m:
        return None
    mon = MONTH_MAP.get(m.group(1).lower())
    if not mon:
        return None
    year = int(m.group(2))
    last_day = calendar.monthrange(year, mon)[1]
    return f"{year:04d}-{mon:02d}-{last_day:02d}"


def parse_num(text: str) -> float | None:
    clean = re.sub(r"[,%\s]", "", text or "")
    if not clean or clean in {"-", "—", "N/A"}:
        return None
    try:
        return round(float(clean), 2)
    except ValueError:
        return None


def fetch_screener_html(symbol: str) -> str | None:
    for suffix in ("consolidated/", ""):
        url = f"https://www.screener.in/company/{symbol}/{suffix}"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                if resp.status == 200:
                    html = resp.read().decode("utf-8", errors="ignore")
                    if 'id="quarters"' in html:
                        return html
        except Exception as exc:
            print(f"  [warn] {url} -> {exc}")
    return None


def parse_table(html: str, section_id: str) -> tuple[list[str], dict[str, list[float | None]]]:
    m = re.search(rf'<section id="{section_id}".*?</section>', html, re.S)
    if not m:
        return [], {}
    sec = m.group(0)
    raw_headers = [
        re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", th)).strip()
        for th in re.findall(r"<th[^>]*>(.*?)</th>", sec, re.S)
    ]
    # Drop the leading blank label header if present
    headers = [h for h in raw_headers if h]
    rows: dict[str, list[float | None]] = {}
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", sec, re.S):
        tds = [
            re.sub(r"&nbsp;", " ", re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", td))).strip()
            for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
        ]
        if len(tds) < 2:
            continue
        key = re.sub(r"\s*\+$", "", tds[0]).strip().lower()
        vals = [parse_num(v) for v in tds[1:]]
        if len(vals) == len(headers):
            rows[key] = vals
    return headers, rows


def pick_row(rows: dict[str, list[float | None]], *candidates: str) -> list[float | None] | None:
    for c in candidates:
        if c in rows:
            return rows[c]
    for c in candidates:
        for k, v in rows.items():
            if k.startswith(c):
                return v
    return None


def main() -> None:
    files = sorted(glob.glob(str(DATA_DIR / "*.json")))
    if not files:
        print("No data files found in", DATA_DIR)
        return

    # Determine freshest consensus quarter & annual cash-flow period across all 50 stocks
    q_dates: Counter[str] = Counter()
    cf_dates: Counter[str] = Counter()
    docs: dict[str, dict[str, Any]] = {}
    for fp in files:
        with open(fp, encoding="utf-8") as f:
            d = json.load(f)
        sym = d["meta"]["symbol"]
        docs[sym] = d
        fin = d.get("financials", {})
        qi = fin.get("quarterly_income_cr", [])
        cf = fin.get("annual_cashflow_cr", [])
        if qi:
            q_dates[qi[-1]["period"]] += 1
        if cf:
            cf_dates[cf[-1]["period"]] += 1

    target_q = q_dates.most_common(1)[0][0] if q_dates else ""
    target_cf = cf_dates.most_common(1)[0][0] if cf_dates else ""
    print(f"Target latest quarter: {target_q} | Target latest annual cashflow: {target_cf}")

    patched = 0
    for sym, d in sorted(docs.items()):
        fin = d.setdefault("financials", {})
        qi = fin.get("quarterly_income_cr", [])
        cf = fin.get("annual_cashflow_cr", [])

        need_q = (not qi) or (len(qi) < 4) or (qi[-1]["period"] < target_q)
        need_cf = (not cf) or (cf[-1]["period"] < target_cf)
        if not need_q and not need_cf:
            continue

        print(f"Patching {sym} (need_q={need_q} [{qi[-1]['period'] if qi else None}], need_cf={need_cf} [{cf[-1]['period'] if cf else None}])...")
        html = fetch_screener_html(sym)
        if not html:
            print(f"  [skip] Could not fetch Screener.in for {sym}")
            continue

        changed = False

        if need_q:
            headers, rows = parse_table(html, "quarters")
            rev_row = pick_row(rows, "revenue", "sales")
            op_row = pick_row(rows, "operating profit", "financing profit")
            np_row = pick_row(rows, "net profit")
            eps_row = pick_row(rows, "eps in rs", "eps")
            if headers and rev_row and np_row:
                parsed_q: list[dict[str, Any]] = []
                for idx, h in enumerate(headers):
                    period = parse_period_header(h)
                    if not period:
                        continue
                    rev = rev_row[idx] if idx < len(rev_row) else None
                    prof = np_row[idx] if idx < len(np_row) else None
                    if rev is None and prof is None:
                        continue
                    op_val = op_row[idx] if (op_row and idx < len(op_row)) else None
                    eps_val = eps_row[idx] if (eps_row and idx < len(eps_row)) else None
                    parsed_q.append({
                        "period": period,
                        "revenue": rev,
                        "gross_profit": None,
                        "operating_income": op_val,
                        "ebitda": op_val,
                        "net_income": prof,
                        "diluted_eps": eps_val,
                    })
                parsed_q = sorted(parsed_q, key=lambda r: r["period"])[-5:]
                if parsed_q and ((not qi) or parsed_q[-1]["period"] > qi[-1]["period"] or len(parsed_q) > len(qi)):
                    fin["quarterly_income_cr"] = parsed_q
                    print(f"  [ok] Updated quarterly_income_cr -> {len(parsed_q)} quarters ({parsed_q[0]['period']} .. {parsed_q[-1]['period']})")
                    changed = True

        if need_cf:
            headers, rows = parse_table(html, "cash-flow")
            cfo_row = pick_row(rows, "cash from operating activity")
            fcf_row = pick_row(rows, "free cash flow")
            if headers and cfo_row:
                existing_periods = {r["period"] for r in cf}
                added = 0
                for idx, h in enumerate(headers):
                    period = parse_period_header(h)
                    if not period or period in existing_periods:
                        continue
                    if cf and period <= cf[-1]["period"]:
                        continue
                    cfo = cfo_row[idx] if idx < len(cfo_row) else None
                    fcf = fcf_row[idx] if (fcf_row and idx < len(fcf_row)) else None
                    if cfo is None and fcf is None:
                        continue
                    capex = round(fcf - cfo, 2) if (fcf is not None and cfo is not None) else None
                    cf.append({
                        "period": period,
                        "operating_cash_flow": cfo,
                        "capex": capex,
                        "free_cash_flow": fcf,
                        "dividends_paid": None,
                        "stock_repurchases": None,
                    })
                    added += 1
                if added > 0:
                    cf.sort(key=lambda r: r["period"])
                    fin["annual_cashflow_cr"] = cf[-5:]
                    print(f"  [ok] Added {added} annual_cashflow_cr row(s) -> latest {fin['annual_cashflow_cr'][-1]['period']}")
                    changed = True

        if changed:
            out_path = DATA_DIR / f"{sym}.json"
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(d, f, indent=2, ensure_ascii=False)
            if WEB_DATA_DIR.exists():
                with open(WEB_DATA_DIR / f"{sym}.json", "w", encoding="utf-8") as f:
                    json.dump(d, f, indent=2, ensure_ascii=False)
            patched += 1

        time.sleep(0.5)

    print(f"Done. Patched {patched} ticker(s) from Screener.in.")


if __name__ == "__main__":
    main()
