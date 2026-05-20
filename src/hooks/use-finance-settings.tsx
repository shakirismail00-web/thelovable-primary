import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FinanceRates } from "@/lib/finance";
import { DEFAULT_FINANCE_RATES } from "@/lib/finance";

export const FINANCE_SETTINGS_KEY = ["finance-settings"];

export function useFinanceRates(): FinanceRates {
  const { data } = useQuery({
    queryKey: FINANCE_SETTINGS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("finance_settings")
        .select("standard_factoring_rate, quick_pay_rate, quick_pay_factoring_share, quick_pay_company_share")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });
  if (!data) return DEFAULT_FINANCE_RATES;
  return {
    standardFactoringRate: Number(data.standard_factoring_rate),
    quickPayRate: Number(data.quick_pay_rate),
    quickPayFactoringShare: Number(data.quick_pay_factoring_share),
    quickPayCompanyShare: Number(data.quick_pay_company_share),
  };
}
