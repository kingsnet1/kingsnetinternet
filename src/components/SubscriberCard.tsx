import { useState } from "react";
import { Check, Copy, MessageCircle, Pencil, Phone, RefreshCw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { sendVoucherSms } from "@/lib/sms.functions";
import { deleteCustomer } from "@/lib/customers.functions";
import { EditSubscriberDialog } from "@/components/EditSubscriberDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  daysRemaining,
  formatDate,
  normalisePhone,
  statusLabel,
  subscriptionStatus,
  type Customer,
  type Subscription,
} from "@/lib/subscriptions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const statusStyles: Record<string, string> = {
  active: "bg-success text-success-foreground",
  expiring: "bg-warning text-warning-foreground",
  expired: "bg-destructive text-destructive-foreground",
  cancelled: "bg-muted text-muted-foreground",
};

function CopyVoucher({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        toast.success("Voucher copied");
        setTimeout(() => setCopied(false), 1500);
      }}
      className="h-auto max-w-full justify-start whitespace-normal break-all rounded-md border border-border bg-muted px-2.5 py-1.5 text-left font-mono text-sm font-semibold shadow-none"
      aria-label={`Copy voucher ${code}`}
    >
      {code}
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </Button>
  );
}

export function SubscriberCard({
  customer,
  subscriptions,
  onRenew,
  onChanged,
  onDeleted,
}: {
  customer: Customer;
  subscriptions: Subscription[];
  onRenew: () => void;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const sorted = [...subscriptions].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const current = sorted[0];
  const history = sorted.slice(1);

  if (!current) return null;
  const status = subscriptionStatus(current);
  const remaining = daysRemaining(current.expiry_date);

  async function resend() {
    if (!current) return;
    setSending(true);
    const result = await sendVoucherSms({ data: { subscriptionId: current.id } });
    if (result.ok) toast.success(`Voucher re-sent via ${result.provider}.`);
    else toast.error(`Not sent: ${result.response}`);
    setSending(false);
    onChanged();
  }

  async function remove() {
    setDeleting(true);
    try {
      await deleteCustomer({ data: { customerId: customer.id } });
      toast.success("Subscriber deleted");
      onDeleted();
    } catch (err: any) {
      toast.error(err?.message || "Could not delete subscriber");
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  return (
    <Card
      className={`admin-subscriber admin-subscriber-${status} min-w-0 overflow-hidden rounded-lg p-0 shadow-none transition-shadow hover:shadow-soft`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border p-4 sm:p-5">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
              {customer.name
                .trim()
                .split(/\s+/)
                .map((part) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </span>
            <h3 className="truncate text-base font-semibold">{customer.name}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`tel:${customer.phone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-sm font-medium text-primary underline-offset-4 transition-colors hover:bg-secondary hover:underline"
              aria-label={`Call ${customer.phone}`}
            >
              <Phone className="size-3.5 shrink-0" />
              <span className="truncate">{customer.phone}</span>
            </a>
            <a
              href={`https://wa.me/${normalisePhone(customer.phone)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium transition-colors hover:bg-secondary"
              aria-label={`Message ${customer.phone} on WhatsApp`}
            >
              <MessageCircle className="size-3.5" /> WhatsApp
            </a>
          </div>
        </div>
        <Badge className={`${statusStyles[status]} shrink-0`}>{statusLabel(status)}</Badge>
      </div>

      <dl className="grid grid-cols-2 gap-4 p-4 sm:p-5">
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Voucher</dt>
          <dd className="mt-1">
            <CopyVoucher code={current.voucher_code} />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">WiFi</dt>
          <dd className="mt-1.5 truncate text-sm font-medium">
            {current.wifi_name || <span className="text-muted-foreground">—</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Phone model</dt>
          <dd className="mt-1.5 truncate text-sm font-medium">
            {customer.phone_model || <span className="text-muted-foreground">—</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">MAC address</dt>
          <dd className="mt-1.5 truncate font-mono text-sm font-medium">
            {customer.mac_address || <span className="font-sans text-muted-foreground">—</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Start date</dt>
          <dd className="mt-1.5 text-sm font-medium">{formatDate(current.start_date)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Expiry date</dt>
          <dd className="mt-1.5 text-sm font-medium">{formatDate(current.expiry_date)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Days remaining
          </dt>
          <dd className="mt-1.5 text-sm font-medium">
            {remaining >= 0 ? `${remaining} days` : `Expired ${Math.abs(remaining)} days ago`}
          </dd>
        </div>
      </dl>

      {history.length > 0 && (
        <div className="border-t border-border px-5 py-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Voucher history
          </p>
          <div className="space-y-1.5">
            {history.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
              >
                <span className="font-mono font-medium text-foreground">{sub.voucher_code}</span>
                <span>
                  {formatDate(sub.start_date)} → {formatDate(sub.expiry_date)}
                </span>
                <span>{statusLabel(subscriptionStatus(sub))}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-border bg-muted/40 px-5 py-3">
        <Button size="sm" onClick={onRenew}>
          <RefreshCw className="size-4" /> Record renewal
        </Button>
        <Button size="sm" variant="outline" onClick={resend} disabled={sending}>
          <Send className="size-4" /> {sending ? "Sending…" : "Resend voucher SMS"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          <Pencil className="size-4" /> Edit details
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
          disabled={deleting}
        >
          <Trash2 className="size-4" /> {deleting ? "Deleting…" : "Delete"}
        </Button>
      </div>

      {editing && (
        <EditSubscriberDialog
          open={editing}
          onOpenChange={setEditing}
          customer={customer}
          subscription={current}
          onSaved={onChanged}
        />
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete subscriber?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{customer.name}</strong>, all of their
              subscriptions, SMS logs and any assigned stock vouchers will be returned to available
              stock.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                remove();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
