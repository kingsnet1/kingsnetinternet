import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock, MessageSquareText, Plus, Send, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { getSmsSettings, saveSmsSettings, sendTestSms } from "@/lib/settings.functions";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WifiNetworksPanel } from "@/components/WifiNetworksPanel";
import { ChangePasswordPanel } from "@/components/ChangePasswordPanel";
import { PackagesPanel } from "@/components/PackagesPanel";
import { PaymentSettingsPanel } from "@/components/PaymentSettingsPanel";
import { BrandingPanel } from "@/components/BrandingPanel";
import { SplashPanel } from "@/components/SplashPanel";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Payment & SMS Settings — KingsNetWifi" },
      {
        name: "description",
        content:
          "Configure Paystack and JuniPay payments, SMS credentials, voucher packages and expiry reminders for KingsNetWifi.",
      },
      { property: "og:title", content: "Payment & SMS Settings — KingsNetWifi" },
      {
        property: "og:description",
        content: "Manage KingsNetWifi payments, SMS credentials, packages and reminder schedules.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const FIELDS = [
  { key: "arkesel_api_key", label: "Arkesel API key", secret: true, group: "Arkesel (primary)" },
  {
    key: "arkesel_sender_id",
    label: "Arkesel Sender ID",
    secret: false,
    group: "Arkesel (primary)",
  },
  { key: "nalo_auth_key", label: "Nalo auth key", secret: true, group: "Nalo (fallback)" },
  { key: "nalo_username", label: "Nalo username", secret: false, group: "Nalo (fallback)" },
  { key: "nalo_password", label: "Nalo password", secret: true, group: "Nalo (fallback)" },
  { key: "nalo_sender_id", label: "Nalo Sender ID", secret: false, group: "Nalo (fallback)" },
] as const;

const GROUPS = ["Arkesel (primary)", "Nalo (fallback)"];

