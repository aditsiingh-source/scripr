import { fmtYearLabel } from "./format";
import type { IncomeRow } from "./types";

export interface RevenueSegment {
  key: string;
  label: string;
  amountCr: number;
  pct: number;
  color: string;
  textClass: string;
  textHex: string;
  note: string;
  flexGrow: number;
}

export interface RevenueSplitResult {
  periodLabel: string;
  revenueCr: number;
  netCr: number;
  isProfit: boolean;
  lossPct: number;
  segments: RevenueSegment[];
  isBankNote: boolean;
}

export function computeRevenueSplit(rows: IncomeRow[]): RevenueSplitResult | null {
  const valid = rows.filter((r) => r.revenue !== null && r.revenue > 0);
  if (valid.length === 0) return null;
  const latest = valid[valid.length - 1];
  const rev = latest.revenue as number;
  const net = latest.net_income;

  if (net === null) return null;

  const toPct = (val: number) => (val / rev) * 100;
  const segments: Omit<RevenueSegment, "flexGrow">[] = [];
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

    const intExp =
      latest.interest_expense && latest.interest_expense > 0
        ? latest.interest_expense
        : 0;
    const tax =
      latest.tax_provision && latest.tax_provision > 0
        ? latest.tax_provision
        : 0;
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
          textHex: "#ffffff",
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
          textHex: "#ffffff",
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
          textHex: "#ffffff",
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
          textHex: "#ffffff",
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
          textHex: "#ffffff",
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
          textHex: "#121214",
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
          textHex: "#121214",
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
          textHex: "#121214",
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
          textHex: "#121214",
          note: "Non-cash wear & tear on assets",
        });
      }
    }
  } else {
    const insClaims =
      latest.insurance_claims && latest.insurance_claims > 0
        ? latest.insurance_claims
        : 0;
    const salaries =
      latest.salaries_wages && latest.salaries_wages > 0
        ? latest.salaries_wages
        : 0;
    const branchAdmin =
      Math.max(0, latest.other_ga ?? 0) +
      Math.max(0, latest.occupancy_equip ?? 0);
    const dep =
      latest.depreciation && latest.depreciation > 0 ? latest.depreciation : 0;
    const tax =
      latest.tax_provision && latest.tax_provision > 0
        ? latest.tax_provision
        : 0;

    const hasBankDetail =
      insClaims > 0 || salaries > 0 || branchAdmin > 0;

    if (hasBankDetail) {
      if (insClaims > 0) {
        segments.push({
          key: "ins_claims",
          label: "Insurance & Claims",
          amountCr: insClaims,
          pct: toPct(insClaims),
          color: "#b91c1c",
          textClass: "text-white",
          textHex: "#ffffff",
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
          textHex: "#ffffff",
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
          textHex: "#ffffff",
          note: "Branch rent, tech, marketing & admin costs",
        });
      }
      const accounted =
        insClaims + salaries + branchAdmin + dep + tax + Math.max(0, net);
      const residual = rev - accounted;
      if (residual > rev * 0.005) {
        segments.push({
          key: "other_fin",
          label: "Provisions & Other",
          amountCr: residual,
          pct: toPct(residual),
          color: "#d97706",
          textClass: "text-white",
          textHex: "#ffffff",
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
          textHex: "#121214",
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
          textHex: "#121214",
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
          textHex: "#ffffff",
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
      color: "#52c97a",
      textClass: "text-[#0c0c0e]",
      textHex: "#0c0c0e",
      note: "What stays as bottom-line earnings",
    });
  }

  // Merge any slice below 1% into closest related bucket, then normalize to exact 100.0%
  const work = segments.filter((s) => s.amountCr > 0).map((s) => ({ ...s }));
  const recomputePct = () => {
    const total = work.reduce((acc, s) => acc + s.amountCr, 0) || 1;
    for (const s of work) s.pct = (s.amountCr / total) * 100;
  };
  const mergeTargetIndex = (idx: number): number => {
    const item = work[idx];
    if (item.key === "profit" && work.length > 1) return -1;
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
    for (const pk of preferredKeys[item.key] ?? []) {
      const found = work.findIndex((w, i) => i !== idx && w.key === pk);
      if (found !== -1) return found;
    }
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
    work[targetIdx].amountCr += work[smallIdx].amountCr;
    work.splice(smallIdx, 1);
    recomputePct();
  }

  const total = work.reduce((acc, s) => acc + s.amountCr, 0) || 1;
  const exactTenths = work.map((s) => (s.amountCr / total) * 1000);
  const floored = exactTenths.map((x) => Math.floor(x));
  const remainder = 1000 - floored.reduce((a, b) => a + b, 0);
  const order = exactTenths
    .map((x, i) => ({ i, frac: x - floored[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floored[order[k % order.length].i] += 1;
  }

  const normalized: RevenueSegment[] = work.map((s, i) => {
    const roundedPct = floored[i] / 10;
    return {
      ...s,
      pct: roundedPct,
      flexGrow: Math.max(roundedPct, 1),
    };
  });

  return {
    periodLabel: fmtYearLabel(latest.period),
    revenueCr: rev,
    netCr: net,
    isProfit,
    lossPct: isProfit ? 0 : profitPct,
    segments: normalized,
    isBankNote: !isDetailed && !hasOpDetail,
  };
}
