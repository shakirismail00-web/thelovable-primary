import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FINANCE_SETTINGS_KEY, useFinanceRates } from "@/hooks/use-finance-settings";
import { DEFAULT_FINANCE_RATES } from "@/lib/finance";
import { Save, RotateCcw, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/finance")({
  beforeLoad: ({ context }) => {
    const ctx = context as { auth?: { isSuperAdmin?: boolean } };
    if (ctx.auth && ctx.auth.isSuperAdmin === false) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: FinanceSettingsPage,
});

type Form = {
  standard: string;          // percentages as strings (e.g. "2", "7")
  quickPay: string;
  factoringShare: string;
  companyShare: string;
};

function FinanceSettingsPage() {
  const { isSuperAdmin } = useAuth();
  const rates = useFinanceRates();
  const qc = useQueryClient();

  const [form, setForm] = useState<Form>(() => ({
    standard: (rates.standardFactoringRate * 100).toString(),
    quickPay: (rates.quickPayRate * 100).toString(),
    factoringShare: (rates.quickPayFactoringShare * 100).toString(),
    companyShare: (rates.quickPayCompanyShare * 100).toString(),
  }));

  useEffect(() => {
    setForm({
      standard: (rates.standardFactoringRate * 100).toString(),
      quickPay: (rates.quickPayRate * 100).toString(),
      factoringShare: (rates.quickPayFactoringShare * 100).toString(),
      companyShare: (rates.quickPayCompanyShare * 100).toString(),
    });
  }, [rates.standardFactoringRate, rates.quickPayRate, rates.quickPayFactoringShare, rates.quickPayCompanyShare]);

  const num = (v: string) => Number(v);
  const validation = useMemo(() => {
    const vals = [form.standard, form.quickPay, form.factoringShare, form.companyShare].map(num);
    if (vals.some((v) => !Number.isFinite(v))) return "All fields must be numeric";
    if (vals.some((v) => v < 0)) return "Percentages cannot be negative";
    if (vals.some((v) => v > 100)) return "Percentages cannot exceed 100%";
    const splitSum = num(form.factoringShare) + num(form.companyShare);
    if (Math.abs(splitSum - num(form.quickPay)) > 1e-6) {
      return `Quick Pay split (${splitSum.toFixed(3)}%) must equal Quick Pay Rate (${num(form.quickPay).toFixed(3)}%)`;
    }
    return null;
  }, [form]);

  const save = useMutation({
    mutationFn: async () => {
      if (validation) throw new Error(validation);
      const { error } = await supabase
        .from("finance_settings")
        .update({
          standard_factoring_rate: num(form.standard) / 100,
          quick_pay_rate: num(form.quickPay) / 100,
          quick_pay_factoring_share: num(form.factoringShare) / 100,
          quick_pay_company_share: num(form.companyShare) / 100,
        })
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FINANCE_SETTINGS_KEY });
      toast.success("Settings updated — applied across all modules");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetToDefaults = () => {
    setForm({
      standard: (DEFAULT_FINANCE_RATES.standardFactoringRate * 100).toString(),
      quickPay: (DEFAULT_FINANCE_RATES.quickPayRate * 100).toString(),
      factoringShare: (DEFAULT_FINANCE_RATES.quickPayFactoringShare * 100).toString(),
      companyShare: (DEFAULT_FINANCE_RATES.quickPayCompanyShare * 100).toString(),
    });
  };

  if (!isSuperAdmin) {
    return (
      <>
        <PageHeader title="Accounts Settings" subtitle="Admin only" />
        <PageBody>
          <Card><CardContent className="p-6 text-muted-foreground">You don't have access to this page.</CardContent></Card>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Accounts Settings"
        subtitle="Configure company-wide financial percentages — applied in real time across Loads, Dispatch, Invoices, and Rate Confirmations"
      />
      <PageBody>
        <div className="grid gap-6 max-w-3xl">
          <Card>
            <CardHeader><CardTitle className="text-base">Standard Factoring (Broker Side)</CardTitle></CardHeader>
            <CardContent>
              <Label>Standard Factoring Rate</Label>
              <div className="flex items-center gap-2 mt-2 max-w-xs">
                <Input type="number" step="0.01" min="0" max="100" value={form.standard} onChange={(e) => setForm((f) => ({ ...f, standard: e.target.value }))} />
                <span className="text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">Always applied to broker margin (Gross Revenue − Carrier Pay).</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Quick Pay (Carrier Side)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Quick Pay Rate</Label>
                <div className="flex items-center gap-2 mt-2 max-w-xs">
                  <Input type="number" step="0.01" min="0" max="100" value={form.quickPay} onChange={(e) => setForm((f) => ({ ...f, quickPay: e.target.value }))} />
                  <span className="text-muted-foreground">%</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">Deducted from carrier pay when Quick Pay is enabled on a load.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border">
                <div>
                  <Label>Factoring Share (external)</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Input type="number" step="0.01" min="0" max="100" value={form.factoringShare} onChange={(e) => setForm((f) => ({ ...f, factoringShare: e.target.value }))} />
                    <span className="text-muted-foreground">%</span>
                  </div>
                </div>
                <div>
                  <Label>Company Share (internal profit)</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Input type="number" step="0.01" min="0" max="100" value={form.companyShare} onChange={(e) => setForm((f) => ({ ...f, companyShare: e.target.value }))} />
                    <span className="text-muted-foreground">%</span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Sum of shares must equal Quick Pay Rate. Currently:{" "}
                <span className="font-medium">{(num(form.factoringShare) + num(form.companyShare)).toFixed(3)}%</span>{" "}
                vs Quick Pay <span className="font-medium">{num(form.quickPay).toFixed(3)}%</span>
              </p>
            </CardContent>
          </Card>

          {validation && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5" />
              {validation}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button onClick={() => save.mutate()} disabled={!!validation || save.isPending}>
              <Save className="h-4 w-4 mr-1" />{save.isPending ? "Saving…" : "Save Settings"}
            </Button>
            <Button variant="outline" onClick={resetToDefaults}>
              <RotateCcw className="h-4 w-4 mr-1" />Reset to defaults (2% / 7% / 3% / 4%)
            </Button>
          </div>
        </div>
      </PageBody>
    </>
  );
}
