import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/invoices")({ component: InvoicesPage });

function InvoicesPage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["invoices"],
    queryFn: async () => (await supabase.from("invoices").select("*, loads(load_number, customer_name)").order("issued_at", { ascending: false })).data ?? [],
  });

  const markPaid = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices"] }); toast.success("Invoice marked paid"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader title="Invoices" subtitle="Track payments on your loads" />
      <PageBody>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr><th className="text-left px-4 py-3">Load</th><th className="text-left">Customer</th><th className="text-right">Amount</th><th className="text-left">Issued</th><th className="text-left">Status</th><th></th></tr>
            </thead>
            <tbody>
              {(q.data ?? []).map((i) => {
                const l = (i as { loads?: { load_number?: string; customer_name?: string } }).loads;
                return (
                  <tr key={i.id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium">{l?.load_number || "—"}</td>
                    <td>{l?.customer_name || "—"}</td>
                    <td className="text-right">{fmtUSD(Number(i.amount))}</td>
                    <td className="text-muted-foreground">{new Date(i.issued_at).toLocaleDateString()}</td>
                    <td><StatusPill status={i.status} /></td>
                    <td className="pr-4 text-right">
                      {i.status === "pending" && <Button size="sm" variant="outline" onClick={() => markPaid.mutate(i.id)}>Mark paid</Button>}
                    </td>
                  </tr>
                );
              })}
              {(q.data ?? []).length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No invoices yet.</td></tr>}
            </tbody>
          </table>
        </Card>
      </PageBody>
    </>
  );
}
