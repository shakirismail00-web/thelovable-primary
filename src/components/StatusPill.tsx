import { cn } from "@/lib/utils";

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-warning/15 text-warning",
    ready: "bg-primary/15 text-primary",
    ready_for_payment: "bg-primary/15 text-primary",
    awaiting_docs: "bg-warning/15 text-warning",
    in_transit: "bg-chart-3/20 text-chart-3",
    delivered: "bg-success/15 text-success",
    paid: "bg-success/15 text-success",
    cancelled: "bg-destructive/15 text-destructive",
    suspended: "bg-destructive/15 text-destructive",
    active: "bg-success/15 text-success",
    approved: "bg-success/15 text-success",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize", map[status] ?? "bg-muted text-muted-foreground")}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
