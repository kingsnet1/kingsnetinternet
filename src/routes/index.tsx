import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, Clock, Loader2, Search, ShieldCheck, Smartphone, Sparkles, Wifi, Zap } from "lucide-react";
import { toast } from "sonner";
import { brandingQuery, useBranding } from "@/hooks/use-branding";
import { createOrder, listPublicPackages } from "@/lib/shop.functions";
import { formatDuration, formatPrice, NETWORKS, withFee } from "@/lib/packages";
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
      { title: "Buy WiFi Vouchers with Mobile Money — KingsNetWifi" },
      {
        name: "description",
        content:
          "Pick a KingsNetWifi package — 3 hours, 1 day, 1 week or 28 days — pay with MoMo and get your voucher instantly on screen and by SMS.",
      },
      { property: "og:title", content: "Buy WiFi Vouchers with Mobile Money — KingsNetWifi" },
      {
        property: "og:description",
        content: "Choose a package, pay with Mobile Money, get your WiFi code instantly.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://wifi.kingsnethost.com/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://wifi.kingsnethost.com/og-image.png" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(packagesQuery), context.queryClient.ensureQueryData(brandingQuery)]),
  component: Shop,
});

function Shop() {
  const { data } = useSuspenseQuery(packagesQuery);
  const brand = useBranding();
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

  const tiers = ["tier-1", "tier-2", "tier-3", "tier-4"];
  const popularIdx = data.packages.length > 1 ? Math.min(2, data.packages.length - 1) : -1;
  const perks = ["Instant code", "No account needed", "MTN · Telecel · AirtelTigo", "Code sent by SMS", "Fast & reliable", "24/7 access"];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-shop-bg text-shop-fg">
      <section className="relative overflow-hidden">
        <div className="shop-grid pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-primary/40 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 top-20 size-80 rounded-full bg-shop-glow/25 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 pt-5 sm:px-6">
          <nav className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center overflow-hidden rounded-xl bg-shop-fg p-1 shadow-glow">
                <img src={brand.logo} alt={`${brand.site_name} logo`} className="size-full object-contain" />
              </span>
              <span className="font-display text-lg font-bold">{brand.site_name}</span>
            </div>
            <Link to="/auth" className="rounded-full border border-shop-fg/15 px-3 py-1 text-xs opacity-70 transition hover:opacity-100">
              Admin
            </Link>
          </nav>

          <div className="grid items-center gap-8 pb-10 pt-10 md:grid-cols-[1.2fr_1fr] md:pb-16 md:pt-16">
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
              <p className="inline-flex items-center gap-2 rounded-full bg-shop-fg/10 px-3 py-1.5 text-xs font-medium backdrop-blur">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-shop-glow" />
                  <span className="relative inline-flex size-2 rounded-full bg-shop-glow" />
                </span>
                Hotspot online now
              </p>
              <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1] tracking-tight sm:text-7xl">
                <span className="text-shimmer">{brand.tagline}</span>
              </h1>
              <p className="mt-5 max-w-md text-base opacity-75 sm:text-lg">
                Pick a bundle, approve the prompt on your phone, and your code pops up instantly — plus a copy by SMS.
              </p>
              <a href="#packages" className="mt-7 inline-flex items-center gap-2 rounded-full bg-shop-fg px-6 py-3 text-sm font-bold text-shop-bg shadow-glow transition hover:-translate-y-0.5">
                See bundles <ArrowRight className="size-4" />
              </a>
            </div>

            <div className="relative mx-auto hidden size-64 items-center justify-center md:flex">
              {[0, 1, 2].map((i) => (
                <span key={i} className="animate-ring absolute size-32 rounded-full border-2 border-shop-glow/60" style={{ animationDelay: `${i}s` }} />
              ))}
              <div className="animate-float relative flex size-32 items-center justify-center rounded-[2rem] bg-gradient-primary shadow-glow">
                <Wifi className="size-16 text-primary-foreground" strokeWidth={2.5} />
              </div>
            </div>
          </div>
        </div>

        <div className="relative border-y border-shop-fg/10 bg-shop-surface/60 py-3 backdrop-blur">
          <div className="animate-marquee flex w-max gap-8 whitespace-nowrap text-sm font-medium">
            {[...perks, ...perks].map((t, i) => (
              <span key={i} className="flex items-center gap-2 opacity-80">
                <Sparkles className="size-3.5 text-shop-glow" /> {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        <section id="packages" className="scroll-mt-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-shop-glow">Step 1</p>
              <h2 className="font-display text-2xl font-bold sm:text-3xl">Choose your bundle</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {data.packages.map((p, i) => {
              const active = p.id === selected;
              const popular = i === popularIdx && p.available;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.available}
                  onClick={() => {
                    setSelected(p.id);
                    setTimeout(() => document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                  }}
                  style={{ animationDelay: `${i * 80}ms` }}
                  className={`${tiers[i % 4]} group relative flex min-h-44 animate-in fade-in slide-in-from-bottom-6 fill-mode-both flex-col overflow-hidden rounded-3xl p-4 text-left text-shop-fg transition-all duration-300 sm:min-h-52 sm:p-5 ${
                    active ? "-translate-y-1.5 scale-[1.02] shadow-glow ring-4 ring-shop-fg" : "hover:-translate-y-1.5 hover:shadow-glow"
                  } disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale disabled:hover:translate-y-0`}
                >
                  <span className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-shop-fg/15 transition-transform duration-500 group-hover:scale-150" />
                  <span className="pointer-events-none absolute -bottom-10 -left-6 size-24 rounded-full bg-shop-bg/15" />
                  <span className="relative flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-shop-fg/20 backdrop-blur">
                      <Clock className="size-4.5" />
                    </span>
                    {active ? (
                      <span className="flex size-7 items-center justify-center rounded-full bg-shop-fg text-shop-bg">
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    ) : popular ? (
                      <span className="rounded-full bg-shop-fg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-shop-bg">Popular</span>
                    ) : null}
                  </span>
                  <span className="relative mt-auto pt-6 text-sm font-semibold opacity-90">{p.name}</span>
                  <span className="relative font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {formatPrice(p.price_pesewas)}
                  </span>
                  <span className="relative mt-1 text-xs font-medium opacity-80">
                    {p.available ? `${formatDuration(p.duration_minutes)} of access` : "Sold out"}
                  </span>
                </button>
              );
            })}
            {data.packages.length === 0 && (
              <p className="col-span-full rounded-3xl bg-shop-surface p-8 text-center opacity-70">No packages on sale right now.</p>
            )}
          </div>
        </section>

        {pkg && (
          <section id="checkout" className="scroll-mt-6">
            <form
              onSubmit={pay}
              className="mx-auto max-w-xl animate-in fade-in zoom-in-95 slide-in-from-bottom-4 overflow-hidden rounded-[2rem] bg-card text-card-foreground shadow-glow"
            >
              <div className={`${tiers[data.packages.indexOf(pkg) % 4]} flex items-center justify-between gap-2 px-5 py-4 text-shop-fg sm:px-6`}>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-80">Step 2 · Checkout</p>
                  <p className="font-display text-xl font-bold">{pkg.name}</p>
                </div>
                <p className="font-display text-3xl font-extrabold">{formatPrice(withFee(pkg.price_pesewas, data.feePercent))}</p>
              </div>
              {data.feePercent > 0 && (
                <p className="px-5 pt-3 text-xs text-muted-foreground sm:px-6">
                  {formatPrice(pkg.price_pesewas)} + {data.feePercent}% transaction fee
                </p>
              )}
              <div className="space-y-4 p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="buyer-name">Your name</Label>
                    <Input id="buyer-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Ama Owusu" className="h-12 rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="buyer-phone">MoMo number</Label>
                    <Input id="buyer-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" maxLength={16} placeholder="0244123456" className="h-12 rounded-xl" />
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
                        className={`rounded-xl border-2 px-2 py-3 text-xs font-semibold transition-all sm:text-sm ${
                          network === n.value
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        }`}
                      >
                        {n.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Button type="submit" size="lg" className="h-14 w-full rounded-2xl text-base font-bold" disabled={busy || !data.gateway}>
                  {busy ? <Loader2 className="size-5 animate-spin" /> : <Smartphone className="size-5" />}
                  {data.gateway ? `Pay ${formatPrice(withFee(pkg.price_pesewas, data.feePercent))} with MoMo` : "Payments coming soon"}
                </Button>
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5" /> Secure payment · voucher sent to this number
                </p>
              </div>
            </form>
          </section>
        )}

        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-shop-glow">How it works</p>
          <h2 className="mb-5 font-display text-2xl font-bold sm:text-3xl">Online in 3 taps</h2>
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              { icon: Wifi, t: "Pick a bundle", d: "From a few hours to a full month.", tier: "tier-1" },
              { icon: Smartphone, t: "Pay with MoMo", d: "Approve the prompt on your phone.", tier: "tier-2" },
              { icon: Zap, t: "Connect", d: "Your code shows instantly and comes by SMS.", tier: "tier-3" },
            ].map((s, i) => (
              <div key={s.t} className="group flex items-start gap-4 rounded-3xl border border-shop-fg/10 bg-shop-surface p-5 transition hover:border-shop-fg/25">
                <span className={`${s.tier} flex size-12 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:rotate-6 group-hover:scale-110`}>
                  <s.icon className="size-5" />
                </span>
                <div>
                  <p className="font-display font-bold"><span className="opacity-50">0{i + 1}</span> {s.t}</p>
                  <p className="text-sm opacity-70">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-shop-fg/10 bg-shop-surface p-5 sm:p-8">
          <p className="font-display text-lg font-bold">Already paid?</p>
          <p className="mb-4 text-sm opacity-70">Closed the page? Find your code with your payment reference.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (lookup.trim()) navigate({ to: "/order/$reference", params: { reference: lookup.trim().toUpperCase() } });
            }}
            className="flex gap-2"
          >
            <Input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="e.g. KW…" className="h-12 rounded-xl border-shop-fg/15 bg-shop-bg text-shop-fg placeholder:text-shop-fg/40" />
            <Button type="submit" className="h-12 rounded-xl px-5">
              <Search className="size-4" /> Find
            </Button>
          </form>
        </section>

        <footer className="pb-4 text-center text-xs opacity-50">© {new Date().getFullYear()} {brand.site_name} · {brand.footer_text}
          {brand.support_phone && <> · Help: <a href={`tel:${brand.support_phone}`} className="underline">{brand.support_phone}</a></>}</footer>
      </main>
    </div>
  );
}
