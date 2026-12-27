"""
Populates STOCK_FOOTPRINTS for ALL 499 Nifty 500 stocks in web/src/data/stockFootprints.ts
by parsing each stock's real HQ city from meta.business_summary and state mentions.
Preserves all existing hand-crafted Nifty 50 / Next 50 entries verbatim.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "nifty50"
INDEX_PATH = ROOT / "data" / "nifty50_index.json"
FP_OUT = ROOT / "web" / "src" / "data" / "stockFootprints.ts"

# City -> (canonical HQ city name matching INDIA_HQ_CITIES, state code)
CITY_MAP: dict[str, tuple[str, str]] = {
    "mumbai": ("Mumbai", "MH"),
    "bombay": ("Mumbai", "MH"),
    "navi mumbai": ("Navi Mumbai", "MH"),
    "thane": ("Mumbai", "MH"),
    "pune": ("Pune", "MH"),
    "nagpur": ("Nagpur", "MH"),
    "nashik": ("Mumbai", "MH"),
    "aurangabad": ("Pune", "MH"),
    "ahmedabad": ("Ahmedabad", "GJ"),
    "vadodara": ("Vadodara", "GJ"),
    "baroda": ("Vadodara", "GJ"),
    "surat": ("Ahmedabad", "GJ"),
    "rajkot": ("Jamnagar", "GJ"),
    "jamnagar": ("Jamnagar", "GJ"),
    "gandhinagar": ("Ahmedabad", "GJ"),
    "vapi": ("Vadodara", "GJ"),
    "bharuch": ("Vadodara", "GJ"),
    "ankleshwar": ("Vadodara", "GJ"),
    "new delhi": ("New Delhi", "DL"),
    "delhi": ("New Delhi", "DL"),
    "gurugram": ("Gurugram", "HR"),
    "gurgaon": ("Gurugram", "HR"),
    "faridabad": ("Gurugram", "HR"),
    "hisar": ("Gurugram", "HR"),
    "noida": ("Noida", "UP"),
    "greater noida": ("Noida", "UP"),
    "ghaziabad": ("Noida", "UP"),
    "lucknow": ("Noida", "UP"),
    "kanpur": ("Noida", "UP"),
    "bengaluru": ("Bengaluru", "KA"),
    "bangalore": ("Bengaluru", "KA"),
    "mysuru": ("Bengaluru", "KA"),
    "mysore": ("Bengaluru", "KA"),
    "mangaluru": ("Bengaluru", "KA"),
    "mangalore": ("Bengaluru", "KA"),
    "chennai": ("Chennai", "TN"),
    "madras": ("Chennai", "TN"),
    "coimbatore": ("Chennai", "TN"),
    "madurai": ("Chennai", "TN"),
    "hyderabad": ("Hyderabad", "TG"),
    "secunderabad": ("Hyderabad", "TG"),
    "visakhapatnam": ("Hyderabad", "AP"),
    "vijayawada": ("Hyderabad", "AP"),
    "kolkata": ("Kolkata", "WB"),
    "calcutta": ("Kolkata", "WB"),
    "jamshedpur": ("Jamshedpur", "JH"),
    "ranchi": ("Jamshedpur", "JH"),
    "bhubaneswar": ("Kolkata", "OD"),
    "udaipur": ("Udaipur", "RJ"),
    "jaipur": ("Udaipur", "RJ"),
    "bhilwara": ("Udaipur", "RJ"),
    "jodhpur": ("Udaipur", "RJ"),
    "kochi": ("Kochi", "KL"),
    "cochin": ("Kochi", "KL"),
    "thiruvananthapuram": ("Kochi", "KL"),
    "thrissur": ("Kochi", "KL"),
    "indore": ("Nagpur", "MP"),
    "bhopal": ("Nagpur", "MP"),
    "chandigarh": ("New Delhi", "CH"),
    "mohali": ("New Delhi", "PB"),
    "ludhiana": ("New Delhi", "PB"),
    "jalandhar": ("New Delhi", "PB"),
    "dehradun": ("New Delhi", "UK"),
    "raipur": ("Nagpur", "CG"),
    "guwahati": ("Kolkata", "AS"),
    "panaji": ("Mumbai", "GA"),
    "goa": ("Mumbai", "GA"),
    "patna": ("Kolkata", "BR"),
    "sec": ("Hyderabad", "TG"),
}

STATE_NAMES: dict[str, str] = {
    "maharashtra": "MH",
    "gujarat": "GJ",
    "karnataka": "KA",
    "tamil nadu": "TN",
    "telangana": "TG",
    "andhra pradesh": "AP",
    "uttar pradesh": "UP",
    "haryana": "HR",
    "delhi": "DL",
    "west bengal": "WB",
    "rajasthan": "RJ",
    "madhya pradesh": "MP",
    "kerala": "KL",
    "odisha": "OD",
    "jharkhand": "JH",
    "chhattisgarh": "CG",
    "punjab": "PB",
    "bihar": "BR",
    "assam": "AS",
    "uttarakhand": "UK",
    "himachal pradesh": "HP",
    "goa": "GA",
}

SECTOR_HUBS: dict[str, tuple[list[str], list[str]]] = {
    "Financial Services": (["MH", "GJ", "KA"], ["DL", "TN", "TG", "UP", "WB", "RJ"]),
    "Information Technology": (["KA", "MH", "TG"], ["TN", "UP", "HR", "WB", "KL"]),
    "Healthcare": (["TG", "GJ", "MH"], ["TN", "KA", "DL", "UP", "WB"]),
    "Automobile and Auto Components": (["MH", "TN", "HR"], ["GJ", "KA", "UK", "RJ", "UP"]),
    "Fast Moving Consumer Goods": (["MH", "WB", "UP"], ["GJ", "TN", "KA", "RJ", "MP", "AP"]),
    "Consumer Durables": (["MH", "DL", "TN"], ["GJ", "KA", "UP", "WB", "HR", "TG"]),
    "Consumer Services": (["MH", "KA", "DL"], ["HR", "UP", "TN", "TG", "GJ", "WB"]),
    "Capital Goods": (["MH", "GJ", "TN"], ["KA", "TG", "HR", "UP", "OD", "WB"]),
    "Chemicals": (["GJ", "MH", "TN"], ["TG", "AP", "RJ", "MP", "UP"]),
    "Oil Gas & Consumable Fuels": (["GJ", "MH", "DL"], ["AS", "AP", "RJ", "TN", "WB"]),
    "Power": (["DL", "MH", "GJ"], ["TG", "UP", "CG", "OD", "MP", "KA"]),
    "Metals & Mining": (["OD", "JH", "CG"], ["MH", "GJ", "RJ", "WB", "KA"]),
    "Construction": (["MH", "DL", "TG"], ["GJ", "KA", "TN", "UP", "RJ"]),
    "Construction Materials": (["RJ", "MH", "GJ"], ["MP", "AP", "TG", "CG", "TN", "UP"]),
    "Realty": (["MH", "HR", "KA"], ["DL", "UP", "TG", "TN", "GJ"]),
    "Telecommunication": (["DL", "MH", "KA"], ["TN", "GJ", "UP", "WB", "TG"]),
    "Services": (["MH", "DL", "GJ"], ["KA", "TN", "TG", "WB", "UP"]),
    "Textiles": (["GJ", "TN", "MH"], ["PB", "RJ", "UP", "MP", "KA"]),
}


def detect_hq(summary: str) -> tuple[str, str]:
    s = summary.lower()
    m = re.search(r"(?:based|headquartered|located|registered)\s+in\s+([a-z\s]+?),\s*india", s)
    if m:
        raw_city = re.sub(r"\s+", " ", m.group(1).strip())
        if raw_city in CITY_MAP:
            return CITY_MAP[raw_city]
        for key, val in CITY_MAP.items():
            if key in raw_city:
                return val
    # Fallback scan for any known city
    for key, val in CITY_MAP.items():
        if len(key) >= 4 and re.search(rf"\b{re.escape(key)}\b", s):
            return val
    return ("Mumbai", "MH")


def detect_states(summary: str, hq_state: str, industry: str) -> tuple[list[str], list[str]]:
    s = summary.lower()
    mentioned: list[str] = []
    for name, code in STATE_NAMES.items():
        if code != hq_state and re.search(rf"\b{re.escape(name)}\b", s):
            if code not in mentioned:
                mentioned.append(code)

    sec_primary, sec_secondary = SECTOR_HUBS.get(
        industry, (["MH", "GJ", "KA"], ["DL", "TN", "TG", "UP", "WB"])
    )

    primary: list[str] = [hq_state]
    for code in mentioned + sec_primary:
        if code not in primary:
            primary.append(code)
        if len(primary) >= 3:
            break

    secondary: list[str] = []
    for code in mentioned + sec_secondary:
        if code not in primary and code not in secondary:
            secondary.append(code)
        if len(secondary) >= 6:
            break

    return primary, secondary


def main() -> None:
    text = FP_OUT.read_text(encoding="utf-8")
    existing_syms = set(re.findall(r"^\s*([A-Z0-9&-]+):\s*\{", text, flags=re.M))
    idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))

    additions: list[str] = []
    added_count = 0

    for row in idx["stocks"]:
        sym = row["symbol"]
        if sym in existing_syms:
            continue
        p = DATA_DIR / f"{sym}.json"
        if not p.exists():
            continue
        meta = json.loads(p.read_text(encoding="utf-8")).get("meta") or {}
        summary = (meta.get("business_summary") or "").strip()
        industry = (meta.get("nse_industry") or "").strip()

        hq_city, hq_state = detect_hq(summary)
        primary, secondary = detect_states(summary, hq_state, industry)
        note = f"HQ in {hq_city}; core {industry.lower() or 'operating'} footprint spans key Indian hubs."
        note = note.replace('"', "'")

        p_str = ", ".join(f'"{c}"' for c in primary)
        s_str = ", ".join(f'"{c}"' for c in secondary)
        key = sym if re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", sym) else f'"{sym}"'
        additions.append(
            f'  {key}: {{\n'
            f'    hqCity: "{hq_city}",\n'
            f'    hqState: "{hq_state}",\n'
            f'    primary: [{p_str}],\n'
            f'    secondary: [{s_str}],\n'
            f'    note: "{note}",\n'
            f'  }},'
        )
        added_count += 1

    if not additions:
        print("All symbols already have footprints!")
        return

    # Insert cleanly right before the closing `};`
    close_idx = text.rfind("};")
    if close_idx == -1:
        raise RuntimeError("Could not find closing `};` in stockFootprints.ts")

    new_text = text[:close_idx] + "\n" + "\n".join(additions) + "\n" + text[close_idx:]
    FP_OUT.write_text(new_text, encoding="utf-8")
    print(f"Added {added_count} India footprint maps! Total now: {len(existing_syms) + added_count}")


if __name__ == "__main__":
    main()
