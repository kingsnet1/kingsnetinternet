import { useMemo, useState } from "react";
import { useBranding } from "@/hooks/use-branding";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BellRing,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Users,
  Wifi,
  WifiOff,
  Clock,
  Ticket,
} from "lucide-react";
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
      { title: "Subscriber Dashboard — KingsNetWifi Manager" },
      {
        name: "description",
        content:
          "Record WiFi vouchers, assign them to customers, send access codes by SMS and track 28-day subscription periods.",
      },
      { property: "og:title", content: "Subscriber Dashboard — KingsNetWifi Manager" },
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
  const brand = useBranding();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [renewing, setRenewing] = useState<Customer | null>(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("subscribers");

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
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        vouchers.some((v) => v.includes(q))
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
    <div className="admin-dashboard min-h-screen w-full bg-background">
      <Tabs value={tab} onValueChange={setTab} className="admin-layout">
        <aside className="admin-sidebar">
          <div className="flex items-center gap-3 px-5 py-6">
            <img
              src={brand.logo}
              alt={`${brand.site_name} logo`}
              className="size-10 shrink-0 rounded-lg bg-card object-contain p-1"
            />
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold">{brand.site_name}</h1>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Business manager
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-2 border-y border-border px-5 py-4 lg:flex">
            <LayoutDashboard className="size-4 text-primary" />
            <span className="text-xs font-semibold">Your workspace</span>
          </div>
          <TabsList className="admin-nav">
            <TabsTrigger value="subscribers" className="admin-nav-item">
              <Users className="size-4" />
              <span>Subscribers</span>
              <span className="admin-nav-count">{stats.total}</span>
            </TabsTrigger>
            <TabsTrigger value="sales" className="admin-nav-item">
              <ShoppingBag className="size-4" />
              <span>Sales</span>
            </TabsTrigger>
            <TabsTrigger value="stock" className="admin-nav-item">
              <Ticket className="size-4" />
              <span>Vouchers</span>
              <span className="admin-nav-count">{availableStock.length}</span>
            </TabsTrigger>
            <TabsTrigger value="sms" className="admin-nav-item">
              <MessageSquare className="size-4" />
              <span>SMS history</span>
            </TabsTrigger>
          </TabsList>
          <div className="mt-auto hidden space-y-1 border-t border-border p-4 lg:block">
            <Button variant="ghost" asChild className="w-full justify-start">
              <Link to="/">
                <Store /> Open storefront <ArrowUpRight className="ml-auto" />
              </Link>
            </Button>
            <Button variant="ghost" asChild className="w-full justify-start">
              <Link to="/settings">
                <Settings /> Settings
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={signOut}
              className="w-full justify-start text-muted-foreground"
            >
              <LogOut /> Sign out
            </Button>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-8">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <LayoutDashboard className="size-4" />
              <span>Workspace</span>
              <ChevronRight className="size-3" />
              <span className="font-semibold text-foreground">Overview</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-muted-foreground sm:block">Admin account</span>
              <span className="hidden size-8 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground sm:flex">
                K
              </span>
              <Button
                variant="ghost"
                size="icon"
                asChild
                aria-label="Open shop"
                title="Open shop"
                className="lg:hidden"
              >
                <Link to="/">
                  <Store />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                asChild
                aria-label="Settings"
                title="Settings"
                className="lg:hidden"
              >
                <Link to="/settings">
                  <Settings />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
                className="lg:hidden"
              >
                <LogOut />
              </Button>
            </div>
          </header>

          <main className="mx-auto max-w-[1440px] space-y-7 px-4 py-6 sm:px-8 sm:py-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary">
                  <span className="size-1.5 rounded-full bg-primary" /> KINGSNETWIFI CONTROL CENTRE
                </p>
                <h2 className="font-display text-3xl font-bold sm:text-4xl">
                  Business overview<span className="text-primary">.</span>
                </h2>
              </div>
              <Button
                onClick={() => {
                  setRenewing(null);
                  setDialogOpen(true);
                }}
                className="rounded-lg"
              >
                <Plus /> Add subscriber
              </Button>
            </div>

            <section aria-label="Subscription overview" className="admin-stats">
              {[
                {
                  label: "Subscribers",
                  value: stats.total,
                  icon: Users,
                  tone: "admin-stat-total",
                  detail: "Total customers",
                },
                {
                  label: "Active",
                  value: stats.active,
                  icon: Wifi,
                  tone: "admin-stat-active",
                  detail: "Access in progress",
                },
                {
                  label: "Expiring soon",
                  value: stats.expiring,
                  icon: Clock,
                  tone: "admin-stat-expiring",
                  detail: "Within 3 days",
                },
                {
                  label: "Expired",
                  value: stats.expired,
                  icon: WifiOff,
                  tone: "admin-stat-expired",
                  detail: "Ready for renewal",
                },
                {
                  label: "Available vouchers",
                  value: availableStock.length,
                  icon: Ticket,
                  tone: "admin-stat-stock",
                  detail: "Ready to issue",
                },
              ].map((s) => (
                <Card key={s.label} className={`admin-stat ${s.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">{s.label}</p>
                    <s.icon className="size-4 opacity-70" />
                  </div>
                  <p className="my-3 font-display text-4xl font-bold">
                    {isLoading ? "—" : s.value}
                  </p>
                  <p className="text-[11px] opacity-70">{s.detail}</p>
                </Card>
              ))}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-card text-primary">
                  {tab === "subscribers" ? (
                    <Users className="size-5" />
                  ) : tab === "sales" ? (
                    <ShoppingBag className="size-5" />
                  ) : tab === "stock" ? (
                    <Ticket className="size-5" />
                  ) : (
                    <MessageSquare className="size-5" />
                  )}
                </span>
                <div>
                  <h2 className="text-lg font-bold">
                    {tab === "subscribers"
                      ? "Subscribers"
                      : tab === "sales"
                        ? "Online sales"
                        : tab === "stock"
                          ? "Voucher stock"
                          : "SMS history"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {tab === "subscribers"
                      ? `${stats.total} customers · ${stats.active} active subscriptions`
                      : tab === "stock"
                        ? `${availableStock.length} available codes`
                        : tab === "sms"
                          ? `${logs.length} recent messages`
                          : "Payments & issued vouchers"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={sendReminders} className="h-9 bg-card">
                  <BellRing className="size-4" /> Send due reminders
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBroadcastOpen(true)}
                  className="h-9"
                >
                  <Megaphone className="size-4" /> Broadcast SMS
                </Button>
              </div>
            </div>

            <TabsContent value="subscribers" className="space-y-5">
              <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone or voucher…"
                  aria-label="Search subscribers"
                  className="h-11 rounded-lg bg-card pl-10"
                />
              </div>
              {isLoading && <p className="text-sm text-muted-foreground">Loading subscribers…</p>}
              {!isLoading && visible.length === 0 && (
                <div className="py-12 text-center">
                  <Users className="mx-auto mb-4 size-8 text-muted-foreground" />
                  <p className="font-semibold">
                    {search ? "No matching subscribers" : "No subscribers yet"}
                  </p>
                </div>
              )}
              <div className="grid items-start gap-4 xl:grid-cols-2">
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
              </div>
            </TabsContent>
            <TabsContent value="sales">
              <SalesPanel onChanged={() => refetch()} />
            </TabsContent>
            <TabsContent value="stock">
              <VoucherStockPanel stock={stock} onChanged={() => refetch()} />
            </TabsContent>
            <TabsContent value="sms">
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {logs.length === 0 && (
                  <p className="p-6 text-sm text-muted-foreground">No messages sent yet.</p>
                )}
                {logs.map((log) => (
                  <div key={log.id} className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="min-w-0">
                      <p className="mb-1 text-sm font-semibold">{log.phone}</p>
                      <p className="break-words text-sm text-muted-foreground">{log.message}</p>
                    </div>
                    <div className="text-xs text-muted-foreground sm:text-right">
                      <p
                        className={
                          log.status === "sent"
                            ? "mb-1 font-semibold text-success"
                            : "mb-1 font-semibold text-destructive"
                        }
                      >
                        {log.status} · {log.kind}
                      </p>
                      <p>{new Date(log.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
            {stats.expiring > 0 && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="size-3.5 text-warning" />
                {stats.expiring} subscription(s) expire within 3 days
                {subscriptions.some((s) => daysRemaining(s.expiry_date) === 1)
                  ? ", including tomorrow"
                  : ""}
                .
              </p>
            )}
          </main>
        </div>
      </Tabs>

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
