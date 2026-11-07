import { useMemo, useState } from "react";
import logoAsset from "@/assets/kobicity-logo.png.asset.json";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, LogOut, Megaphone, Plus, Settings, Store, Users, Wifi, WifiOff, Clock, Ticket } from "lucide-react";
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
import { BroadcastDialog } from "@/components/BroadcastDialog";
import { SubscriberCard } from "@/components/SubscriberCard";
import { VoucherStockPanel } from "@/components/VoucherStockPanel";
import { SalesPanel } from "@/components/SalesPanel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Subscriber Dashboard — KobicityWiFi Manager" },
      {
        name: "description",
        content:
          "Record WiFi vouchers, assign them to customers, send access codes by SMS and track 28-day subscription periods.",
      },
      { property: "og:title", content: "Subscriber Dashboard — KobicityWiFi Manager" },
      {
        property: "og:description",
        content:
          "Assign WiFi vouchers to customers, send them by SMS and track expiry with automatic reminders.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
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

  const statusRank: Record<ReturnType<typeof subscriptionStatus>, number> = {
    active: 0,
    expiring: 1,
    expired: 2,
    cancelled: 3,
  };

  const visible = customers
    .filter((c) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const vouchers = (byCustomer.get(c.id) ?? []).map((s) => s.voucher_code.toLowerCase());
      return (
        c.name.toLowerCase().includes(q) || c.phone.includes(q) || vouchers.some((v) => v.includes(q))
      );
    })
    .sort((a, b) => {
      const aSubs = byCustomer.get(a.id) ?? [];
      const bSubs = byCustomer.get(b.id) ?? [];
      const aLatest = [...aSubs].sort((x, y) => y.start_date.localeCompare(x.start_date))[0];
      const bLatest = [...bSubs].sort((x, y) => y.start_date.localeCompare(x.start_date))[0];
      const aStatus = aLatest ? subscriptionStatus(aLatest) : "cancelled";
      const bStatus = bLatest ? subscriptionStatus(bLatest) : "cancelled";
      const rankDiff = statusRank[aStatus] - statusRank[bStatus];
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name);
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
    toast.info("Checking for subscriptions that are due a reminder…");
    const result = await runRemindersNow({});
    toast.success(
      `Reminders: ${result.sent} sent, ${result.failed} failed, ${result.skipped} already sent.`,
    );
    refetch();
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background">
      <header className="bg-hero overflow-hidden text-sidebar-foreground">
                <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-5 sm:px-6 sm:pt-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card p-1">
                <img
                  src={logoAsset.url}
                  alt="KobicityWiFi Manager logo"
                  className="size-full object-contain"
                />
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-lg font-bold tracking-tight sm:text-2xl">KobicityWiFi Manager</h1>
                <p className="truncate text-xs opacity-70 sm:text-sm">
                  Manual vouchers · SMS delivery · expiry tracking
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="ghost"
                className="glass rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" size="icon" asChild aria-label="Open shop">
                <Link to="/">
                  <Store className="size-4" />
                </Link>
              </Button>
              <Button variant="ghost"
                className="glass rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" size="icon" asChild aria-label="Settings">
                <Link to="/settings">
                  <Settings className="size-4" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                className="glass rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                size="icon"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                setRenewing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" /> Add subscriber
            </Button>
            <Button variant="ghost"
                className="glass rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" size="sm" onClick={sendReminders}>
              <BellRing className="size-4" /> Send due reminders
            </Button>
            <Button variant="ghost"
                className="glass rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground" size="sm" onClick={() => setBroadcastOpen(true)}>
              <Megaphone className="size-4" /> Broadcast SMS
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="-mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {[
            { label: "Subscribers", value: stats.total, icon: Users, tone: "text-primary" },
            { label: "Active", value: stats.active, icon: Wifi, tone: "text-success" },
            { label: "Expiring soon", value: stats.expiring, icon: Clock, tone: "text-warning" },
            { label: "Expired", value: stats.expired, icon: WifiOff, tone: "text-destructive" },
            { label: "Vouchers in stock", value: availableStock.length, icon: Ticket, tone: "text-accent" },
          ].map((s, i) => (
            <Card
              key={s.label}
              style={{ animationDelay: `${i * 50}ms` }}
              className={`group relative animate-in fade-in slide-in-from-bottom-3 overflow-hidden p-4 transition-all hover:-translate-y-0.5 hover:shadow-glow sm:p-5 ${i === 4 ? "col-span-2 lg:col-span-1" : ""}`}
            >
              <s.icon className={`absolute -right-3 -top-3 size-16 opacity-10 transition-transform group-hover:scale-110 ${s.tone}`} />
              <span className={`flex size-8 items-center justify-center rounded-xl bg-muted ${s.tone}`}>
                <s.icon className="size-4" />
              </span>
              <p className="mt-3 truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {s.label}
              </p>
              <p className="font-display text-3xl font-bold tracking-tight">{s.value}</p>
            </Card>
          ))}
        </section>

        <Tabs defaultValue="subscribers">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabsList className="w-max">
              <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
              <TabsTrigger value="sales">Sales</TabsTrigger>
              <TabsTrigger value="stock">Voucher stock</TabsTrigger>
              <TabsTrigger value="sms">SMS history</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="subscribers" className="space-y-4 pt-4">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone or voucher…"
              className="w-full max-w-sm bg-card"
            />

            {isLoading && <p className="text-sm text-muted-foreground">Loading subscribers…</p>}

            {!isLoading && visible.length === 0 && (
              <Card className="rounded-2xl p-8 text-center sm:p-10">
                <p className="font-medium">No subscribers yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a subscriber and issue a voucher from stock — or type one in manually.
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
                onDeleted={() => refetch()}
              />
            ))}
          </TabsContent>

          <TabsContent value="sales" className="pt-4">
            <SalesPanel onChanged={() => refetch()} />
          </TabsContent>

          <TabsContent value="stock" className="pt-4">
            <VoucherStockPanel stock={stock} onChanged={() => refetch()} />
          </TabsContent>

          <TabsContent value="sms" className="pt-4">
            <Card className="divide-y divide-border overflow-hidden rounded-2xl">
              {logs.length === 0 && (
                <p className="p-6 text-sm text-muted-foreground">No messages sent yet.</p>
              )}
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{log.phone}</p>
                    <p className="break-words text-sm text-muted-foreground">{log.message}</p>
                  </div>
                  <div className="text-xs text-muted-foreground sm:text-right">
                    <p
                      className={
                        log.status === "sent"
                          ? "font-semibold text-foreground"
                          : "font-semibold text-destructive"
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
            {subscriptions.some((s) => daysRemaining(s.expiry_date) === 1)
              ? ", including tomorrow"
              : ""}
            .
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

      <BroadcastDialog
        open={broadcastOpen}
        onOpenChange={setBroadcastOpen}
        customers={customers}
        subscriptions={subscriptions}
        onSent={() => refetch()}
      />

    </div>
  );
}
