import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Check, Copy, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { checkOrder } from "@/lib/shop.functions";
import { formatDuration, formatPrice } from "@/lib/packages";
import { CAPTIVE_PORTAL_URL, copyVoucherAndRedirect } from "@/lib/voucher-redirect";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/order/$reference")({
  head: () => ({
    meta: [
      { title: "Your WiFi Voucher — KingsNetWifi" },
      { name: "description", content: "Payment status and your KingsNetWifi voucher code." },
      { property: "og:title", content: "Your WiFi Voucher — KingsNetWifi" },
      { property: "og:description", content: "Payment status and your KingsNetWifi voucher code." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://wifi.kingsnethost.com/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://wifi.kingsnethost.com/og-image.png" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

type Order = Awaited<ReturnType<typeof checkOrder>>;

function OrderPage() {
  const { reference } = Route.useParams();
  const check = useServerFn(checkOrder);
  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    let tries = 0;
    async function tick() {
      try {
        const o = await check({ data: { reference } });
        if (stop) return;
        setOrder(o);
        if (o && (o.status === "pending" || o.status === "paid") && tries++ < 60) setTimeout(tick, 4000);
      } catch {
        if (!stop) setOrder(null);
      }
    }
    void tick();
    return () => {
      stop = true;
    };
  }, [reference, check]);

  async function copy(code: string) {
    if (copying) return;
    setCopying(true);
    setCopyFailed(false);
    try {
      await copyVoucherAndRedirect(code, (value) => navigator.clipboard.writeText(value), (url) => {
        setCopied(true);
        toast.success("Voucher copied. Opening WiFi login…");
        window.location.assign(url);
      });
    } catch {
      setCopyFailed(true);
      toast.error("Could not copy the voucher. Copy the code manually, then open WiFi login below.");
    } finally {
      setCopying(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-hero px-4 py-10 text-sidebar-foreground">
      <div className="w-full max-w-md space-y-5">
        <Link to="/" className="inline-flex items-center gap-1 text-sm opacity-70 hover:opacity-100">
          <ArrowLeft className="size-4" /> Packages
        </Link>
        <div className="rounded-3xl bg-card p-6 text-card-foreground shadow-2xl">
          {order === undefined && (
            <Status icon={<Loader2 className="size-6 animate-spin" />} title="Checking payment…" />
          )}
          {order === null && (
            <Status icon={<AlertTriangle className="size-6" />} title="Order not found" text="Check the reference and try again." />
          )}
          {order && (order.status === "pending" || order.status === "paid") && (
            <Status
              icon={<Smartphone className="size-6 animate-pulse" />}
              title="Approve the MoMo prompt"
              text="Enter your MoMo PIN on your phone. This page updates by itself once payment is confirmed."
            />
          )}
          {order?.status === "failed" && (
            <Status icon={<AlertTriangle className="size-6" />} title="Payment not completed" text="No money was taken. You can go back and try again." />
          )}
          {order?.status === "no_stock" && (
            <Status
              icon={<AlertTriangle className="size-6" />}
              title="Payment received"
              text="We're issuing your voucher manually — you'll get it by SMS shortly. Keep your reference below."
            />
          )}
          {order?.status === "fulfilled" && order.voucher && (
            <div className="space-y-5 text-center">
              <span className="mx-auto flex size-14 animate-in zoom-in items-center justify-center rounded-full bg-success text-success-foreground">
                <Check className="size-7" />
              </span>
              <div>
                <h1 className="font-display text-xl font-semibold">You're all set!</h1>
                <p className="text-sm text-muted-foreground">
                  {order.packageName} · {formatDuration(order.durationMinutes)} · also sent by SMS to •••{order.phoneTail}
                </p>
              </div>
              <button
                type="button"
                aria-label="Copy voucher and open WiFi login"
                disabled={copying}
                onClick={() => copy(order.voucher!)}
                className="group w-full rounded-2xl border-2 border-dashed border-primary bg-muted px-4 py-5 transition-colors hover:bg-secondary"
              >
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Voucher code</p>
                <p className="mt-1 break-all font-mono text-3xl font-bold tracking-[0.2em]">{order.voucher}</p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-primary">
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copying ? "Copying…" : "Tap to copy & connect"}
                </p>
              </button>
              <p className="text-xs text-muted-foreground">
                After copying, you'll be taken to a.com. Paste your voucher there to connect to WiFi.
              </p>
              {copyFailed && (
                <div className="space-y-2 text-sm">
                  <p role="alert">Copy the voucher above manually before opening WiFi login.</p>
                  <Button asChild variant="outline">
                    <a href={CAPTIVE_PORTAL_URL} referrerPolicy="no-referrer">Open WiFi login</a>
                  </Button>
                </div>
              )}
            </div>
          )}
          {order && (
            <div className="mt-6 flex justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span className="font-mono">{order.reference}</span>
              <span>{formatPrice(order.amountPesewas)}</span>
            </div>
          )}
        </div>
        {order?.status === "failed" && (
          <Button asChild className="w-full">
            <Link to="/">Try again</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function Status({ icon, title, text }: { icon: React.ReactNode; title: string; text?: string }) {
  return (
    <div className="space-y-3 py-4 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
        {icon}
      </span>
      <h1 className="font-display text-xl font-semibold">{title}</h1>
      {text && <p className="text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}
