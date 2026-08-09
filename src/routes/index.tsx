import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Settings, Wifi } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { runRemindersNow } from "@/lib/sms.functions";
import {
  daysRemaining,
  subscriptionStatus,
  type Customer,
  type SmsLog,
  type Subscription,
  type VoucherStock,
} from "@/lib/subscriptions";
import { SubscriberDialog } from "@/components/SubscriberDialog";
import { SubscriberCard } from "@/components/SubscriberCard";
import { VoucherStockPanel } from "@/components/VoucherStockPanel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "WiFi Voucher & Subscriber Manager" },
      {
        name: "description",
        content:
          "Record WiFi vouchers, assign them to customers, send access codes by SMS and track 28-day subscription periods.",
      },
      { property: "og:title", content: "WiFi Voucher & Subscriber Manager" },
      {
        property: "og:description",
        content:
          "Assign WiFi vouchers to customers, send them by SMS and track expiry with automatic reminders.",
      },
    ],
  }),
  component: Dashboard,
});

async function fetchData() {
  const [customers, subs, logs, stock] = await Promise.all([
    supabase.from("customers").select("*").order("created_at", { ascending: false }),
    supabase.from("subscriptions").select("*").order("start_date", { ascending: false }),
    supabase.from("sms_logs").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("voucher_stock").select("*").order("created_at", { ascending: true }),
  ]);
  if (customers.error) throw customers.error;
  return {
    customers: (customers.data ?? []) as Customer[],
    subscriptions: (subs.data ?? []) as Subscription[],
    logs: (logs.data ?? []) as SmsLog[],
    stock: (stock.data ?? []) as VoucherStock[],
  };
}

function Dashboard() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [renewing, setRenewing] = useState<Customer | null>(null);
  const [search, setSearch] = useState("");

  const { data, refetch, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: fetchData });

  const customers = data?.customers ?? [];
  const subscriptions = data?.subscriptions ?? [];
  const logs = data?.logs ?? [];
  const stock = data?.stock ?? [];
  const availableStock = stock.filter((v) => !v.used);

  const byCustomer = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const sub of subscriptions) {
      map.set(sub.customer_id, [...(map.get(sub.customer_id) ?? []), sub]);
    }
    return map;
  }, [subscriptions]);

  const visible = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const vouchers = (byCustomer.get(c.id) ?? []).map((s) => s.voucher_code.toLowerCase());
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      vouchers.some((v) => v.includes(q))
    );
  });

  const stats = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    for (const [, subs] of byCustomer) {
      const latest = [...subs].sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
      if (!latest) continue;
      const status = subscriptionStatus(latest);
      if (status === "active") active += 1;
      else if (status === "expiring") expiring += 1;
      else if (status === "expired") expired += 1;
    }
    return { active, expiring, expired, total: customers.length };
  }, [byCustomer, customers.length]);

  async function sendReminders() {
    toast.info("Checking for subscriptions expiring in 3 days or 1 day…");
    const result = await runRemindersNow({});
    toast.success(
      `Reminders: ${result.sent} sent, ${result.failed} failed, ${result.skipped} already sent.`,
    );
    refetch();
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sidebar-accent">
              <Wifi className="size-5 text-sidebar-primary" />
            </span>
            <div>
              <h1 className="text-xl font-semibold">WiFi Voucher Manager</h1>
              <p className="text-sm opacity-70">Manual vouchers · SMS delivery · 28-day tracking</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" asChild>
              <Link to="/settings">
                <Settings className="size-4" /> Settings
              </Link>
            </Button>
            <Button variant="secondary" size="sm" onClick={sendReminders}>
              Send due reminders
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setRenewing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" /> Add subscriber
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section className="grid gap-4 md:grid-cols-5 sm:grid-cols-2">
          {[
            { label: "Subscribers", value: stats.total },
            { label: "Active", value: stats.active },
            { label: "Expiring soon", value: stats.expiring },
            { label: "Expired", value: stats.expired },
            { label: "Vouchers in stock", value: availableStock.length },
          ].map((s) => (
            <Card key={s.label} className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-3xl font-semibold">{s.value}</p>
            </Card>
          ))}
        </section>

        <Tabs defaultValue="subscribers">
          <TabsList>
            <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
            <TabsTrigger value="stock">Voucher stock</TabsTrigger>
            <TabsTrigger value="sms">SMS history</TabsTrigger>
          </TabsList>

          <TabsContent value="subscribers" className="space-y-4 pt-4">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone or voucher…"
              className="max-w-sm bg-card"
            />

            {isLoading && <p className="text-sm text-muted-foreground">Loading subscribers…</p>}

            {!isLoading && visible.length === 0 && (
              <Card className="p-10 text-center">
                <p className="font-medium">No subscribers yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a subscriber and issue one of the vouchers you have in stock.
                </p>
              </Card>
            )}

            {visible.map((customer) => (
              <SubscriberCard
                key={customer.id}
                customer={customer}
                subscriptions={byCustomer.get(customer.id) ?? []}
                onRenew={() => {
                  setRenewing(customer);
                  setDialogOpen(true);
                }}
                onChanged={() => refetch()}
              />
            ))}
          </TabsContent>

          <TabsContent value="stock" className="pt-4">
            <VoucherStockPanel stock={stock} onChanged={() => refetch()} />
          </TabsContent>

          <TabsContent value="sms" className="pt-4">
            <Card className="divide-y divide-border">
              {logs.length === 0 && (
                <p className="p-6 text-sm text-muted-foreground">No messages sent yet.</p>
              )}
              {logs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium">{log.phone}</p>
                    <p className="text-sm text-muted-foreground">{log.message}</p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <p
                      className={
                        log.status === "sent" ? "font-semibold text-foreground" : "font-semibold text-destructive"
                      }
                    >
                      {log.status} · {log.kind}
                    </p>
                    <p>{new Date(log.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </Card>
          </TabsContent>
        </Tabs>

        {stats.expiring > 0 && (
          <p className="text-sm text-muted-foreground">
            {stats.expiring} subscription(s) expire within 3 days
            {subscriptions.some((s) => daysRemaining(s.expiry_date) === 1) ? ", including tomorrow" : ""}.
          </p>
        )}
      </main>

      <SubscriberDialog
        key={renewing?.id ?? "new"}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        existing={renewing}
        stock={availableStock}
        onSaved={() => refetch()}
      />
    </div>
  );
}
