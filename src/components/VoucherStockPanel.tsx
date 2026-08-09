import { useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { VoucherStock } from "@/lib/subscriptions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export function VoucherStockPanel({
  stock,
  onChanged,
}: {
  stock: VoucherStock[];
  onChanged: () => void;
}) {
  const [bulk, setBulk] = useState("");
  const [saving, setSaving] = useState(false);

  const available = stock.filter((v) => !v.used);
  const used = stock.filter((v) => v.used);

  async function addCodes() {
    const codes = Array.from(
      new Set(
        bulk
          .split(/[\s,;]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
    if (codes.length === 0) {
      toast.error("Paste at least one voucher code.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("voucher_stock")
      .upsert(codes.map((code) => ({ code })), { onConflict: "code", ignoreDuplicates: true });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${codes.length} voucher code(s) added to stock.`);
    setBulk("");
    onChanged();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("voucher_stock").delete().eq("id", id);
    if (error) toast.error(error.message);
    else onChanged();
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <div className="space-y-2">
          <Label htmlFor="bulk">Add vouchers to stock</Label>
          <Textarea
            id="bulk"
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            rows={4}
            placeholder={"ABC123456\nDEF234567\nGHI345678"}
            className="font-mono"
          />
          <p className="text-xs text-muted-foreground">
            One code per line (commas and spaces also work). Duplicates are ignored.
          </p>
        </div>
        <Button size="sm" onClick={addCodes} disabled={saving}>
          <Upload className="size-4" /> {saving ? "Adding…" : "Add to stock"}
        </Button>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-medium">Available vouchers</p>
          <Badge className="bg-success text-success-foreground">{available.length} in stock</Badge>
        </div>
        {available.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No vouchers in stock. Add some above and they will be assigned automatically to new
            subscribers.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {available.map((v) => (
              <span
                key={v.id}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-sm tracking-widest"
              >
                {v.code}
                <button
                  type="button"
                  onClick={() => remove(v.id)}
                  aria-label={`Remove voucher ${v.code}`}
                  className="text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>

      {used.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 font-medium">Issued from stock ({used.length})</p>
          <div className="flex flex-wrap gap-2">
            {used.map((v) => (
              <span
                key={v.id}
                className="rounded-md border border-border px-2.5 py-1 font-mono text-sm tracking-widest text-muted-foreground line-through"
              >
                {v.code}
              </span>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
