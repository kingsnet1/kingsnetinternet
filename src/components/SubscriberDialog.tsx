import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sendVoucherSms } from "@/lib/sms.functions";
import { DEFAULT_DURATION_DAYS, addDays, formatDate, toISODate } from "@/lib/subscriptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WifiNameSelect } from "@/components/WifiNameSelect";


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
  existing?: {
    id: string;
    name: string;
    phone: string;
    phone_model?: string | null;
    mac_address?: string | null;
  } | null;
  /** Unused voucher codes available for automatic assignment. */
  stock?: { id: string; code: string }[];
  onSaved: () => void;
};

export function SubscriberDialog({ open, onOpenChange, existing, stock = [], onSaved }: Props) {
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [phoneModel, setPhoneModel] = useState(existing?.phone_model ?? "");
  const [macAddress, setMacAddress] = useState(existing?.mac_address ?? "");
  const [voucher, setVoucher] = useState("");
  const [wifiName, setWifiName] = useState("");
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
    setPhoneModel(existing?.phone_model ?? "");
    setMacAddress(existing?.mac_address ?? "");
    setVoucher("");
    setWifiName("");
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
      const device = {
        phone_model: phoneModel.trim() || null,
        mac_address: macAddress.trim() || null,
      };

      if (!customerId) {
        const { data: found } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", phone.trim())
          .maybeSingle();

        if (found) {
          customerId = found.id;
          await supabase
            .from("customers")
            .update({ name: name.trim(), ...device })
            .eq("id", customerId);
        } else {
          const { data: created, error } = await supabase
            .from("customers")
            .insert({ name: name.trim(), phone: phone.trim(), ...device })
            .select("id")
            .single();
          if (error) throw error;
          customerId = created.id;
        }
      } else if (device.phone_model || device.mac_address) {
        await supabase.from("customers").update(device).eq("id", customerId);
      }

      const { data: sub, error: subError } = await supabase
        .from("subscriptions")
        .insert({
          customer_id: customerId!,
          voucher_code: code,
          wifi_name: wifiName.trim() || null,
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone-model">Phone model</Label>
              <Input
                id="phone-model"
                value={phoneModel}
                onChange={(e) => setPhoneModel(e.target.value)}
                placeholder="Samsung A14"
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mac">MAC address</Label>
              <Input
                id="mac"
                value={macAddress}
                onChange={(e) => setMacAddress(e.target.value.toUpperCase())}
                placeholder="AA:BB:CC:DD:EE:FF"
                maxLength={32}
                className="font-mono"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="voucher">WiFi voucher / access code</Label>

            {nextInStock && (
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setUseStock(true)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    useStock
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  From stock ({stock.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUseStock(false)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    !useStock
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Enter manually
                </button>
              </div>
            )}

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
                autoComplete="off"
              />
            )}
            <p className="text-xs text-muted-foreground">
              {autoAssign
                ? "Next voucher from stock — switch to “Enter manually” to type your own code."
                : "Type any voucher code you already have. If it exists in stock it is marked as used."}
            </p>
          </div>

          <WifiNameSelect value={wifiName} onChange={setWifiName} />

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
