import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { getSmsSettings, saveSmsSettings, sendTestSms } from "@/lib/settings.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "SMS Settings — WiFi Voucher Manager" },
      {
        name: "description",
        content:
          "Store your Arkesel and Nalo SMS credentials and Sender IDs, and send a test message to verify delivery.",
      },
      { property: "og:title", content: "SMS Settings — WiFi Voucher Manager" },
      {
        property: "og:description",
        content: "Configure Arkesel and Nalo SMS credentials and run a delivery test.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const FIELDS = [
  { key: "arkesel_api_key", label: "Arkesel API key", secret: true, group: "Arkesel (primary)" },
  { key: "arkesel_sender_id", label: "Arkesel Sender ID", secret: false, group: "Arkesel (primary)" },
  { key: "nalo_auth_key", label: "Nalo auth key", secret: true, group: "Nalo (fallback)" },
  { key: "nalo_username", label: "Nalo username", secret: false, group: "Nalo (fallback)" },
  { key: "nalo_password", label: "Nalo password", secret: true, group: "Nalo (fallback)" },
  { key: "nalo_sender_id", label: "Nalo Sender ID", secret: false, group: "Nalo (fallback)" },
] as const;

function SettingsPage() {
  const { data, refetch, isLoading } = useQuery({
    queryKey: ["sms-settings"],
    queryFn: () => getSmsSettings({}),
  });
  const [values, setValues] = useState<Record<string, string>>({});
  const [testPhone, setTestPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const phone = testPhone || data?.test_phone || "";

  async function save() {
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v.trim() !== ""),
    );
    try {
      await saveSmsSettings({ data: payload });
      toast.success("Credentials saved securely.");
      setValues({});
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the settings.");
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    if (!phone.trim()) {
      toast.error("Enter the phone number that should receive the test message.");
      return;
    }
    setTesting(true);
    try {
      await saveSmsSettings({ data: { test_phone: phone.trim() } });
      const result = await sendTestSms({ data: { phone: phone.trim() } });
      if (result.ok) toast.success(`Test message sent via ${result.provider}.`);
      else toast.error(`Test failed (${result.provider}): ${result.response}`);
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send the test message.");
    } finally {
      setTesting(false);
    }
  }

  const groups = ["Arkesel (primary)", "Nalo (fallback)"];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-6">
          <Link to="/" className="opacity-80 transition-opacity hover:opacity-100">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold">SMS settings</h1>
            <p className="text-sm opacity-70">Arkesel and Nalo credentials · delivery test</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-6 py-8">
        <p className="flex items-start gap-2 rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          Credentials are stored on the server only. They are never sent back to the browser — saved
          keys show as masked values, and leaving a field blank keeps the existing value.
        </p>

        {isLoading && <p className="text-sm text-muted-foreground">Loading settings…</p>}

        {groups.map((group) => (
          <Card key={group} className="space-y-4 p-5">
            <p className="font-medium">{group}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.filter((f) => f.group === group).map((f) => {
                const current = data?.[f.key as keyof typeof data] as string | null | undefined;
                return (
                  <div key={f.key} className="space-y-2">
                    <Label htmlFor={f.key}>{f.label}</Label>
                    <Input
                      id={f.key}
                      type={f.secret ? "password" : "text"}
                      autoComplete="off"
                      value={values[f.key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                      placeholder={current ? `Saved: ${current}` : "Not set"}
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        ))}

        <Button onClick={save} disabled={saving || Object.keys(values).length === 0}>
          {saving ? "Saving…" : "Save credentials"}
        </Button>

        <Card className="space-y-3 p-5">
          <p className="font-medium">Send a test SMS</p>
          <p className="text-sm text-muted-foreground">
            Sends a verification message to your own phone and records the result in the SMS log.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label htmlFor="test-phone">Your phone number</Label>
              <Input
                id="test-phone"
                value={phone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="0244123456"
                maxLength={20}
              />
            </div>
            <Button variant="outline" onClick={test} disabled={testing}>
              <Send className="size-4" /> {testing ? "Sending…" : "Send test SMS"}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
