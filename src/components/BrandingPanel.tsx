import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImageUp, Loader2, Palette, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { saveBranding } from "@/lib/branding.functions";
import { useBranding } from "@/hooks/use-branding";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function BrandingPanel() {
  const branding = useBranding();
  const qc = useQueryClient();
  const save = useServerFn(saveBranding);
  const [form, setForm] = useState({ site_name: "", tagline: "", logo_url: "" as string, support_phone: "", footer_text: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({
      site_name: branding.site_name,
      tagline: branding.tagline,
      logo_url: branding.logo_url ?? "",
      support_phone: branding.support_phone ?? "",
      footer_text: branding.footer_text,
    });
  }, [branding.site_name, branding.tagline, branding.logo_url, branding.support_phone, branding.footer_text]);

  function pickLogo(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file"); return; }
    if (file.size > 300_000) { toast.error("Logo must be under 300KB"); return; }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logo_url: String(reader.result) }));
    reader.readAsDataURL(file);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await save({ data: { ...form, logo_url: form.logo_url || null, support_phone: form.support_phone || null } });
      await qc.invalidateQueries({ queryKey: ["branding"] });
      toast.success("Branding saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Palette className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold">Branding</h2>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-4">
          <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-card p-2">
            <img src={form.logo_url || branding.logo} alt="Logo preview" className="size-full object-contain" />
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" asChild>
              <label className="cursor-pointer">
                <ImageUp className="size-4" /> Upload logo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => pickLogo(e.target.files?.[0])} />
              </label>
            </Button>
            {form.logo_url && (
              <Button type="button" variant="ghost" onClick={() => setForm((f) => ({ ...f, logo_url: "" }))}>
                <RotateCcw className="size-4" /> Default
              </Button>
            )}
            <p className="w-full text-xs text-muted-foreground">PNG or SVG, under 300KB.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="b-name">Business name</Label>
            <Input id="b-name" required maxLength={60} value={form.site_name} onChange={(e) => setForm({ ...form, site_name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="b-phone">Support phone</Label>
            <Input id="b-phone" maxLength={30} value={form.support_phone} onChange={(e) => setForm({ ...form, support_phone: e.target.value })} placeholder="e.g. 0246229019" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="b-tag">Tagline (shop headline)</Label>
            <Input id="b-tag" maxLength={120} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="b-foot">Footer text</Label>
            <Input id="b-foot" maxLength={120} value={form.footer_text} onChange={(e) => setForm({ ...form, footer_text: e.target.value })} />
          </div>
        </div>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />} Save branding
        </Button>
      </form>
    </Card>
  );
}
