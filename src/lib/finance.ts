// Centralized financial calculation engine.
// Percentages are fixed business rules and MUST NOT be overridden anywhere.
export const STANDARD_FACTORING_RATE = 0.02; // 2% on broker margin, always
export const QUICK_PAY_RATE = 0.07;           // 7% of carrier pay, only if quick pay
export const QUICK_PAY_FACTORING_SHARE = 0.03; // 3% external (factoring co.)
export const QUICK_PAY_COMPANY_SHARE = 0.04;   // 4% internal profit

export interface FinancialInput {
  grossRevenue: number;
  carrierPay: number;
  otherExpenses?: number; // any non-percentage business expenses
  quickPay?: boolean;
  miles?: number;
}

export interface FinancialBreakdown {
  grossRevenue: number;
  carrierPay: number;
  grossMargin: number;
  standardFactoringFee: number; // 2% × grossMargin (always)
  quickPayApplied: boolean;
  quickPayDeduction: number;    // 7% × carrierPay
  quickPayFactoringShare: number; // 3% × carrierPay (external)
  quickPayCompanyShare: number;   // 4% × carrierPay (internal profit)
  finalCarrierPay: number;        // carrierPay − quickPayDeduction
  otherExpenses: number;
  netProfit: number;
  marginPct: number;
  rpm: number;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function computeFinancials(input: FinancialInput): FinancialBreakdown {
  const grossRevenue = num(input.grossRevenue);
  const carrierPay = num(input.carrierPay);
  const otherExpenses = num(input.otherExpenses);
  const quickPayApplied = !!input.quickPay;
  const miles = num(input.miles);

  const grossMargin = grossRevenue - carrierPay;
  const standardFactoringFee = STANDARD_FACTORING_RATE * Math.max(0, grossMargin);

  const quickPayDeduction = quickPayApplied ? QUICK_PAY_RATE * carrierPay : 0;
  const quickPayFactoringShare = quickPayApplied ? QUICK_PAY_FACTORING_SHARE * carrierPay : 0;
  const quickPayCompanyShare = quickPayApplied ? QUICK_PAY_COMPANY_SHARE * carrierPay : 0;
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
  };
}
