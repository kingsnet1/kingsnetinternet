import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, Wifi } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type WifiNetwork = {
  id: string;
  name: string;
  active: boolean;
  created_at: string;
};

export async function fetchWifiNetworks() {
  const { data, error } = await supabase
    .from("wifi_networks")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw error;
  return (data ?? []) as WifiNetwork[];
}

export function useWifiNetworks() {
  return useQuery({ queryKey: ["wifi-networks"], queryFn: fetchWifiNetworks });
}

export function WifiNetworksPanel() {
  const { data: networks = [], refetch, isLoading } = useWifiNetworks();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return;
    setSaving(true);
    const { error } = await supabase.from("wifi_networks").insert({ name: value });
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23505" ? "That WiFi name already exists." : "Could not add the WiFi name.",
      );
      return;
    }
    setName("");
    toast.success(`“${value}” added.`);
    refetch();
  }

  async function toggle(net: WifiNetwork) {
    const { error } = await supabase
      .from("wifi_networks")
      .update({ active: !net.active })
      .eq("id", net.id);
    if (error) toast.error("Could not update the WiFi name.");
    refetch();
  }

  async function remove(net: WifiNetwork) {
    const { error } = await supabase.from("wifi_networks").delete().eq("id", net.id);
    if (error) toast.error("Could not remove the WiFi name.");
    else toast.success(`“${net.name}” removed.`);
    refetch();
  }

  return (
    <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Wifi className="size-4 text-muted-foreground" />
        <p className="font-medium">WiFi networks</p>
      </div>
      <p className="text-sm text-muted-foreground">
        Add the names of your WiFi networks here so you can pick one from a list when registering a
        subscriber. Inactive names stay on old records but are hidden from the picker.
      </p>

      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="wifi-name">WiFi / network name</Label>
          <Input
            id="wifi-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. KingsNet-Zone-1"
            maxLength={100}
          />
        </div>
        <Button type="submit" disabled={saving || !name.trim()}>
          <Plus className="size-4" /> Add
        </Button>
      </form>

      {isLoading && <p className="text-sm text-muted-foreground">Loading WiFi names…</p>}

      {!isLoading && networks.length === 0 && (
        <p className="text-sm text-muted-foreground">No WiFi names yet.</p>
      )}

      <div className="divide-y divide-border">
        {networks.map((net) => (
          <div key={net.id} className="flex items-center justify-between gap-3 py-2">
            <span
              className={`min-w-0 truncate text-sm font-medium ${
                net.active ? "" : "text-muted-foreground line-through"
              }`}
            >
              {net.name}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <Button size="sm" variant="ghost" onClick={() => toggle(net)}>
                {net.active ? "Deactivate" : "Activate"}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove ${net.name}`}
                onClick={() => remove(net)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
