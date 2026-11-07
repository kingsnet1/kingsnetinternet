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
import { normalizePrivateKey, PRIVATE_KEY_ERROR } from "@/lib/payment-key";

const SECRET_FIELDS = [
  { key: "paystack_secret_key", label: "Paystack secret key", gw: "paystack" },
  { key: "junipay_client_id", label: "JuniPay client ID", gw: "junipay" },
  { key: "junipay_token", label: "JuniPay API token", gw: "junipay" },
  { key: "junipay_private_key", label: "JuniPay private key (optional)", gw: "junipay" },
] as const;

export function PaymentSettingsPanel() {
  const { data, refetch } = useQuery({ queryKey: ["payment-settings"], queryFn: () => getPaymentSettings() });
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  async function save(patch: Record<string, unknown>) {
    if (typeof patch["junipay_private_key"] === "string" && normalizePrivateKey(patch["junipay_private_key"]) === null) {
      setKeyError(PRIVATE_KEY_ERROR);
      return;
    }
    setSaving(true);
    try {
      const result = await savePaymentSettings({ data: patch });
      if (!result.ok) {
        setKeyError(result.error);
        return;
      }
      setKeyError(null);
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

      {(["paystack", "junipay"] as const).map((gw) => (
        <div key={gw} className="space-y-3 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium capitalize">{gw === "junipay" ? "JuniPay" : "Paystack"}</p>
            <Switch
              checked={!!data?.[`${gw}_enabled`]}
              onCheckedChange={(v) => save({ [`${gw}_enabled`]: v })}
              aria-label={`Enable ${gw}`}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {SECRET_FIELDS.filter((f) => f.gw === gw).map((f) => (
              <div key={f.key} className="min-w-0 space-y-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input
                  id={f.key}
                  type={f.key === "junipay_client_id" ? "text" : "password"}
                  autoComplete="off"
                  value={values[f.key] ?? ""}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, [f.key]: e.target.value }));
                    if (f.key === "junipay_private_key") setKeyError(null);
                  }}
                  aria-invalid={f.key === "junipay_private_key" && !!keyError}
                  aria-describedby={f.key === "junipay_private_key" && keyError ? "junipay-key-error" : undefined}
                  placeholder={data?.[f.key] ? `Saved: ${data[f.key]}` : "Not set"}
                />
                {f.key === "junipay_private_key" && keyError && (
                  <p id="junipay-key-error" role="alert" className="text-sm text-destructive">{keyError}</p>
                )}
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
          placeholder={data?.wifi_name ? `Saved: ${data.wifi_name}` : "e.g. Kobicity-WiFi"}
        />
      </div>

      <Button onClick={() => save(values)} disabled={saving || Object.keys(values).length === 0}>
        {saving ? "Saving…" : "Save payment settings"}
      </Button>

      <div className="space-y-2 rounded-xl bg-muted p-3">
        <p className="text-xs text-muted-foreground">Paste these into each gateway's dashboard (use your published site address):</p>
        {hooks.map((h) => (
          <button
            key={h.l}
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(h.u);
              toast.success("Copied");
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-left text-xs"
          >
            <span className="min-w-0">
              <span className="block font-medium">{h.l}</span>
              <span className="block truncate font-mono text-muted-foreground">{h.u}</span>
            </span>
            <Copy className="size-3.5 shrink-0" />
          </button>
        ))}
      </div>
    </Card>
  );
}
