import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/packages";
import { recheckOrder } from "@/lib/shop.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STATUS_STYLE: Record<string, string> = {
  fulfilled: "bg-success text-success-foreground",
  paid: "bg-warning text-warning-foreground",
  no_stock: "bg-destructive text-destructive-foreground",
  pending: "bg-muted text-muted-foreground",
  failed: "bg-muted text-muted-foreground line-through",
};

export function SalesPanel({ onChanged }: { onChanged: () => void }) {
  const { data: orders = [], refetch } = useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data ?? [];
    },
  });

  const now = new Date();
  const today = now.toDateString();
  const paid = orders.filter((o) => o.status === "fulfilled" || o.status === "paid" || o.status === "no_stock");
  const sum = (list: typeof orders) => list.reduce((t, o) => t + o.amount_pesewas, 0);
  const todayTotal = sum(paid.filter((o) => new Date(o.created_at).toDateString() === today));
  const monthTotal = sum(
    paid.filter((o) => {
      const d = new Date(o.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }),
  );

  async function recheck(reference: string) {
    const r = await recheckOrder({ data: { reference } });
    toast.info(`Order is now: ${r.status}`);
    refetch();
    onChanged();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { l: "Today", v: formatPrice(todayTotal) },
          { l: "This month", v: formatPrice(monthTotal) },
          { l: "Paid orders", v: paid.length },
        ].map((s) => (
          <Card key={s.l} className="rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.l}</p>
            <p className="mt-1 text-xl font-semibold sm:text-2xl">{s.v}</p>
          </Card>
        ))}
      </div>
      <Card className="divide-y divide-border overflow-hidden rounded-2xl">
        {orders.length === 0 && <p className="p-6 text-sm text-muted-foreground">No online sales yet.</p>}
        {orders.map((o) => (
          <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {o.name} · {o.phone}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {o.package_name} · {formatPrice(o.amount_pesewas)} · {o.gateway} ·{" "}
                {new Date(o.created_at).toLocaleString()}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {o.reference}
                {o.voucher_code ? ` → ${o.voucher_code}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Badge className={STATUS_STYLE[o.status] ?? ""}>{o.status === "no_stock" ? "paid · no stock" : o.status}</Badge>
              {(o.status === "pending" || o.status === "no_stock" || o.status === "paid") && (
                <Button size="icon" variant="ghost" onClick={() => recheck(o.reference)} aria-label="Re-check order">
                  <RefreshCw className="size-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
