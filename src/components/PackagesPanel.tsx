import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Package as PackageIcon, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration, formatPrice, type Package } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const UNITS = [
  { v: 60, l: "hours" },
  { v: 1440, l: "days" },
  { v: 10080, l: "weeks" },
];

export function usePackages() {
  return useQuery({
    queryKey: ["packages"],
    queryFn: async () => {
      const { data, error } = await supabase.from("packages").select("*").order("sort");
      if (error) throw error;
      return (data ?? []) as Package[];
    },
  });
}

export function PackagesPanel() {
  const { data: pkgs = [], refetch } = usePackages();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("3");
  const [unit, setUnit] = useState(60);
  const [price, setPrice] = useState("");

  async function add() {
    const minutes = Math.round(Number(amount) * unit);
    const pesewas = Math.round(Number(price) * 100);
    if (!name.trim() || !minutes || !(pesewas >= 0) || price === "") {
      toast.error("Enter a name, duration and price.");
      return;
    }
    const { error } = await supabase.from("packages").insert({
      name: name.trim(),
      duration_minutes: minutes,
      price_pesewas: pesewas,
      sort: (pkgs.at(-1)?.sort ?? 0) + 1,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    setPrice("");
    refetch();
  }

  async function update(id: string, patch: Partial<Package>) {
    const { error } = await supabase.from("packages").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else refetch();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("packages").delete().eq("id", id);
    if (error) toast.error(error.message);
    else refetch();
  }

  return (
    <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <PackageIcon className="size-4 text-muted-foreground" />
        <p className="font-medium">Sale packages</p>
      </div>
      <div className="divide-y divide-border rounded-xl border border-border">
        {pkgs.map((p) => (
          <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
            <div className="min-w-0">
              <p className={`truncate text-sm font-medium ${p.active ? "" : "text-muted-foreground line-through"}`}>
                {p.name} · {formatDuration(p.duration_minutes)}
              </p>
              <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                GH₵
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  defaultValue={p.price_pesewas / 100}
                  onBlur={(e) => {
                    const v = Math.round(Number(e.target.value) * 100);
                    if (v !== p.price_pesewas) void update(p.id, { price_pesewas: v });
                  }}
                  className="h-7 w-20 text-xs"
                  aria-label={`Price for ${p.name}`}
                />
                <span className="ml-1">now {formatPrice(p.price_pesewas)}</span>
              </div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => update(p.id, { active: !p.active })} aria-label={p.active ? "Hide from shop" : "Show in shop"}>
                {p.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </Button>
              <Button size="icon" variant="ghost" onClick={() => remove(p.id)} aria-label={`Delete ${p.name}`}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="pkg-name">New package</Label>
          <Input id="pkg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2 weeks" />
        </div>
        <div className="flex gap-2">
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-20" aria-label="Duration" />
          <select value={unit} onChange={(e) => setUnit(Number(e.target.value))} className="h-9 rounded-md border border-input bg-background px-2 text-sm" aria-label="Unit">
            {UNITS.map((u) => (
              <option key={u.v} value={u.v}>{u.l}</option>
            ))}
          </select>
        </div>
        <Input type="number" min={0} step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="GH₵ price" className="sm:w-28" />
        <Button onClick={add}>
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </Card>
  );
}