function SettingsPage() {
  const { data, refetch, isLoading } = useQuery({
    queryKey: ["sms-settings"],
    queryFn: () => getSmsSettings({}),
  });
  const [values, setValues] = useState<Record<string, string>>({});
  const [testPhone, setTestPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Message + schedule settings are not secret, so they are edited in place.
  const [voucherTpl, setVoucherTpl] = useState("");
  const [reminderTpl, setReminderTpl] = useState("");
  const [adminTpl, setAdminTpl] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [reminderDays, setReminderDays] = useState("");
  const [sendTimes, setSendTimes] = useState<string[]>(["08:00", "19:00"]);
  const [savingSchedule, setSavingSchedule] = useState(false);

  useEffect(() => {
    if (!data) return;
    setVoucherTpl(data.voucher_template);
    setReminderTpl(data.reminder_template);
    setAdminTpl(data.admin_reminder_template);
    setAdminPhone(data.admin_phone ?? "");
    setReminderDays(data.reminder_days.join(", "));
    setSendTimes(data.reminder_send_times.length ? data.reminder_send_times : ["08:00", "19:00"]);
  }, [data]);

  const phone = testPhone || data?.test_phone || "";

  async function saveCredentials() {
    setSaving(true);
    const payload = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ""));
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

  async function saveMessaging() {
    const days = reminderDays
      .split(/[,\s]+/)
      .map((d) => Number(d.trim()))
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 90);

    if (days.length === 0) {
      toast.error("Enter at least one reminder day, e.g. 3, 1");
      return;
    }

    const validTimes = sendTimes.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
    if (validTimes.length === 0) {
      toast.error("Enter at least one valid send time, e.g. 08:00");
      return;
    }

    setSavingSchedule(true);
    try {
      await saveSmsSettings({
        data: {
          voucher_template: voucherTpl.trim(),
          reminder_template: reminderTpl.trim(),
          admin_reminder_template: adminTpl.trim(),
          admin_phone: adminPhone.trim(),
          reminder_days: days,
          reminder_send_times: validTimes,
        },
      });
      toast.success("Message templates and reminder schedule saved.");
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the schedule.");
    } finally {
      setSavingSchedule(false);
    }
  }

  function addSendTime() {
    setSendTimes((times) => [...times, "08:00"]);
  }

  function removeSendTime(index: number) {
    setSendTimes((times) => times.filter((_, i) => i !== index));
  }

  function updateSendTime(index: number, value: string) {
    setSendTimes((times) => times.map((t, i) => (i === index ? value : t)));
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

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background">
      <header className="bg-hero overflow-hidden text-sidebar-foreground">
        <div className="mx-auto grid max-w-3xl grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-5 sm:px-6 sm:py-6">
          <Link to="/admin" className="shrink-0 opacity-80 transition-opacity hover:opacity-100">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold sm:text-xl">Settings</h1>
            <p className="truncate text-xs opacity-70 sm:text-sm">
              Payments · packages · SMS · account
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <p className="flex items-start gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          Credentials are stored on the server only. They are never sent back to the browser — saved
          keys show as masked values, and leaving a field blank keeps the existing value.
        </p>

        {isLoading && <p className="text-sm text-muted-foreground">Loading settings…</p>}

        <BrandingPanel />
        <SplashPanel />
        <PaymentSettingsPanel />

        <ChangePasswordPanel />

        <PackagesPanel />

        <WifiNetworksPanel />

        {GROUPS.map((group) => (
          <Card key={group} className="space-y-4 rounded-2xl p-4 sm:p-5">
            <p className="font-medium">{group}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.filter((f) => f.group === group).map((f) => {
                const current = data?.[f.key as keyof typeof data] as string | null | undefined;
                return (
                  <div key={f.key} className="min-w-0 space-y-2">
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
            <Button
              onClick={saveCredentials}
              disabled={saving || Object.keys(values).length === 0}
            >
              {saving ? "Saving…" : "Save credentials"}
            </Button>
          </Card>
        ))}

        <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <MessageSquareText className="size-4 shrink-0 text-muted-foreground" />
            <p className="font-medium">Message templates</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Available placeholders: {TEMPLATE_PLACEHOLDERS.join(" ")}
          </p>
          <div className="space-y-2">
            <Label htmlFor="voucher-tpl">Voucher message</Label>
            <Textarea
              id="voucher-tpl"
              rows={3}
              value={voucherTpl}
              onChange={(e) => setVoucherTpl(e.target.value)}
              maxLength={600}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reminder-tpl">Expiry reminder message</Label>
            <Textarea
              id="reminder-tpl"
              rows={3}
              value={reminderTpl}
              onChange={(e) => setReminderTpl(e.target.value)}
              maxLength={600}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="admin-phone">Admin phone number (expiry alerts)</Label>
              <Input
                id="admin-phone"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="0244123456"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground">
                Leave blank to stop admin copies of expiry reminders.
              </p>
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="admin-tpl">Admin alert message</Label>
              <Textarea
                id="admin-tpl"
                rows={3}
                value={adminTpl}
                onChange={(e) => setAdminTpl(e.target.value)}
                maxLength={600}
              />
            </div>
          </div>



          <div className="flex items-center gap-2 pt-2">
            <Clock className="size-4 shrink-0 text-muted-foreground" />
            <p className="font-medium">Reminder schedule</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="reminder-days">Days before expiry</Label>
              <Input
                id="reminder-days"
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                placeholder="3, 1"
              />
              <p className="text-xs text-muted-foreground">
                Comma separated. A reminder goes out on each of these days.
              </p>
            </div>
            <div className="min-w-0 space-y-2">
              <Label>Send times (Ghana time)</Label>
              <div className="space-y-2">
                {sendTimes.map((time, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      id={`send-time-${index}`}
                      type="time"
                      value={time}
                      onChange={(e) => updateSendTime(index, e.target.value)}
                      className="flex-1"
                    />
                    {sendTimes.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeSendTime(index)}
                        aria-label="Remove send time"
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addSendTime}
                className="w-full"
              >
                <Plus className="mr-2 size-4" /> Add send time
              </Button>
              <p className="text-xs text-muted-foreground">
                Reminders are sent at the top of each configured hour.
              </p>
            </div>
          </div>
          <Button onClick={saveMessaging} disabled={savingSchedule}>
            {savingSchedule ? "Saving…" : "Save messages & schedule"}
          </Button>
        </Card>

        <Card className="space-y-3 rounded-2xl p-4 sm:p-5">
          <p className="font-medium">Send a test SMS</p>
          <p className="text-sm text-muted-foreground">
            Sends a verification message to your own phone and records the result in the SMS log.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 space-y-2">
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
