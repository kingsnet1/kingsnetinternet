import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, Clock, Loader2, Search, ShieldCheck, Smartphone, Wifi, Zap } from "lucide-react";
import { toast } from "sonner";
import logoAsset from "@/assets/kobicity-logo.png.asset.json";
import { createOrder, listPublicPackages } from "@/lib/shop.functions";
import { formatDuration, formatPrice, NETWORKS } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const packagesQuery = queryOptions({
  queryKey: ["public-packages"],
  queryFn: () => listPublicPackages(),
  staleTime: 30_000,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Buy WiFi Vouchers with Mobile Money — KobicityWiFi" },
      {
        name: "description",
        content:
          "Pick a KobicityWiFi package — 3 hours, 1 day, 1 week or 28 days — pay with MoMo and get your voucher instantly on screen and by SMS.",
      },
      { property: "og:title", content: "Buy WiFi Vouchers with Mobile Money — KobicityWiFi" },
      {
        property: "og:description",
        content: "Choose a package, pay with Mobile Money, get your WiFi code instantly.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(packagesQuery),
  component: Shop,
});

function Shop() {
  const { data } = useSuspenseQuery(packagesQuery);
  const navigate = useNavigate();
  const order = useServerFn(createOrder);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]["value"]>("mtn");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState("");

  const pkg = data.packages.find((p) => p.id === selected);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!pkg) return;
    setBusy(true);
    try {
      const res = await order({
        data: { packageId: pkg.id, name, phone: phone.replace(/\s/g, ""), network },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.redirectUrl) window.location.href = res.redirectUrl;
      else navigate({ to: "/order/$reference", params: { reference: res.reference } });
    } catch {
      toast.error("Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background">
      <section className="relative overflow-hidden bg-sidebar text-sidebar-foreground">
        <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-sidebar-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 size-80 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6">
          <nav className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex size-10 items-center justify-center overflow-hidden rounded-xl bg-card p-1">
                <img src={logoAsset.url} alt="KobicityWiFi logo" className="size-full object-contain" />
              </span>
              <span className="font-display text-lg font-semibold">KobicityWiFi</span>
            </div>
            <Link to="/auth" className="text-xs opacity-60 transition-opacity hover:opacity-100">
              Admin
            </Link>
          </nav>
          <div className="mt-14 max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-sidebar-foreground/15 px-3 py-1 text-xs">
              <Zap className="size-3.5 text-sidebar-primary" /> Instant voucher · no account needed
            </p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Get online in <span className="text-sidebar-primary">under a minute.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base opacity-75 sm:text-lg">
              Choose a package, pay with Mobile Money and your WiFi code appears right here and in an
              SMS.
            </p>
          </div>
        </div>
      </section>

      <main className="relative mx-auto -mt-16 max-w-5xl space-y-10 px-4 pb-16 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {data.packages.map((p, i) => {
            const active = p.id === selected;
            return (
              <button
                key={p.id}
                type="button"
                disabled={!p.available}
                onClick={() => setSelected(p.id)}
                style={{ animationDelay: `${i * 60}ms` }}
                className={`group relative flex animate-in fade-in slide-in-from-bottom-4 flex-col rounded-3xl border bg-card p-4 text-left shadow-sm transition-all duration-300 sm:p-5 ${
                  active
                    ? "-translate-y-1 border-primary shadow-xl ring-2 ring-primary"
                    : "border-border hover:-translate-y-1 hover:shadow-lg"
                } disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0`}
              >
                <span className="flex items-center justify-between">
                  <Clock className="size-5 text-primary" />
                  {active && (
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3.5" />
                    </span>
                  )}
                </span>
                <span className="mt-6 text-sm text-muted-foreground">{p.name}</span>
                <span className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  {formatPrice(p.price_pesewas)}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {p.available ? `${formatDuration(p.duration_minutes)} of access` : "Sold out"}
                </span>
              </button>
            );
          })}
          {data.packages.length === 0 && (
            <p className="col-span-full rounded-3xl bg-card p-8 text-center text-muted-foreground">
              No packages on sale right now.
            </p>
          )}
        </div>

        {pkg && (
          <form
            onSubmit={pay}
            className="mx-auto max-w-xl animate-in fade-in slide-in-from-bottom-2 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-lg sm:p-6"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-xl font-semibold">{pkg.name}</p>
              <p className="font-display text-xl font-bold text-primary">{formatPrice(pkg.price_pesewas)}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="buyer-name">Your name</Label>
                <Input id="buyer-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Ama Owusu" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="buyer-phone">MoMo number</Label>
                <Input id="buyer-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" maxLength={16} placeholder="0244123456" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Network</Label>
              <div className="grid grid-cols-3 gap-2">
                {NETWORKS.map((n) => (
                  <button
                    key={n.value}
                    type="button"
                    onClick={() => setNetwork(n.value)}
                    className={`rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors sm:text-sm ${
                      network === n.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={busy || !data.gateway}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Smartphone className="size-4" />}
              {data.gateway ? `Pay ${formatPrice(pkg.price_pesewas)} with MoMo` : "Payments coming soon"}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Secure payment · voucher sent to this number
            </p>
          </form>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Wifi, t: "1. Pick a package", d: "From a few hours to a full month." },
            { icon: Smartphone, t: "2. Pay with MoMo", d: "Approve the prompt on your phone." },
            { icon: Zap, t: "3. Connect", d: "Your code shows instantly and comes by SMS." },
          ].map((s) => (
            <div key={s.t} className="rounded-3xl bg-secondary p-5 text-secondary-foreground">
              <s.icon className="size-5" />
              <p className="mt-3 font-semibold">{s.t}</p>
              <p className="text-sm opacity-75">{s.d}</p>
            </div>
          ))}
        </section>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (lookup.trim())
              navigate({ to: "/order/$reference", params: { reference: lookup.trim().toUpperCase() } });
          }}
          className="mx-auto flex max-w-md gap-2"
        >
          <Input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Payment reference, e.g. KW…" className="bg-card" />
          <Button type="submit" variant="secondary">
            <Search className="size-4" /> Find
          </Button>
        </form>
        <p className="-mt-6 text-center text-xs text-muted-foreground">
          Closed the page? Find your purchase with the reference. <ArrowRight className="inline size-3" />
        </p>
      </main>
    </div>
  );
}
