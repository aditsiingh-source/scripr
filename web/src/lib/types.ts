export type LifecycleStageName =
  | "Startup"
  | "Hyper Growth"
  | "Operating Leverage"
  | "Capital Return"
  | "Decline";

export interface IndexStockSummary {
  symbol: string;
  company_name: string;
  nse_industry: string;
  is_financial: boolean;
  universe?: "NIFTY50" | "NIFTYNEXT50" | null;
  current_price: number | null;
  market_cap_cr: number | null;
  trailing_pe: number | null;
  price_to_book: number | null;
  dividend_yield_pct: number | null;
  dividend_streak?: number;
  dividend_status?: string;
  roe_pct: number | null;
  revenue_growth_yoy_pct: number | null;
  profit_margin_pct: number | null;
  lifecycle_stage: LifecycleStageName;
  phase_number?: number;
  weinstein_stage: string;
  weinstein_stage_number: number | null;
  ma30w_pct_diff: number | null;
  rsi14?: number | null;
  rs_6m_vs_nifty_pct: number | null;
  pct_from_52w_high: number | null;
  annual_years: number;
  weekly_bars: number;
  file: string;
}

export interface NiftyIndexPayload {
  generated_at: string;
  benchmark: string;
  nifty_last_close: number | null;
  nifty_last_date: string;
  count: number;
  errors: { symbol: string; error: string }[];
  stocks: IndexStockSummary[];
}

export interface IncomeRow {
  period: string;
  revenue: number | null;
  gross_profit: number | null;
  operating_income: number | null;
  ebitda: number | null;
  net_income: number | null;
  diluted_eps: number | null;
  interest_expense?: number | null;
  tax_provision?: number | null;
  depreciation?: number | null;
  salaries_wages?: number | null;
  insurance_claims?: number | null;
  other_ga?: number | null;
  occupancy_equip?: number | null;
  minority_interests?: number | null;
}

export interface BalanceRow {
  period: string;
  total_assets: number | null;
  total_liabilities: number | null;
  total_equity: number | null;
  total_debt: number | null;
  cash_and_equivalents: number | null;
}

export interface CashFlowRow {
  period: string;
  operating_cash_flow: number | null;
  capex: number | null;
  free_cash_flow: number | null;
  dividends_paid: number | null;
  stock_repurchases: number | null;
}

export interface WeeklyBar {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  ma30w: number | null;
  ma50d?: number | null;
  ma200d?: number | null;
  nifty_close?: number | null;
  nifty500_close?: number | null;
  rs_norm: number | null;
}

export interface ValuationBand {
  label: string;
  current: number;
  denominator: number;
  zone: "Cheap" | "Fair" | "Rich" | "Expensive";
  q10: number;
  q30: number;
  q50: number;
  q70: number;
  q90: number;
  price_at_q10: number;
  price_at_q30: number;
  price_at_q50: number;
  price_at_q70: number;
  price_at_q90: number;
}

export interface ValuationBandsPayload {
  note: string;
  pe: ValuationBand | null;
  pb: ValuationBand | null;
  ps: ValuationBand | null;
  series: { date: string; close: number | null }[];
}

export interface DividendYear {
  year: number;
  dps: number;
  payout_pct: number | null;
}

export interface DividendsPayload {
  has_dividends: boolean;
  current_yield_pct: number | null;
  payout_ratio_pct: number | null;
  streak_years: number;
  cagr_3y_pct: number | null;
  cagr_5y_pct: number | null;
  latest_hike_pct: number | null;
  status_label: string;
  annual_dps: DividendYear[];
}

export interface Officer {
  name: string;
  title: string;
  age: number | null;
  total_pay_cr: number | null;
}

export interface OwnershipBreakdown {
  as_of: string | null;
  promoters_pct: number;
  fii_pct: number;
  dii_pct: number;
  govt_pct: number;
  public_pct: number;
  others_pct: number;
}

