import { useEffect, useState } from "react";
import { usePackages } from "@/components/PackagesPanel";
import { packageDays } from "@/lib/packages";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { addDays, formatDate, type Customer, type Subscription } from "@/lib/subscriptions";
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
  customer: Customer;
  subscription: Subscription;
  onSaved: () => void;
};

export function EditSubscriberDialog({
  open,
  onOpenChange,
  customer,
  subscription,
  onSaved,
}: Props) {
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [phoneModel, setPhoneModel] = useState(customer.phone_model ?? "");
  const [macAddress, setMacAddress] = useState(customer.mac_address ?? "");
  const [voucher, setVoucher] = useState(subscription.voucher_code);
  const [wifiName, setWifiName] = useState(subscription.wifi_name ?? "");
  const [startDate, setStartDate] = useState(subscription.start_date);
  const [duration, setDuration] = useState(String(subscription.duration_days));
  const [saving, setSaving] = useState(false);
  const { data: pkgs = [] } = usePackages();
  const [pickPkg, setPickPkg] = useState("");
  const [pickId, setPickId] = useState("");
  const [codes, setCodes] = useState<{ id: string; code: string }[]>([]);

  useEffect(() => {
    setPickId("");
    if (!pickPkg) return setCodes([]);
    supabase
      .from("voucher_stock")
      .select("id, code")
      .eq("package_id", pickPkg)
      .eq("used", false)
      .order("created_at")
      .limit(200)
      .then(({ data }) => setCodes(data ?? []));
  }, [pickPkg]);

  function pickCode(id: string) {
    setPickId(id);
    const c = codes.find((x) => x.id === id);
    if (c) setVoucher(c.code);
    const p = pkgs.find((x) => x.id === pickPkg);
    const d = p ? packageDays(p.duration_minutes) : 0;
    if (d > 0) setDuration(String(d));
  }

  const days = Number(duration) || subscription.duration_days;
  const expiry = addDays(startDate, days);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !voucher.trim()) {
      toast.error("Name, phone number and voucher code are all required.");
      return;
    }
    setSaving(true);
    try {
      const { error: custError } = await supabase
        .from("customers")
        .update({
          name: name.trim(),
          phone: phone.trim(),
          phone_model: phoneModel.trim() || null,
          mac_address: macAddress.trim() || null,
        })
        .eq("id", customer.id);
      if (custError) throw custError;

      const { error: subError } = await supabase
        .from("subscriptions")
        .update({
          voucher_code: voucher.trim(),
          wifi_name: wifiName.trim() || null,
          start_date: startDate,
          duration_days: days,
          ...(pickId ? { package_id: pickPkg } : {}),
        })
        .eq("id", subscription.id);
      if (subError) throw subError;

      if (pickId) {
        const { error: stockError } = await supabase
          .from("voucher_stock")
          .update({ used: true, subscription_id: subscription.id, assigned_at: new Date().toISOString() })
          .eq("id", pickId)
          .eq("used", false);
        if (stockError) throw stockError;
      }

      toast.success("Subscriber details updated.");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit — {customer.name}</DialogTitle>
          <DialogDescription>
            Correct the customer details or the current subscription. No SMS is sent — use “Resend
            voucher SMS” if the customer needs the updated code.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Customer name</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone number</Label>
              <Input
                id="edit-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={20}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-phone-model">Phone model</Label>
              <Input
                id="edit-phone-model"
                value={phoneModel}
                onChange={(e) => setPhoneModel(e.target.value)}
                placeholder="Samsung A14"
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-mac">MAC address</Label>
              <Input
                id="edit-mac"
                value={macAddress}
                onChange={(e) => setMacAddress(e.target.value.toUpperCase())}
                placeholder="AA:BB:CC:DD:EE:FF"
                maxLength={32}
                className="font-mono"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-border p-3">
            <Label>Assign a new code from stock</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                aria-label="Plan"
                value={pickPkg}
                onChange={(e) => setPickPkg(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="">Choose plan…</option>
                {pkgs.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                aria-label="Voucher code"
                value={pickId}
                disabled={!pickPkg}
                onChange={(e) => pickCode(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 font-mono text-sm"
              >
                <option value="">
                  {pickPkg ? (codes.length ? `Choose code (${codes.length} left)…` : "No codes left") : "Choose code…"}
                </option>
                {codes.map((c) => (
                  <option key={c.id} value={c.id}>{c.code}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-voucher">WiFi voucher / access code</Label>
            <Input
              id="edit-voucher"
              value={voucher}
              onChange={(e) => setVoucher(e.target.value.toUpperCase())}
              maxLength={64}
              className="font-mono tracking-widest"
              autoComplete="off"
            />
          </div>

          <WifiNameSelect id="edit-wifi" value={wifiName} onChange={setWifiName} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="edit-start">Start date</Label>
              <Input
                id="edit-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="edit-duration">Duration (days)</Label>
              <Input
                id="edit-duration"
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
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
