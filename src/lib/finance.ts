// Centralized financial calculation engine.
// Rates are configurable via the Accounts Settings panel (finance_settings table).
// These defaults apply only when no settings row is loaded yet.
export const DEFAULT_FINANCE_RATES: FinanceRates = {
  standardFactoringRate: 0.02,   // 2% on gross revenue, always
  quickPayRate: 0.07,            // 7% of carrier pay, only if quick pay
  quickPayFactoringShare: 0.03,  // 3% external (factoring co.)
  quickPayCompanyShare: 0.04,    // 4% internal profit
};

// Legacy named exports kept for any external reference.
export const STANDARD_FACTORING_RATE = DEFAULT_FINANCE_RATES.standardFactoringRate;
export const QUICK_PAY_RATE = DEFAULT_FINANCE_RATES.quickPayRate;
export const QUICK_PAY_FACTORING_SHARE = DEFAULT_FINANCE_RATES.quickPayFactoringShare;
export const QUICK_PAY_COMPANY_SHARE = DEFAULT_FINANCE_RATES.quickPayCompanyShare;

export interface FinanceRates {
  standardFactoringRate: number;
  quickPayRate: number;
  quickPayFactoringShare: number;
  quickPayCompanyShare: number;
}

export interface FinancialInput {
  grossRevenue: number;
  carrierPay: number;
  otherExpenses?: number;
  quickPay?: boolean;
  miles?: number;
}

export interface FinancialBreakdown {
  grossRevenue: number;
  carrierPay: number;
  grossMargin: number;
  standardFactoringFee: number;
  quickPayApplied: boolean;
  quickPayDeduction: number;
  quickPayFactoringShare: number;
  quickPayCompanyShare: number;
  finalCarrierPay: number;
  otherExpenses: number;
  netProfit: number;
  marginPct: number;
  rpm: number;
  rates: FinanceRates;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function computeFinancials(
  input: FinancialInput,
  rates: FinanceRates = DEFAULT_FINANCE_RATES,
): FinancialBreakdown {
  const grossRevenue = num(input.grossRevenue);
  const carrierPay = num(input.carrierPay);
  const otherExpenses = num(input.otherExpenses);
  const quickPayApplied = !!input.quickPay;
  const miles = num(input.miles);

  const grossMargin = grossRevenue - carrierPay;
  const standardFactoringFee = rates.standardFactoringRate * Math.max(0, grossRevenue);

  const quickPayDeduction = quickPayApplied ? rates.quickPayRate * carrierPay : 0;
  const quickPayFactoringShare = quickPayApplied ? rates.quickPayFactoringShare * carrierPay : 0;
  const quickPayCompanyShare = quickPayApplied ? rates.quickPayCompanyShare * carrierPay : 0;
  const finalCarrierPay = carrierPay - quickPayDeduction;

  const netProfit =
    grossMargin - standardFactoringFee + quickPayCompanyShare - otherExpenses;

  const marginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
  const rpm = miles > 0 ? grossRevenue / miles : 0;

  return {
    grossRevenue,
    carrierPay,
    grossMargin,
    standardFactoringFee,
    quickPayApplied,
    quickPayDeduction,
    quickPayFactoringShare,
    quickPayCompanyShare,
    finalCarrierPay,
    otherExpenses,
    netProfit,
    marginPct,
    rpm,
    rates,
  };
}
