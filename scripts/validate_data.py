"""Validation gate for the Nifty 100 snapshots. Exit code 1 on any hard failure."""
from __future__ import annotations

import glob
import json
import os
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "nifty50")

hard: list[str] = []
soft: list[str] = []
stats = Counter()

files = sorted(glob.glob(os.path.join(DATA, "*.json")))
latest_q = Counter()
latest_fy = Counter()
rows = []
for p in files:
    d = json.load(open(p, encoding="utf-8"))
    rows.append(d)
    q = d["financials"].get("quarterly_income_cr") or []
    a = d["financials"].get("annual_income_cr") or []
    if q:
        latest_q[q[-1]["period"]] += 1
    if a:
        latest_fy[a[-1]["period"]] += 1

for d in rows:
    sym = d["meta"]["symbol"]
    m, h, dv, fin = d["market"], d["health"], d.get("dividends") or {}, d["financials"]
    px = m.get("current_price")
    stats["stocks"] += 1

    if not px or px <= 0:
        hard.append(f"{sym}: missing price")
        continue
    if d["meta"].get("universe") not in ("NIFTY50", "NIFTYNEXT50", "NIFTY500"):
        hard.append(f"{sym}: universe tag missing")

    # Chronology / duplicates
    for key in ("annual_income_cr", "annual_balance_cr", "annual_cashflow_cr", "quarterly_income_cr"):
        per = [r.get("period") for r in fin.get(key) or []]
        if len(per) != len(set(per)):
            hard.append(f"{sym}: duplicate periods in {key}")
        if per != sorted(per):
            hard.append(f"{sym}: {key} not chronological")

    # 52-week single source of truth (soft warning when live close crosses lagged Yahoo 52W bounds)
    hi, lo = m.get("fifty_two_week_high"), m.get("fifty_two_week_low")
    if hi and lo:
        if not (lo * 0.99 <= px <= hi * 1.01):
            soft.append(f"{sym}: price {px} outside 52W [{lo},{hi}]")
        dd = (px / hi - 1) * 100
        w = d["stage_analysis"]["weinstein"].get("pct_from_52w_high")
        if w is not None and abs(w - dd) > 0.6:
            soft.append(f"{sym}: weinstein pct_from_52w_high {w} vs {dd:.1f}")
    else:
        soft.append(f"{sym}: no 52W range")

    # Dividend yield vs TTM (negative is hard error; >15% special dividends/REITs are soft warnings)
    dy = m.get("dividend_yield_pct")
    if dy is not None and dy < 0:
        hard.append(f"{sym}: negative dividend yield {dy}")
    elif dy is not None and dy > 15:
        soft.append(f"{sym}: high/special dividend yield {dy}%")
    if dv.get("has_dividends") and dy is not None and dv.get("annual_dps"):
        last = dv["annual_dps"][-1]["dps"]
        if last > 0 and abs(dy - last / px * 100) > 2.5:
            soft.append(f"{sym}: yield {dy}% vs latest-year DPS {last} ({last / px * 100:.2f}%)")

    # Streak sanity: consecutive calendar years
    dps = dv.get("annual_dps") or []
    n = 0
    for i in range(len(dps) - 1, -1, -1):
        if dps[i]["dps"] > 0 and (i == len(dps) - 1 or dps[i]["year"] == dps[i + 1]["year"] - 1):
            n += 1
        else:
            break
    from datetime import datetime
    if not dps or dps[-1]["dps"] <= 0 or dps[-1]["year"] < datetime.now().year - 1:
        n = 0
    if n != (dv.get("streak_years") or 0):
        soft.append(f"{sym}: streak {dv.get('streak_years')} != recomputed {n}")

    # Annual growth & TTM sanity (soft warnings on hyper-growth/demergers/Screener patches)
    a = fin.get("annual_income_cr") or []
    if len(a) >= 2 and a[-2].get("revenue") and a[-1].get("revenue") and a[-2]["revenue"] > 0:
        g = round((a[-1]["revenue"] / a[-2]["revenue"] - 1) * 100, 1)
        if h.get("revenue_growth_yoy_pct") is None or abs(h["revenue_growth_yoy_pct"] - g) > 0.15:
            soft.append(f"{sym}: revenue growth {h.get('revenue_growth_yoy_pct')} != FY/FY-1 {g}")
        if abs(g) > 80:
            soft.append(f"{sym}: revenue growth {g}% (check merger / demerger / listing basis)")
        ttm = h.get("revenue_ttm_cr")
        if ttm and a[-1]["revenue"] and not (0.33 < ttm / a[-1]["revenue"] < 3):
            soft.append(f"{sym}: revenue_ttm {ttm} vs annual {a[-1]['revenue']} (unit/basis mismatch)")
    else:
        soft.append(f"{sym}: <2 annual income rows (recent listing?)")

    # Valuation sanity
    pe, pb = m.get("trailing_pe"), m.get("price_to_book")
    if pe is not None and (pe <= 0 or pe > 500):
        soft.append(f"{sym}: trailing PE {pe}")
    if pb is not None and (pb <= 0 or pb > 100):
        soft.append(f"{sym}: P/B {pb}")
    mc = m.get("market_cap_cr")
    sh = m.get("shares_outstanding_cr")
    if mc and sh and abs(mc / (sh * px) - 1) > 0.35:
        soft.append(f"{sym}: market cap {mc} vs shares*price {sh * px:.0f}")

    # Description must end on a complete sentence
    s = (d["meta"].get("business_summary") or "").strip()
    if not s:
        soft.append(f"{sym}: no business summary")
    elif s[-1] not in ".!?\"')":
        soft.append(f"{sym}: source summary ends mid-sentence: ...{s[-40:]!r}")

    # Staleness vs consensus
    q = fin.get("quarterly_income_cr") or []
    if q and q[-1]["period"] < "2026-06-30":
        soft.append(f"{sym}: stale latest quarter {q[-1]['period']}")

print(f"Stocks validated : {stats['stocks']}")
print(f"Latest quarters  : {dict(latest_q.most_common(4))}")
print(f"Latest FY        : {dict(latest_fy.most_common(4))}")
print(f"HARD failures    : {len(hard)}")
for x in hard:
    print("  [HARD]", x)
print(f"Soft warnings    : {len(soft)}")
for x in soft:
    print("  [soft]", x)
sys.exit(1 if hard else 0)
