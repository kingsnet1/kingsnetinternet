import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Copy } from "lucide-react";
import { toast } from "sonner";
import { getPaymentSettings, savePaymentSettings } from "@/lib/shop.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const SECRET_FIELDS = [
  { key: "paystack_secret_key", label: "Paystack secret key", gw: "paystack" },
  { key: "junipay_client_id", label: "JuniPay client ID", gw: "junipay" },
  { key: "junipay_token", label: "JuniPay Direct API Access Key", gw: "junipay" },
  { key: "junipay_private_key", label: "JuniPay RSA private key", gw: "junipay" },
] as const;

export function PaymentSettingsPanel() {
  const { data, refetch, isPending, error } = useQuery({ queryKey: ["payment-settings"], queryFn: () => getPaymentSettings() });
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const origin = "https://buywifi.lovable.app";

  async function save(patch: Record<string, unknown>) {
    setSaving(true);
    try {
      await savePaymentSettings({ data: patch });
      toast.success("Payment settings saved.");
      setValues({});
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  const hooks = [
    { l: "Paystack webhook URL", u: `${origin}/api/public/payments/paystack` },
    { l: "JuniPay callback URL", u: `${origin}/api/public/payments/junipay` },
  ];

  return (
    <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="size-4 text-muted-foreground" />
          <p className="font-medium">Online payments</p>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
          Buyers pay with: {data?.active ?? "none (shop closed)"}
        </span>
      </div>

      {isPending && <p className="text-sm text-muted-foreground">Loading payment settings…</p>}
      {error && (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>Could not load payment settings. {error.message}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
        </div>
      )}

      {(["paystack", "junipay"] as const).map((gw) => (
        <div key={gw} className="space-y-3 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium capitalize">{gw === "junipay" ? "JuniPay" : "Paystack"}</p>
            <Switch
              checked={!!data?.[`${gw}_enabled`]}
              disabled={saving || isPending || !!error}
              onCheckedChange={(v) => save({ [`${gw}_enabled`]: v })}
              aria-label={`Enable ${gw}`}
            />
          </div>
          {gw === "paystack" && (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>In your Paystack dashboard, open <strong className="text-foreground">Settings → API Keys & Webhooks</strong> and copy your Secret Key below.</p>
              <p>Use <code>sk_test_…</code> for testing or <code>sk_live_…</code> for real payments. This integration only needs the Secret Key, not the Public Key.</p>
            </div>
          )}
          {gw === "junipay" && data?.junipay_configuration_error && (
            <p role="alert" className="text-sm text-destructive">{data.junipay_configuration_error}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {SECRET_FIELDS.filter((f) => f.gw === gw).map((f) => (
              <div key={f.key} className="min-w-0 space-y-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                {f.key === "junipay_private_key" ? (
                  <Textarea
                    id={f.key}
                    autoComplete="off"
                    spellCheck={false}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    placeholder={data?.[f.key] ? "Replace saved RSA private key" : "Complete PEM private key, including BEGIN and END lines"}
                    className="min-h-32 font-mono text-xs"
                  />
                ) : <Input
                  id={f.key}
                  type={f.key === "junipay_client_id" ? "text" : "password"}
                  autoComplete="off"
                  value={values[f.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  placeholder={data?.[f.key] ? `Saved: ${data[f.key]}` : f.key === "paystack_secret_key" ? "sk_test_… or sk_live_…" : "Not set"}
                />}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="space-y-1.5">
        <Label htmlFor="shop-wifi">WiFi name on online sales</Label>
        <Input
          id="shop-wifi"
          value={values["wifi_name"] ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, wifi_name: e.target.value }))}
          placeholder={data?.wifi_name ? `Saved: ${data.wifi_name}` : "e.g. KingsNet-WiFi"}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fee-percent">Transaction fee (%) added to every payment</Label>
        <Input
          id="fee-percent"
          type="number"
          min={0}
          max={100}
          step="0.5"
          inputMode="decimal"
          value={values["fee_percent"] ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, fee_percent: e.target.value }))}
          placeholder={data ? `Current: ${data.fee_percent}%` : "10"}
        />
      </div>

      <Button onClick={() => {
        const { fee_percent, ...rest } = values;
        const patch: Record<string, unknown> = { ...rest };
        if (fee_percent !== undefined && fee_percent !== "") {
          const n = Number(fee_percent);
          if (!Number.isFinite(n) || n < 0 || n > 100) { toast.error("Fee must be between 0 and 100."); return; }
          patch["fee_percent"] = n;
        }
        void save(patch);
      }} disabled={saving || isPending || !!error || Object.keys(values).length === 0}>
        {saving ? "Saving…" : "Save payment settings"}
      </Button>

      <div className="space-y-2 rounded-xl bg-muted p-3">
        <p className="text-xs text-muted-foreground">Save your key, then enable Paystack above. Paste the Paystack webhook URL below into Paystack's Webhook URL field for the matching test or live mode.</p>
        {hooks.map((h) => (
          <Button
            key={h.l}
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(h.u);
                toast.success("Copied");
              } catch {
                toast.error("Could not copy. Select and copy the URL below.");
              }
            }}
            className="flex h-auto w-full items-center justify-between gap-2 whitespace-normal px-3 py-2 text-left text-xs"
          >
            <span className="min-w-0">
              <span className="block font-medium">{h.l}</span>
              <span className="block break-all font-mono text-muted-foreground">{h.u}</span>
            </span>
            <Copy className="size-3.5 shrink-0" />
          </Button>
        ))}
      </div>
    </Card>
  );
}
