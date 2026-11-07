import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Megaphone } from "lucide-react";
import { sendBroadcastSms } from "@/lib/sms.functions";
import {
  statusLabel,
  subscriptionStatus,
  type Customer,
  type Subscription,
  type SubscriptionStatus,
} from "@/lib/subscriptions";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CATEGORIES: SubscriptionStatus[] = ["active", "expiring", "expired", "cancelled"];

const DEFAULT_MESSAGE =
  "Hi {name}, your WiFi subscription on {wifi} expires on {expiry}. Please renew to stay connected.";

export function BroadcastDialog({
  open,
  onOpenChange,
  customers,
  subscriptions,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  subscriptions: Subscription[];
  onSent: () => void;
}) {
  const [selected, setSelected] = useState<SubscriptionStatus[]>(["expiring", "expired"]);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [sending, setSending] = useState(false);

  const counts = useMemo(() => {
    const tally: Record<SubscriptionStatus, number> = {
      active: 0,
      expiring: 0,
      expired: 0,
      cancelled: 0,
    };
    for (const customer of customers) {
      const subs = subscriptions
        .filter((s) => s.customer_id === customer.id)
        .sort((a, b) => b.start_date.localeCompare(a.start_date));
      const latest = subs[0];
      if (!latest) continue;
      tally[subscriptionStatus(latest)] += 1;
    }
    return tally;
  }, [customers, subscriptions]);

  const recipients = selected.reduce((sum, s) => sum + counts[s], 0);
  const allSelected = CATEGORIES.every((status) => selected.includes(status));
  const totalSubscribers = CATEGORIES.reduce((sum, status) => sum + counts[status], 0);

  function toggle(status: SubscriptionStatus) {
    setSelected((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    );
  }

  async function send() {
    if (selected.length === 0) {
      toast.error("Pick at least one category.");
      return;
    }
    if (!message.trim()) {
      toast.error("Write a message first.");
      return;
    }
    setSending(true);
    try {
      const result = await sendBroadcastSms({
        data: { statuses: selected, message: message.trim() },
      });
      if (result.recipients === 0) toast.info("No subscribers matched those categories.");
      else
        toast.success(
          `Broadcast: ${result.sent} sent, ${result.failed} failed of ${result.recipients}.`,
        );
      onSent();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send the broadcast.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="size-4" /> Broadcast SMS
          </DialogTitle>
          <DialogDescription>
            Choose which subscriber categories should receive this message.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Categories</Label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-card p-3 text-sm">
              <Checkbox
                checked={allSelected ? true : selected.length > 0 ? "indeterminate" : false}
                onCheckedChange={() => setSelected(allSelected ? [] : [...CATEGORIES])}
                disabled={sending}
              />
              <span>All subscribers <span className="text-muted-foreground">({totalSubscribers})</span></span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((status) => (
                <label
                  key={status}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-card p-3 text-sm"
                >
                  <Checkbox
                    checked={selected.includes(status)}
                    onCheckedChange={() => toggle(status)}
                    disabled={sending}
                  />
                  <span className="min-w-0 truncate">
                    {statusLabel(status)}{" "}
                    <span className="text-muted-foreground">({counts[status]})</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="broadcast-message">Message</Label>
            <Textarea
              id="broadcast-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type the message to send…"
            />
            <p className="text-xs text-muted-foreground">
              Placeholders: {TEMPLATE_PLACEHOLDERS.join(" ")} · {message.length} characters
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            This will text <span className="font-semibold text-foreground">{recipients}</span>{" "}
            subscriber(s).
          </p>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button onClick={send} disabled={sending || recipients === 0}>
            {sending ? "Sending…" : `Send to ${recipients}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
