"use client";

import { useMemo, useState } from "react";
import { fmtCroreCompact, fmtYearLabel } from "@/lib/format";
import type { IncomeRow } from "@/lib/types";

interface Segment {
  key: string;
  label: string;
  amountCr: number;
  pct: number;
  color: string;
  textClass: string;
  note: string;
}

export function RevenueHundredBar({
  companyName,
  rows,
}: {
  companyName: string;
  rows: IncomeRow[];
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const parsed = useMemo(() => {
    const valid = rows.filter((r) => r.revenue !== null && r.revenue > 0);
    if (valid.length === 0) return null;
    const latest = valid[valid.length - 1];
    const rev = latest.revenue as number;
    const net = latest.net_income;

    if (net === null) return null;

    const toPct = (val: number) => (val / rev) * 100;
    const segments: Segment[] = [];
    const isDetailed =
      latest.gross_profit !== null &&
      latest.ebitda !== null &&
      latest.operating_income !== null;
    const hasOpDetail =
      !isDetailed &&
      latest.ebitda !== null &&
      latest.operating_income !== null;

    if (isDetailed || hasOpDetail) {
      const ebitda = latest.ebitda as number;
      const opInc = latest.operating_income as number;
      const dep = Math.max(0, ebitda - opInc);

      const intExp = latest.interest_expense && latest.interest_expense > 0 ? latest.interest_expense : 0;
      const tax = latest.tax_provision && latest.tax_provision > 0 ? latest.tax_provision : 0;
      const minority =
        latest.minority_interests && latest.minority_interests < 0
          ? Math.abs(latest.minority_interests)
          : 0;

      if (isDetailed) {
        const gp = latest.gross_profit as number;
        const cogs = Math.max(0, rev - gp);
        const opex = Math.max(0, gp - ebitda);

        if (cogs > 0) {
          segments.push({
            key: "cogs",
            label: "Direct Costs",
            amountCr: cogs,
            pct: toPct(cogs),
            color: "#b91c1c",
            textClass: "text-white",
            note: "Raw materials & cost of goods/services",
          });
        }
        if (opex > 0) {
          segments.push({
            key: "opex",
            label: "Operating Expenses",
            amountCr: opex,
            pct: toPct(opex),
            color: "#dc2626",
            textClass: "text-white",
            note: "Salaries, marketing & day-to-day running costs",
          });
        }
      } else {
        const opCosts = Math.max(0, rev - ebitda);
        if (opCosts > 0) {
          segments.push({
            key: "opex",
            label: "Operating Costs",
            amountCr: opCosts,
            pct: toPct(opCosts),
            color: "#dc2626",
            textClass: "text-white",
            note: "Fulfillment, salaries, marketing & running expenses",
          });
        }
      }

      if (intExp > 0 || tax > 0) {
        if (intExp > 0) {
          segments.push({
            key: "interest",
            label: "Interest Paid",
            amountCr: intExp,
            pct: toPct(intExp),
            color: "#ef4444",
            textClass: "text-white",
            note: "Interest paid on debt & borrowings",
          });
        }
        if (minority > 0) {
          segments.push({
            key: "minority",
            label: "Minority Share",
            amountCr: minority,
            pct: toPct(minority),
            color: "#d97706",
            textClass: "text-white",
            note: "Profit belonging to minority/subsidiary partners",
          });
        }
        if (tax > 0) {
          segments.push({
            key: "tax",
            label: "Income Tax",
            amountCr: tax,
            pct: toPct(tax),
            color: "#eab308",
            textClass: "text-[#121214]",
            note: "Corporate tax paid to the government",
          });
        }
        if (dep > 0) {
          segments.push({
            key: "dep",
            label: "Depreciation",
            amountCr: dep,
            pct: toPct(dep),
            color: "#facc15",
            textClass: "text-[#121214]",
            note: "Non-cash wear & tear on assets",
          });
        }
      } else {
        const intTaxOther = Math.max(0, opInc - net);
        if (intTaxOther > 0) {
          segments.push({
            key: "int_tax",
            label: "Interest, Tax & Other",
            amountCr: intTaxOther,
            pct: toPct(intTaxOther),
            color: "#eab308",
            textClass: "text-[#121214]",
            note: "Debt interest, taxes & non-operating items",
          });
        }
        if (dep > 0) {
          segments.push({
            key: "dep",
            label: "Depreciation",
            amountCr: dep,
            pct: toPct(dep),
            color: "#facc15",
            textClass: "text-[#121214]",
            note: "Non-cash wear & tear on assets",
          });
        }
      }
    } else {
      // Bank / Financial breakdown using real yfinance line items
      const insClaims = latest.insurance_claims && latest.insurance_claims > 0 ? latest.insurance_claims : 0;
      const salaries = latest.salaries_wages && latest.salaries_wages > 0 ? latest.salaries_wages : 0;
      const branchAdmin =
        Math.max(0, latest.other_ga ?? 0) + Math.max(0, latest.occupancy_equip ?? 0);
      const dep = latest.depreciation && latest.depreciation > 0 ? latest.depreciation : 0;
      const tax = latest.tax_provision && latest.tax_provision > 0 ? latest.tax_provision : 0;

      const hasBankDetail = insClaims > 0 || salaries > 0 || branchAdmin > 0;

      if (hasBankDetail) {
        if (insClaims > 0) {
          segments.push({
            key: "ins_claims",
            label: "Insurance & Claims",
            amountCr: insClaims,
            pct: toPct(insClaims),
            color: "#b91c1c",
            textClass: "text-white",
            note: "Claims & payouts from insurance subsidiaries",
          });
        }
        if (salaries > 0) {
          segments.push({
            key: "salaries",
            label: "Salaries & Wages",
            amountCr: salaries,
            pct: toPct(salaries),
            color: "#dc2626",
            textClass: "text-white",
            note: "Employee salaries & benefits across branches",
          });
        }
        if (branchAdmin > 0) {
          segments.push({
            key: "branch_admin",
            label: "Branches & Admin",
            amountCr: branchAdmin,
            pct: toPct(branchAdmin),
            color: "#ef4444",
            textClass: "text-white",
            note: "Branch rent, tech, marketing & admin costs",
          });
        }
        const accounted = insClaims + salaries + branchAdmin + dep + tax + Math.max(0, net);
        const residual = rev - accounted;
        if (residual > rev * 0.005) {
          segments.push({
            key: "other_fin",
            label: "Provisions & Other",
            amountCr: residual,
            pct: toPct(residual),
            color: "#d97706",
            textClass: "text-white",
            note: "Minority share, loan buffers & other net items",
          });
        }
        if (tax > 0) {
          segments.push({
            key: "tax",
            label: "Income Tax",
            amountCr: tax,
            pct: toPct(tax),
            color: "#eab308",
            textClass: "text-[#121214]",
            note: "Corporate tax paid to the government",
          });
        }
        if (dep > 0) {
          segments.push({
            key: "dep",
            label: "Depreciation",
            amountCr: dep,
            pct: toPct(dep),
            color: "#facc15",
            textClass: "text-[#121214]",
            note: "Non-cash wear & tear on assets & software",
          });
        }
      } else {
        const totalCosts = Math.max(0, rev - net);
        if (totalCosts > 0) {
          segments.push({
            key: "bank_costs",
            label: "Costs, Interest & Tax",
            amountCr: totalCosts,
            pct: toPct(totalCosts),
            color: "#dc2626",
            textClass: "text-white",
            note: "Interest paid, provisions, operating expenses & taxes",
          });
        }
      }
    }

    const isProfit = net >= 0;
    const profitPct = toPct(Math.abs(net));

    if (isProfit && net > 0) {
      segments.push({
        key: "profit",
        label: "Net Profit",
        amountCr: net,
        pct: profitPct,
        color: "var(--bar-q-profit)",
        textClass: "text-[var(--accent-contrast)]",
        note: "What stays as bottom-line earnings",
      });
    }

    // Merge any slice below 1% into the closest matching neighbor, then normalize to exact 100.0%
    const mergeSmallAndNormalize = (raw: Segment[]) => {
      const work = raw.filter((s) => s.amountCr > 0).map((s) => ({ ...s }));
      if (work.length === 0) return [];

      const recomputePct = () => {
        const total = work.reduce((acc, s) => acc + s.amountCr, 0) || 1;
        for (const s of work) s.pct = (s.amountCr / total) * 100;
      };

      const mergeTargetIndex = (idx: number): number => {
        const item = work[idx];
        // Never merge Net Profit into costs if we have other slices
        if (item.key === "profit" && work.length > 1) return -1;

        // Prefer merging into the closest related bucket by accounting meaning
        const preferredKeys: Record<string, string[]> = {
          dep: ["opex", "branch_admin", "cogs", "int_tax"],
          interest: ["opex", "int_tax", "other_fin", "tax"],
          minority: ["other_fin", "tax", "int_tax", "opex"],
          tax: ["other_fin", "int_tax", "interest", "opex"],
          ins_claims: ["other_fin", "branch_admin", "salaries"],
          salaries: ["branch_admin", "other_fin", "ins_claims"],
          branch_admin: ["salaries", "other_fin", "ins_claims"],
          other_fin: ["branch_admin", "tax", "salaries"],
          opex: ["cogs", "dep", "int_tax"],
          cogs: ["opex", "dep"],
        };
        const prefs = preferredKeys[item.key] ?? [];
        for (const pk of prefs) {
          const found = work.findIndex((w, i) => i !== idx && w.key === pk);
          if (found !== -1) return found;
        }
        // Fallback: closest non-profit neighbor index
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < work.length; i++) {
          if (i === idx || work[i].key === "profit") continue;
          const dist = Math.abs(i - idx);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (bestIdx !== -1) return bestIdx;
        return idx === 0 ? 1 : idx - 1;
      };

      recomputePct();
      let safety = 0;
      while (work.length > 1 && safety < 20) {
        safety++;
        const smallIdx = work.findIndex((s) => s.key !== "profit" && s.pct < 1);
        if (smallIdx === -1) break;
        const targetIdx = mergeTargetIndex(smallIdx);
        if (targetIdx === -1 || targetIdx === smallIdx) break;
        const small = work[smallIdx];
        work[targetIdx].amountCr += small.amountCr;
        work.splice(smallIdx, 1);
        recomputePct();
      }

      // Largest-remainder rounding to 1 decimal so displayed percentages ALWAYS sum to 100.0%
      const total = work.reduce((acc, s) => acc + s.amountCr, 0) || 1;
      const exactTenths = work.map((s) => (s.amountCr / total) * 1000);
      const floored = exactTenths.map((x) => Math.floor(x));
      let remainder = 1000 - floored.reduce((a, b) => a + b, 0);
      const order = exactTenths
        .map((x, i) => ({ i, frac: x - floored[i] }))
        .sort((a, b) => b.frac - a.frac);
      for (let k = 0; k < remainder; k++) {
        floored[order[k % order.length].i] += 1;
      }

      return work.map((s, i) => {
        const roundedPct = floored[i] / 10;
        return {
          ...s,
          pct: roundedPct,
          flexGrow: Math.max(roundedPct, 1),
        };
      });
    };

    const normalized = mergeSmallAndNormalize(segments);

    return {
      periodLabel: fmtYearLabel(latest.period),
      revenueCr: rev,
      netCr: net,
      isProfit,
      lossPct: isProfit ? 0 : profitPct,
      segments: normalized,
      isBankNote: !isDetailed,
    };
  }, [rows]);

  if (!parsed) return null;

  return (
    <div className="border-t border-[var(--border-subtle)] pt-6 sm:pt-8">
      <div>
        <h3 className="font-display text-2xl sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
          Where revenue goes?
        </h3>
        <p className="mt-1 text-xs sm:text-[13px] text-[var(--text-muted)]">
          Share of {companyName}&apos;s revenue in {parsed.periodLabel}
          {parsed.isBankNote ? " (after interest paid to depositors)" : ""}
        </p>
      </div>

      {/* Centered "Total Revenue Split" label on top */}
      <div className="mt-5 sm:mt-6 text-center">
        <span className="font-display text-sm sm:text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
          Total Revenue Split
        </span>
      </div>

      {/* Vertical two-row layout: top expenses aligned above, profit card directly in front of profit bar */}
      {(() => {
        const topSegs = parsed.segments.filter((s) => s.key !== "profit");
        const profitSeg = parsed.segments.find((s) => s.key === "profit");

        const renderDetailCard = (seg: typeof parsed.segments[number]) => {
          const isActive = hoveredKey === seg.key;
          const isDimmed = hoveredKey !== null && !isActive;

          return (
            <button
              key={seg.key}
              type="button"
              onMouseEnter={() => setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onFocus={() => setHoveredKey(seg.key)}
              onBlur={() => setHoveredKey(null)}
              onClick={() =>
                setHoveredKey((prev) => (prev === seg.key ? null : seg.key))
              }
              style={{ opacity: isDimmed ? 0.45 : 1 }}
              className={`flex w-full items-center justify-end gap-2.5 rounded-[4px] border px-3 py-2 sm:px-3.5 sm:py-2.5 text-right transition-all duration-200 cursor-pointer focus:outline-none ${
                isActive
                  ? "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-surface)]/60"
              }`}
            >
              <div className="min-w-0">
                <p className="text-[12.5px] sm:text-[13.5px] font-medium text-[var(--text-primary)] leading-tight truncate">
                  {seg.label}
                </p>
                <p className="mt-0.5 text-[11px] sm:text-[11.5px] text-[var(--text-muted)] leading-snug hidden sm:block">
                  {seg.note}
                </p>
              </div>
              <span
                className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                style={{ backgroundColor: seg.color }}
              />
            </button>
          );
        };

        return (
          <div className="mt-3 sm:mt-4 grid grid-cols-[auto_minmax(0,max-content)] justify-between gap-x-3 sm:mx-auto sm:max-w-3xl sm:gap-x-12 gap-y-2">
            {/* Row 1, Col 1: expense bar stack */}
            {topSegs.length > 0 && (
              <div
                role="img"
                aria-label={`Expense breakdown of ${companyName} revenue in ${parsed.periodLabel}`}
                style={{
                  borderBottomLeftRadius: 0,
                  borderBottomRightRadius: 0,
                }}
                className="flex w-28 sm:w-40 min-h-[240px] sm:min-h-[280px] shrink-0 flex-col gap-[2px] overflow-hidden rounded-[4px]"
              >
                {topSegs.map((seg) => {
                  const isActive = hoveredKey === seg.key;
                  const isDimmed = hoveredKey !== null && !isActive;

                  return (
                    <button
                      key={seg.key}
                      type="button"
                      onMouseEnter={() => setHoveredKey(seg.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onFocus={() => setHoveredKey(seg.key)}
                      onBlur={() => setHoveredKey(null)}
                      onClick={() =>
                        setHoveredKey((prev) =>
                          prev === seg.key ? null : seg.key
                        )
                      }
                      style={{
                        flexGrow: seg.flexGrow,
                        flexBasis: 0,
                        backgroundColor: seg.color,
                        opacity: isDimmed ? 0.42 : 1,
                      }}
                      aria-label={`${seg.label}: ${seg.pct.toFixed(1)}%`}
                      className="flex min-h-[28px] sm:min-h-[32px] w-full items-center justify-center px-1 transition-opacity duration-200 cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`font-display text-[12px] sm:text-[14px] font-semibold leading-none tabular-nums whitespace-nowrap ${seg.textClass}`}
                      >
                        {seg.pct.toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Row 1, Col 2: all expense cards sharing exact common width */}
            {topSegs.length > 0 && (
              <div className="flex min-w-0 flex-col justify-between gap-2">
                {topSegs.map(renderDetailCard)}
              </div>
            )}

            {/* Row 2, Col 1: Net Profit bar */}
            {profitSeg && (
              <button
                key={profitSeg.key}
                type="button"
                onMouseEnter={() => setHoveredKey(profitSeg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onFocus={() => setHoveredKey(profitSeg.key)}
                onBlur={() => setHoveredKey(null)}
                onClick={() =>
                  setHoveredKey((prev) =>
                    prev === profitSeg.key ? null : profitSeg.key
                  )
                }
                style={{
                  backgroundColor: profitSeg.color,
                  opacity:
                    hoveredKey !== null && hoveredKey !== profitSeg.key
                      ? 0.42
                      : 1,
                  borderTopLeftRadius: 0,
                  borderTopRightRadius: 0,
                  minHeight: `${Math.max(40, Math.round(profitSeg.pct * 2.2))}px`,
                }}
                aria-label={`${profitSeg.label}: ${profitSeg.pct.toFixed(1)}%`}
                className="flex w-28 sm:w-40 shrink-0 flex-col items-center justify-center rounded-[4px] border border-white px-1 py-1.5 transition-opacity duration-200 cursor-pointer focus:outline-none"
              >
                <span
                  className={`font-display text-[13px] sm:text-[15px] font-bold leading-none tabular-nums whitespace-nowrap ${profitSeg.textClass}`}
                >
                  {profitSeg.pct.toFixed(1)}%
                </span>
                <span
                  className={`mt-1 text-[10.5px] sm:text-[11.5px] font-bold leading-none whitespace-nowrap ${profitSeg.textClass}`}
                >
                  Remains
                </span>
              </button>
            )}

            {/* Row 2, Col 2: Net Profit label card matching exact common width */}
            {profitSeg && (
              <div className="flex min-w-0 items-center">
                {renderDetailCard(profitSeg)}
              </div>
            )}

            {/* Net loss callout if company lost money */}
            {!parsed.isProfit && (
              <div className="col-span-2 flex items-center justify-between gap-2 rounded-[4px] border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs">
                <span className="font-medium text-[#f87171]">
                  Net Loss: −{parsed.lossPct.toFixed(1)}%
                </span>
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {fmtCroreCompact(parsed.netCr)}
                </span>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