export interface StockDetail {
  meta: {
    symbol: string;
    yahoo_ticker: string;
    company_name: string;
    nse_industry: string;
    series: string;
    isin: string;
    sector: string;
    industry: string;
    is_financial: boolean;
    currency: string;
    units: string;
    website: string | null;
    employees: number | null;
    business_summary: string | null;
    fetched_at: string;
    source: string;
  };
  market: {
    current_price: number | null;
    previous_close: number | null;
    market_cap_cr: number | null;
    enterprise_value_cr: number | null;
    shares_outstanding_cr: number | null;
    fifty_two_week_high: number | null;
    fifty_two_week_low: number | null;
    pct_from_52w_high: number | null;
    pct_from_52w_low: number | null;
    beta: number | null;
    trailing_pe: number | null;
    forward_pe: number | null;
    price_to_book: number | null;
    price_to_sales: number | null;
    ev_to_ebitda: number | null;
    ev_to_revenue: number | null;
    dividend_yield_pct: number | null;
    payout_ratio_pct: number | null;
    trailing_eps: number | null;
    forward_eps: number | null;
    book_value_per_share: number | null;
    analyst_target_mean: number | null;
    analyst_target_high: number | null;
    analyst_target_low: number | null;
    analyst_recommendation: string | null;
    analyst_count: number | null;
  };
  health: {
    revenue_ttm_cr: number | null;
    revenue_growth_yoy_pct: number | null;
    earnings_growth_yoy_pct: number | null;
    gross_margin_pct: number | null;
    ebitda_margin_pct: number | null;
    operating_margin_pct: number | null;
    profit_margin_pct: number | null;
    roe_pct: number | null;
    roa_pct: number | null;
    total_cash_cr: number | null;
    total_debt_cr: number | null;
    debt_to_equity: number | null;
    current_ratio: number | null;
    quick_ratio: number | null;
    free_cashflow_cr: number | null;
    operating_cashflow_cr: number | null;
  };
  stage_analysis: {
    lifecycle: {
      stage: LifecycleStageName;
      phase_number?: number;
      recommended_focus: string[];
      metrics_used: {
        revenue_cagr_pct: number | null;
        revenue_growth_yoy_pct: number | null;
        earnings_growth_yoy_pct: number | null;
        operating_margin_pct: number | null;
        profit_margin_pct: number | null;
        dividend_yield_pct: number | null;
        payout_ratio_pct: number | null;
        is_financial: boolean;
        positive_fcf: boolean | null;
        margin_expanding: boolean;
      };
      reasoning: string[];
    };
    weinstein: {
      stage: string;
      stage_number: number | null;
      sub_stage: string;
      ma_period_primary: string;
      price: number | null;
      ma30w: number | null;
      ma30w_pct_diff: number | null;
      ma30w_slope_4w_pct: number | null;
      ma50d: number | null;
      ma50d_pct_diff: number | null;
      ma200d: number | null;
      ma200d_pct_diff: number | null;
      rsi14?: number | null;
      cross_status?: string;
      cross_since?: string | null;
      fifty_two_week_high: number | null;
      fifty_two_week_low: number | null;
      pct_from_52w_high: number | null;
      pct_from_52w_low: number | null;
      rs_3m_vs_nifty_pct: number | null;
      rs_6m_vs_nifty_pct: number | null;
      rs_12m_vs_nifty_pct: number | null;
      volume_ratio_20w: number | null;
      breakout_level: number | null;
      support_level: number | null;
      reasoning: string[];
    };
  };
  pros_and_cons: {
    pros: string[];
    cons: string[];
  };
  valuation_bands?: ValuationBandsPayload;
  dividends?: DividendsPayload;
  ownership?: OwnershipBreakdown;
  officers?: Officer[];
  financials: {
    annual_income_cr: IncomeRow[];
    annual_balance_cr: BalanceRow[];
    annual_cashflow_cr: CashFlowRow[];
    quarterly_income_cr: IncomeRow[];
  };
  price_history_weekly: WeeklyBar[];
  annual_returns?: {
    prev_year_close: number | null;
    cur_year: number;
    as_of: string;
    years: {
      year: number;
      pct: number;
      ytd?: boolean;
    }[];
  } | null;
}

export type ThesisBucket = "buy" | "watch" | "pass";

export type RatingCategory =
  | "business"
  | "moat"
  | "moatDirection"
  | "growth"
  | "management"
  | "risk"
  | "valuation";

export type RatingsMap = Partial<Record<RatingCategory, number>>;

export interface SavedNote {
  bucket: ThesisBucket | null;
  note: string;
  ratings?: RatingsMap;
  updatedAt: string;
}
