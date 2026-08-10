import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sendVoucherSms } from "@/lib/sms.functions";
import { DEFAULT_DURATION_DAYS, addDays, formatDate, toISODate } from "@/lib/subscriptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When renewing, the customer is fixed. */
  existing?: { id: string; name: string; phone: string } | null;
  /** Unused voucher codes available for automatic assignment. */
  stock?: { id: string; code: string }[];
  onSaved: () => void;
};

export function SubscriberDialog({ open, onOpenChange, existing, stock = [], onSaved }: Props) {
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [voucher, setVoucher] = useState("");
  const [useStock, setUseStock] = useState(true);
  const [startDate, setStartDate] = useState(toISODate(new Date()));
  const [duration, setDuration] = useState(String(DEFAULT_DURATION_DAYS));
  const [saving, setSaving] = useState(false);

  const days = Number(duration) || DEFAULT_DURATION_DAYS;
  const expiry = addDays(startDate, days);
  const nextInStock = stock[0];
  const autoAssign = useStock && !!nextInStock;

  function reset() {
    setName(existing?.name ?? "");
    setPhone(existing?.phone ?? "");
    setVoucher("");
    setUseStock(true);
    setStartDate(toISODate(new Date()));
    setDuration(String(DEFAULT_DURATION_DAYS));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = autoAssign ? nextInStock!.code : voucher.trim();
    if (!name.trim() || !phone.trim() || !code) {
      toast.error("Name, phone number and voucher code are all required.");
      return;
    }
    setSaving(true);
    try {
      let customerId = existing?.id;

      if (!customerId) {
        const { data: found } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", phone.trim())
          .maybeSingle();

        if (found) {
          customerId = found.id;
          await supabase.from("customers").update({ name: name.trim() }).eq("id", customerId);
        } else {
          const { data: created, error } = await supabase
            .from("customers")
            .insert({ name: name.trim(), phone: phone.trim() })
            .select("id")
            .single();
          if (error) throw error;
          customerId = created.id;
        }
      }

      const { data: sub, error: subError } = await supabase
        .from("subscriptions")
        .insert({
          customer_id: customerId!,
          voucher_code: code,
          start_date: startDate,
          duration_days: days,
        })
        .select("id")
        .single();
      if (subError) throw subError;

      if (autoAssign) {
        await supabase
          .from("voucher_stock")
          .update({ used: true, subscription_id: sub.id, assigned_at: new Date().toISOString() })
          .eq("id", nextInStock!.id);
      } else {
        // Mark a manually typed code as used if it happens to be in stock.
        await supabase
          .from("voucher_stock")
          .update({ used: true, subscription_id: sub.id, assigned_at: new Date().toISOString() })
          .eq("code", code)
          .eq("used", false);
      }

      toast.success("Subscription saved. Sending voucher by SMS…");
      onOpenChange(false);
      reset();
      onSaved();

      const result = await sendVoucherSms({ data: { subscriptionId: sub.id } });
      if (result.ok) toast.success(`Voucher sent to ${phone} via ${result.provider}.`);
      else toast.error(`Voucher SMS not sent: ${result.response}`);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the subscription.");
    } finally {
      setSaving(false);
    }
  }


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? `Renew — ${existing.name}` : "Add subscriber"}</DialogTitle>
          <DialogDescription>
            Enter a voucher you already have in stock. It is issued to the customer by SMS as soon
            as the subscription is saved.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Customer name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!!existing}
                placeholder="John Mensah"
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone number</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!!existing}
                placeholder="0244123456"
                maxLength={20}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="voucher">WiFi voucher / access code</Label>
              {nextInStock && (
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox
                    checked={useStock}
                    onCheckedChange={(v) => setUseStock(v === true)}
                    aria-label="Assign next voucher from stock"
                  />
                  Assign automatically from stock ({stock.length} available)
                </label>
              )}
            </div>
            {autoAssign ? (
              <p className="rounded-md border border-border bg-muted px-3 py-2 font-mono text-sm tracking-widest">
                {nextInStock!.code}
              </p>
            ) : (
              <Input
                id="voucher"
                value={voucher}
                onChange={(e) => setVoucher(e.target.value.toUpperCase())}
                placeholder="ABC123456"
                maxLength={64}
                className="font-mono tracking-widest"
              />
            )}
            {!nextInStock && (
              <p className="text-xs text-muted-foreground">
                No vouchers in stock — add some on the Voucher stock tab to have them assigned
                automatically.
              </p>
            )}
          </div>


          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="start">Start date</Label>
              <Input
                id="start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="duration">Duration (days)</Label>
              <Input
                id="duration"
                type="number"
                min={1}
                max={365}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {[7, 14, 28, 30, 60, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(String(d))}
                    className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                      days === d
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted text-muted-foreground hover:bg-secondary"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">
            Expires on <span className="font-semibold">{formatDate(expiry)}</span> ({days} days)
          </p>


          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save & send voucher"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
