import { useRef, useState } from "react";
import { Download, FileUp, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { VoucherStock } from "@/lib/subscriptions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { usePackages } from "@/components/PackagesPanel";
import { formatDuration } from "@/lib/packages";

function parseCodes(text: string) {
  return Array.from(
    new Set(
      text
        .split(/[\s,;]+/)
        .map((c) => c.trim().replace(/^"|"$/g, "").toUpperCase())
        .filter((c) => c && c !== "CODE"),
    ),
  );
}

export function VoucherStockPanel({
  stock,
  onChanged,
}: {
  stock: VoucherStock[];
  onChanged: () => void;
}) {
  const [bulk, setBulk] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: pkgs = [] } = usePackages();
  const [pkgId, setPkgId] = useState<string>("");
  const currentPkg = pkgId || pkgs[0]?.id || "";

  const query = search.trim().toUpperCase();
  const matches = query ? stock.filter((v) => v.code.toUpperCase().includes(query)) : [];
  const pkgName = (id: string | null) =>
    pkgs.find((p) => p.id === id)?.name ?? "No package";

  const inPkg = stock.filter((v) => (v.package_id ?? "") === currentPkg);
  const available = inPkg.filter((v) => !v.used);
  const used = inPkg.filter((v) => v.used);
  const countFor = (id: string) => stock.filter((v) => !v.used && v.package_id === id).length;

  async function saveCodes(codes: string[]) {
    if (codes.length === 0) {
      toast.error("No voucher codes found.");
      return false;
    }
    setSaving(true);
    const { error } = await supabase
      .from("voucher_stock")
      .upsert(codes.map((code) => ({ code, package_id: currentPkg || null })), {
        onConflict: "code",
        ignoreDuplicates: true,
      });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success(`${codes.length} voucher code(s) added to stock.`);
    onChanged();
    return true;
  }

  async function addCodes() {
    if (await saveCodes(parseCodes(bulk))) setBulk("");
  }

  async function importFile(file: File) {
    const text = await file.text();
    await saveCodes(parseCodes(text));
    if (fileRef.current) fileRef.current.value = "";
  }

  function exportCsv() {
    if (available.length === 0) {
      toast.error("No available vouchers to export.");
      return;
    }
    const csv = ["code", ...available.map((v) => v.code)].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `available-${pkgs.find((p) => p.id === currentPkg)?.name.replace(/\s+/g, "-") ?? "vouchers"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove(id: string) {
    const { error } = await supabase.from("voucher_stock").delete().eq("id", id);
    if (error) toast.error(error.message);
    else onChanged();
  }


  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search a voucher code to see its package…"
          className="bg-card pl-9 font-mono"
        />
      </div>

      {query && (
        <Card className="p-5">
          <p className="mb-3 font-medium">
            {matches.length === 0
              ? `No voucher matches “${search.trim()}”`
              : `${matches.length} voucher(s) matching “${search.trim()}”`}
          </p>
          {matches.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {matches.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    if (v.package_id) setPkgId(v.package_id);
                    setSearch("");
                  }}
                  title="Show this package"
                  className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1 text-sm transition-colors hover:border-primary"
                >
                  <span className="font-mono tracking-widest">{v.code}</span>
                  <Badge variant="secondary">{pkgName(v.package_id)}</Badge>
                  {v.used ? (
                    <span className="text-xs text-muted-foreground line-through">used</span>
                  ) : (
                    <span className="text-xs font-semibold text-success">available</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {pkgs.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPkgId(p.id)}
            className={`shrink-0 rounded-2xl border px-4 py-2 text-left transition-all ${
              p.id === currentPkg
                ? "border-primary bg-primary text-primary-foreground shadow-md"
                : "border-border bg-card hover:shadow-sm"
            }`}
          >
            <span className="block text-sm font-medium">{p.name}</span>
            <span className="block text-xs opacity-75">
              {countFor(p.id)} left · {formatDuration(p.duration_minutes)}
            </span>
          </button>
        ))}
      </div>
      <Card className="space-y-3 p-5">
        <div className="space-y-2">
          <Label htmlFor="bulk">
            Add vouchers to {pkgs.find((p) => p.id === currentPkg)?.name ?? "stock"}
          </Label>
          <Textarea
            id="bulk"
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            rows={4}
            placeholder={"ABC123456\nDEF234567\nGHI345678"}
            className="font-mono"
          />
          <p className="text-xs text-muted-foreground">
            One code per line (commas and spaces also work). Duplicates are ignored.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={addCodes} disabled={saving}>
            <Upload className="size-4" /> {saving ? "Adding…" : "Add to stock"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={saving}
            onClick={() => fileRef.current?.click()}
          >
            <FileUp className="size-4" /> Import CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={exportCsv}>
            <Download className="size-4" /> Export available
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importFile(file);
            }}
          />
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-medium">Available vouchers</p>
          <Badge className="bg-success text-success-foreground">{available.length} in stock</Badge>

        </div>
        {available.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No vouchers in stock. Add some above and they will be assigned automatically to new
            subscribers.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {available.map((v) => (
              <span
                key={v.id}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-sm tracking-widest"
              >
                {v.code}
                <button
                  type="button"
                  onClick={() => remove(v.id)}
                  aria-label={`Remove voucher ${v.code}`}
                  className="text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>

      {used.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 font-medium">Issued from stock ({used.length})</p>
          <div className="flex flex-wrap gap-2">
            {used.map((v) => (
              <span
                key={v.id}
                className="rounded-md border border-border px-2.5 py-1 font-mono text-sm tracking-widest text-muted-foreground line-through"
              >
                {v.code}
              </span>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
