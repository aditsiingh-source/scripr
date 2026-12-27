"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Download, Table2 } from "lucide-react";
import { fmtCroreCompact, fmtNumber, fmtPct, fmtYearLabel } from "@/lib/format";
import type { StockDetail } from "@/lib/types";

type ViewMode = "table" | "simple";
type TableTab = "income" | "balance" | "cashflow" | "ratios";
type Freq = "annual" | "quarterly";

export function FinancialsPanel({
  symbol,
  financials,
  health,
  market,
  isFinancial,
}: {
  symbol: string;
  financials: StockDetail["financials"];
  health: StockDetail["health"];
  market: StockDetail["market"];
  isFinancial: boolean;
}) {
  const [view, setView] = useState<ViewMode>("simple");
  const [tab, setTab] = useState<TableTab>("income");
  const [freq, setFreq] = useState<Freq>("annual");
  const [commonSize, setCommonSize] = useState(false);

  const incRows =
    freq === "annual" ? financials.annual_income_cr : financials.quarterly_income_cr;
  const headers = incRows.map((r) =>
    freq === "annual" ? fmtYearLabel(r.period) : r.period.slice(0, 7)
  );

  const fmtCell = (val: number | null, rev: number | null, skipCommon = false) => {
    if (commonSize && !skipCommon && val !== null && rev && rev !== 0) {
      return `${((val / rev) * 100).toFixed(1)}%`;
    }
    return fmtCroreCompact(val);
  };

  const downloadCsv = () => {
    const csvRows: string[][] = [];
    if (tab === "income") {
      csvRows.push(["Metric", ...headers]);
      csvRows.push([
        isFinancial ? "Total Income (Cr)" : "Revenue (Cr)",
        ...incRows.map((r) => String(r.revenue ?? "")),
      ]);
      csvRows.push(["Gross Profit (Cr)", ...incRows.map((r) => String(r.gross_profit ?? ""))]);
      csvRows.push([
        "Operating Income (Cr)",
        ...incRows.map((r) => String(r.operating_income ?? "")),
      ]);
      csvRows.push(["EBITDA (Cr)", ...incRows.map((r) => String(r.ebitda ?? ""))]);
      csvRows.push(["Net Income (Cr)", ...incRows.map((r) => String(r.net_income ?? ""))]);
      csvRows.push(["Diluted EPS (INR)", ...incRows.map((r) => String(r.diluted_eps ?? ""))]);
    } else if (tab === "balance") {
      const b = financials.annual_balance_cr;
      csvRows.push(["Metric", ...b.map((r) => fmtYearLabel(r.period))]);
      csvRows.push(["Total Assets (Cr)", ...b.map((r) => String(r.total_assets ?? ""))]);
      csvRows.push(["Total Liabilities (Cr)", ...b.map((r) => String(r.total_liabilities ?? ""))]);
      csvRows.push(["Total Equity (Cr)", ...b.map((r) => String(r.total_equity ?? ""))]);
      csvRows.push(["Total Debt (Cr)", ...b.map((r) => String(r.total_debt ?? ""))]);
      csvRows.push(["Cash (Cr)", ...b.map((r) => String(r.cash_and_equivalents ?? ""))]);
    } else if (tab === "cashflow") {
      const c = financials.annual_cashflow_cr;
      csvRows.push(["Metric", ...c.map((r) => fmtYearLabel(r.period))]);
      csvRows.push(["Operating CF (Cr)", ...c.map((r) => String(r.operating_cash_flow ?? ""))]);
      csvRows.push(["CapEx (Cr)", ...c.map((r) => String(r.capex ?? ""))]);
      csvRows.push(["Free CF (Cr)", ...c.map((r) => String(r.free_cash_flow ?? ""))]);
      csvRows.push(["Dividends Paid (Cr)", ...c.map((r) => String(r.dividends_paid ?? ""))]);
      csvRows.push(["Share Buybacks (Cr)", ...c.map((r) => String(r.stock_repurchases ?? ""))]);
    } else {
      csvRows.push(["Ratio", "Value"]);
      csvRows.push(["ROE (%)", String(health.roe_pct ?? "")]);
      csvRows.push(["ROA (%)", String(health.roa_pct ?? "")]);
      csvRows.push(["Operating Margin (%)", String(health.operating_margin_pct ?? "")]);
      csvRows.push(["Net Margin (%)", String(health.profit_margin_pct ?? "")]);
      csvRows.push(["Gross Margin (%)", String(health.gross_margin_pct ?? "")]);
      csvRows.push(["EBITDA Margin (%)", String(health.ebitda_margin_pct ?? "")]);
      csvRows.push(["Debt / Equity (%)", String(health.debt_to_equity ?? "")]);
      csvRows.push(["Current Ratio", String(health.current_ratio ?? "")]);
      csvRows.push(["Trailing P/E", String(market.trailing_pe ?? "")]);
      csvRows.push(["Forward P/E", String(market.forward_pe ?? "")]);
      csvRows.push(["Price / Book", String(market.price_to_book ?? "")]);
      csvRows.push(["EV / EBITDA", String(market.ev_to_ebitda ?? "")]);
    }
    const sanitizeCsvCell = (raw: string) => {
      // Prevent CSV formula injection (Excel/Sheets DDE) while keeping valid signed numbers intact
      const isPlainNumber = /^-?\d+(\.\d+)?$/.test(raw.trim());
      const safe = !isPlainNumber && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const content = csvRows
      .map((r) => r.map(sanitizeCsvCell).join(","))
      .join("\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${symbol}_${tab}_${freq}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const incomeChart = incRows.map((r) => ({
    period: freq === "annual" ? fmtYearLabel(r.period) : r.period.slice(0, 7),
    Revenue: r.revenue,
    NetIncome: r.net_income,
    OperatingIncome: r.operating_income,
    EBITDA: r.ebitda,
    EPS: r.diluted_eps,
  }));

  const hasOperatingOrEbitda = incomeChart.some(
    (r) => (r.OperatingIncome !== null && r.OperatingIncome !== undefined) || (r.EBITDA !== null && r.EBITDA !== undefined)
  );

  const cfChart = financials.annual_cashflow_cr.map((r) => ({
    period: fmtYearLabel(r.period),
    OCF: r.operating_cash_flow,
    FCF: r.free_cash_flow,
    CapEx: r.capex !== null ? Math.abs(r.capex) : null,
    Dividends: r.dividends_paid !== null ? Math.abs(r.dividends_paid) : null,
    Buybacks: r.stock_repurchases !== null ? Math.abs(r.stock_repurchases) : null,
  }));

  const hasBuybacks = cfChart.some((r) => r.Buybacks !== null && r.Buybacks > 0);
  const hasCashflowData = cfChart.some((r) => r.OCF !== null || r.FCF !== null);

  const balanceChart = financials.annual_balance_cr.map((r) => ({
    period: fmtYearLabel(r.period),
    Assets: r.total_assets,
    Liabilities: r.total_liabilities,
    Equity: r.total_equity,
    Debt: r.total_debt,
    Cash: r.cash_and_equivalents,
  }));

  const hasBalanceData = balanceChart.some(
    (r) => r.Assets !== null || r.Equity !== null || r.Debt !== null
  );

  const axisTick = (v: number) => {
    const abs = Math.abs(v);
    if (abs >= 100000) return `${(v / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${(v / 1000).toFixed(0)}k`;
    return `${v.toFixed(0)}`;
  };

  const tooltipStyle = {
    backgroundColor: "#141416",
    border: "1px solid rgba(255, 255, 255, 0.14)",
    borderRadius: "10px",
    fontSize: "12px",
    color: "#F5F5F7",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.55)",
  };

  return (
    <div className="space-y-6">
      {/* Clean Underline Statement Tabs (single row, horizontally scrollable on tiny phones) */}
      <div className="no-scrollbar flex items-center gap-6 overflow-x-auto border-b border-[var(--border-subtle)]">
        {[
          { k: "income" as const, l: "Income" },
          { k: "balance" as const, l: "Balance Sheet" },
          { k: "cashflow" as const, l: "Cash Flow" },
          { k: "ratios" as const, l: "Key Ratios" },
        ].map((t) => {
          const active = tab === t.k;
          return (
            <button
              type="button"
              key={t.k}
              onClick={() => setTab(t.k)}
              className={`relative shrink-0 pb-3 text-[13.5px] sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "text-[var(--text-primary)] font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.l}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--text-primary)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Whisper-quiet Controls Row (no heavy border box, zero wrapping clash, no CSV clutter) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Charts vs Table toggle */}
        <div className="inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setView("simple")}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 transition-all cursor-pointer ${
              view === "simple"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Charts</span>
          </button>
          <button
            type="button"
            onClick={() => setView("table")}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 transition-all cursor-pointer ${
              view === "table"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
        </div>

        {/* Right: Annual/Quarterly switch (+ optional % of Sales toggle in Income table) */}
        <div className="flex items-center gap-2">
          {tab === "income" && view === "table" && (
            <button
              type="button"
              onClick={() => setCommonSize((v) => !v)}
              title="Show as % of Sales"
              className={`rounded-[4px] border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                commonSize
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--accent-contrast)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              %
            </button>
          )}

          {tab === "income" ? (
            <div className="inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFreq("annual")}
                className={`rounded-[4px] px-3 py-1.5 transition-all cursor-pointer ${
                  freq === "annual"
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Annual
              </button>
              <button
                type="button"
                onClick={() => setFreq("quarterly")}
                className={`rounded-[4px] px-3 py-1.5 transition-all cursor-pointer ${
                  freq === "quarterly"
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Quarterly
              </button>
            </div>
          ) : (
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {tab === "ratios" ? "Latest" : "Annual"}
            </span>
          )}
        </div>
      </div>

      {view === "simple" ? (
        <div key={`simple-${tab}-${freq}`} className="drawer-reveal">
          {tab === "income" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                    {isFinancial ? "Total Income vs. Net Profit" : "Revenue vs. Net Profit"}
                  </p>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    ₹ Cr · {freq}
                  </span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={incomeChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                        formatter={(val: unknown, name: unknown) => [
                          typeof val === "number" ? fmtCroreCompact(val) : "—",
                          String(name),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="Revenue" name={isFinancial ? "Total Income" : "Revenue"} fill="var(--text-primary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      <Bar dataKey="NetIncome" name="Net Profit" fill="var(--signal-bull)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {hasOperatingOrEbitda ? (
                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Operating Profit vs. EBITDA
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ Cr · {freq}
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={incomeChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown, name: unknown) => [
                            typeof val === "number" ? fmtCroreCompact(val) : "—",
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="OperatingIncome" name="Operating Profit" fill="var(--text-primary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="EBITDA" name="EBITDA" fill="var(--signal-info)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Diluted EPS Trend
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ / share · {freq}
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={incomeChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `₹${v.toFixed(0)}`} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown) => [
                            typeof val === "number" ? `₹${val.toFixed(2)}` : "—",
                            "Diluted EPS",
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="EPS" name="Diluted EPS (₹)" fill="var(--text-primary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "balance" &&
            (hasBalanceData ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Total Assets vs. Total Liabilities
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ Cr · annual
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={balanceChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown, name: unknown) => [
                            typeof val === "number" ? fmtCroreCompact(val) : "—",
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="Assets" name="Total Assets" fill="var(--text-primary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="Liabilities" name="Total Liabilities" fill="rgba(152, 152, 157, 0.65)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Equity vs. Debt &amp; Cash
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ Cr · annual
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={balanceChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown, name: unknown) => [
                            typeof val === "number" ? fmtCroreCompact(val) : "—",
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="Equity" name="Total Equity" fill="var(--signal-bull)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="Debt" name="Total Debt" fill="var(--signal-warn)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="Cash" name="Cash" fill="var(--signal-info)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
                No balance sheet chart data available for {symbol}.
              </div>
            ))}

          {tab === "cashflow" &&
            (hasCashflowData ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Operating CF vs. Free Cash Flow
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ Cr · annual
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cfChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown, name: unknown) => [
                            typeof val === "number" ? fmtCroreCompact(val) : "—",
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="OCF" name="Operating CF" fill="var(--text-primary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="FCF" name="Free Cash Flow" fill="var(--signal-bull)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                      {hasBuybacks ? "CapEx, Dividends & Buybacks" : "CapEx vs. Dividends Paid"}
                    </p>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      ₹ Cr outflow · annual
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cfChart} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} tickLine={false} axisLine={false} tickFormatter={axisTick} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "var(--bg-elevated)", opacity: 0.6 }}
                          formatter={(val: unknown, name: unknown) => [
                            typeof val === "number" ? fmtCroreCompact(val) : "—",
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="CapEx" name="CapEx" fill="var(--signal-warn)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="Dividends" name="Dividends Paid" fill="var(--signal-info)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        {hasBuybacks && (
                          <Bar dataKey="Buybacks" name="Buybacks" fill="var(--text-secondary)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
                No cash flow chart data available for {symbol}.
              </div>
            ))}

          {tab === "ratios" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Profitability &amp; Returns
                </p>
                <RatioBarRow label="ROE" value={health.roe_pct} max={40} unit="%" tone="bull" />
                <RatioBarRow label="ROA" value={health.roa_pct} max={20} unit="%" tone="info" />
                <RatioBarRow label="Net Margin" value={health.profit_margin_pct} max={40} unit="%" tone="bull" />
                <RatioBarRow label="Operating Margin" value={health.operating_margin_pct} max={45} unit="%" tone="neutral" />
              </div>

              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Valuation Multiples
                </p>
                <RatioBarRow label="Trailing P/E" value={market.trailing_pe} max={80} unit="x" tone="neutral" />
                <RatioBarRow label="Forward P/E" value={market.forward_pe} max={80} unit="x" tone="info" />
                <RatioBarRow label="Price / Book" value={market.price_to_book} max={15} unit="x" tone="warn" />
                <RatioBarRow label="EV / EBITDA" value={market.ev_to_ebitda} max={50} unit="x" tone="neutral" />
              </div>

              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Margins &amp; Strength
                </p>
                <RatioBarRow label="Gross Margin" value={health.gross_margin_pct} max={100} unit="%" tone="bull" />
                <RatioBarRow label="EBITDA Margin" value={health.ebitda_margin_pct} max={50} unit="%" tone="neutral" />
                <RatioBarRow label="Debt / Equity" value={health.debt_to_equity} max={200} unit="%" tone="warn" />
                <RatioBarRow label="Current Ratio" value={health.current_ratio} max={4} unit="x" tone="info" />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div key={`table-${tab}-${freq}`} className="drawer-reveal overflow-hidden rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="overflow-x-auto">
            {tab === "income" && (
              <StatementTable
                headers={headers}
                unitLabel={commonSize ? "% of Sales" : "₹ Cr"}
                rows={[
                  {
                    label: isFinancial ? "Total Income" : "Revenue",
                    values: incRows.map((r) => fmtCell(r.revenue, r.revenue)),
                    bold: true,
                  },
                  {
                    label: "Gross Profit",
                    values: incRows.map((r) => fmtCell(r.gross_profit, r.revenue)),
                  },
                  {
                    label: "Operating Income",
                    values: incRows.map((r) => fmtCell(r.operating_income, r.revenue)),
                  },
                  {
                    label: "EBITDA",
                    values: incRows.map((r) => fmtCell(r.ebitda, r.revenue)),
                  },
                  {
                    label: "Net Income",
                    values: incRows.map((r) => fmtCell(r.net_income, r.revenue)),
                    bold: true,
                  },
                  {
                    label: "Diluted EPS (₹)",
                    values: incRows.map((r) => fmtNumber(r.diluted_eps, 2)),
                  },
                ]}
              />
            )}
            {tab === "balance" && (
              <StatementTable
                headers={financials.annual_balance_cr.map((r) => fmtYearLabel(r.period))}
                unitLabel="₹ Cr"
                rows={[
                  {
                    label: "Total Assets",
                    values: financials.annual_balance_cr.map((r) => fmtCroreCompact(r.total_assets)),
                    bold: true,
                  },
                  {
                    label: "Total Liabilities",
                    values: financials.annual_balance_cr.map((r) =>
                      fmtCroreCompact(r.total_liabilities)
                    ),
                  },
                  {
                    label: "Total Equity",
                    values: financials.annual_balance_cr.map((r) => fmtCroreCompact(r.total_equity)),
                    bold: true,
                  },
                  {
                    label: "Total Debt",
                    values: financials.annual_balance_cr.map((r) => fmtCroreCompact(r.total_debt)),
                  },
                  {
                    label: "Cash & Equivalents",
                    values: financials.annual_balance_cr.map((r) =>
                      fmtCroreCompact(r.cash_and_equivalents)
                    ),
                  },
                ]}
              />
            )}
            {tab === "cashflow" && (
              <StatementTable
                headers={financials.annual_cashflow_cr.map((r) => fmtYearLabel(r.period))}
                unitLabel="₹ Cr"
                rows={[
                  {
                    label: "Operating Cash Flow",
                    values: financials.annual_cashflow_cr.map((r) =>
                      fmtCroreCompact(r.operating_cash_flow)
                    ),
                    bold: true,
                  },
                  {
                    label: "CapEx",
                    values: financials.annual_cashflow_cr.map((r) => fmtCroreCompact(r.capex)),
                  },
                  {
                    label: "Free Cash Flow",
                    values: financials.annual_cashflow_cr.map((r) =>
                      fmtCroreCompact(r.free_cash_flow)
                    ),
                    bold: true,
                  },
                  {
                    label: "Dividends Paid",
                    values: financials.annual_cashflow_cr.map((r) =>
                      fmtCroreCompact(r.dividends_paid)
                    ),
                  },
                  {
                    label: "Share Buybacks",
                    values: financials.annual_cashflow_cr.map((r) =>
                      fmtCroreCompact(r.stock_repurchases)
                    ),
                  },
                ]}
              />
            )}
            {tab === "ratios" && (
              <div className="grid grid-cols-2 gap-3 p-4 sm:p-5 sm:grid-cols-3 lg:grid-cols-4 text-xs">
                <RatioCard label="ROE" value={fmtPct(health.roe_pct)} />
                <RatioCard label="ROA" value={fmtPct(health.roa_pct)} />
                <RatioCard label="Operating Margin" value={fmtPct(health.operating_margin_pct)} />
                <RatioCard label="Net Profit Margin" value={fmtPct(health.profit_margin_pct)} />
                <RatioCard label="Gross Margin" value={fmtPct(health.gross_margin_pct)} />
                <RatioCard label="EBITDA Margin" value={fmtPct(health.ebitda_margin_pct)} />
                <RatioCard
                  label="Debt / Equity"
                  value={health.debt_to_equity !== null ? `${health.debt_to_equity.toFixed(1)}%` : "—"}
                />
                <RatioCard
                  label="Current Ratio"
                  value={health.current_ratio !== null ? `${health.current_ratio.toFixed(2)}x` : "—"}
                />
                <RatioCard
                  label="Trailing P/E"
                  value={market.trailing_pe !== null ? `${market.trailing_pe.toFixed(1)}x` : "—"}
                />
                <RatioCard
                  label="Forward P/E"
                  value={market.forward_pe !== null ? `${market.forward_pe.toFixed(1)}x` : "—"}
                />
                <RatioCard
                  label="Price / Book"
                  value={market.price_to_book !== null ? `${market.price_to_book.toFixed(2)}x` : "—"}
                />
                <RatioCard
                  label="EV / EBITDA"
                  value={market.ev_to_ebitda !== null ? `${market.ev_to_ebitda.toFixed(1)}x` : "—"}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Download CSV tucked cleanly far away at the bottom */}
      <div className="mt-8 border-t border-[var(--border-subtle)] pt-5 flex items-center justify-between gap-3">
        <p className="font-mono text-[10.5px] text-[var(--text-muted)]">
          All figures in ₹ Crore · audited filings
        </p>
        <button
          type="button"
          onClick={downloadCsv}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-subtle)] bg-transparent px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download CSV</span>
        </button>
      </div>
    </div>
  );
}

function StatementTable({
  headers,
  rows,
  unitLabel,
}: {
  headers: string[];
  rows: { label: string; values: string[]; bold?: boolean }[];
  unitLabel: string;
}) {
  if (headers.length === 0) {
    return (
      <p className="p-8 text-center text-xs text-[var(--text-muted)]">
        No statement periods available for this selection.
      </p>
    );
  }
  return (
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <th className="sticky left-0 z-10 bg-[var(--bg-elevated)] py-3 pl-4 pr-3 sm:pl-5 whitespace-nowrap">
            {unitLabel}
          </th>
          {headers.map((h) => (
            <th key={h} className="px-3 py-3 sm:px-3.5 text-right tabular-nums whitespace-nowrap">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--border-subtle)]">
        {rows.map((row) => (
          <tr
            key={row.label}
            className={
              row.bold
                ? "bg-[var(--bg-elevated)]/40 font-semibold text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/25 transition-colors"
            }
          >
            <td
              className={`sticky left-0 z-10 py-3 pl-4 pr-3 sm:pl-5 whitespace-nowrap ${
                row.bold ? "bg-[var(--bg-elevated)]" : "bg-[var(--bg-surface)]"
              }`}
            >
              {row.label}
            </td>
            {row.values.map((v, i) => (
              <td
                key={i}
                className="px-3 py-3 sm:px-3.5 text-right font-mono tabular-nums whitespace-nowrap"
              >
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RatioCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3.5">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </p>
      <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}

function RatioBarRow({
  label,
  value,
  max,
  unit,
  tone,
}: {
  label: string;
  value: number | null;
  max: number;
  unit: "%" | "x";
  tone: "bull" | "info" | "warn" | "neutral";
}) {
  const pct =
    value !== null && Number.isFinite(value)
      ? Math.max(4, Math.min(100, (Math.abs(value) / max) * 100))
      : 0;
  const barColor =
    tone === "bull"
      ? "var(--signal-bull)"
      : tone === "info"
      ? "var(--signal-info)"
      : tone === "warn"
      ? "var(--signal-warn)"
      : "var(--text-primary)";

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
          {value !== null && Number.isFinite(value)
            ? `${value.toFixed(unit === "x" ? 2 : 1)}${unit}`
            : "—"}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
        {value !== null && Number.isFinite(value) && (
          <div
            className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${pct}%`, backgroundColor: barColor }}
          />
        )}
      </div>
    </div>
  );
}
