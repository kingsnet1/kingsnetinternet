import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ImageUp, Loader2, RotateCcw, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { saveSplashScreens, SPLASH_SIZES } from "@/lib/splash.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

function render(img: HTMLImageElement, w: number, h: number, bg: string, scale: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const box = Math.min(w, h) * (scale / 100);
  const r = Math.min(box / img.width, box / img.height);
  const dw = img.width * r, dh = img.height * r;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return c.toDataURL("image/jpeg", 0.85);
}

export function SplashPanel() {
  const save = useServerFn(saveSplashScreens);
  const [src, setSrc] = useState("");
  const [bg, setBg] = useState("#0b2c6b");
  const [scale, setScale] = useState(60);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(Date.now());

  async function refresh(s = src, b = bg, sc = scale) {
    if (!s) return;
    const img = await loadImage(s);
    setPreview(render(img, 390, 844, b, sc));
  }

  function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file"); return; }
    if (file.size > 5_000_000) { toast.error("Image must be under 5MB"); return; }
    const r = new FileReader();
    r.onload = () => { const s = String(r.result); setSrc(s); void refresh(s); };
    r.readAsDataURL(file);
  }

  async function submit() {
    if (!src) { toast.error("Choose an image first"); return; }
    setBusy(true);
    try {
      const img = await loadImage(src);
      const images = SPLASH_SIZES.map((size) => {
        const [w = 0, h = 0] = size.split("x").map(Number);
        return { size, image: render(img, w, h, bg, scale) };
      });
      // Send in small batches to keep requests light.
      for (let i = 0; i < images.length; i += 2) await save({ data: { images: images.slice(i, i + 2) } });
      setVersion(Date.now());
      toast.success("Splash screen saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally { setBusy(false); }
  }

  async function reset() {
    setBusy(true);
    try {
      await save({ data: { images: [] } });
      setSrc(""); setPreview(""); setVersion(Date.now());
      toast.success("Default splash screen restored");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reset");
    } finally { setBusy(false); }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-2 flex items-center gap-2">
        <Smartphone className="size-5 text-primary" />
        <h2 className="font-display text-lg font-semibold">App splash screen</h2>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        Shown while the installed phone app opens. Pick an image (e.g. your logo), a background colour and size.
      </p>
      <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div>
            <Label htmlFor="splash-file">Image</Label>
            <label htmlFor="splash-file" className="mt-1 flex cursor-pointer items-center gap-2 rounded-md border border-dashed p-3 text-sm hover:bg-muted">
              <ImageUp className="size-4" /> {src ? "Change image" : "Choose image"}
            </label>
            <input id="splash-file" type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          <div className="flex items-end gap-3">
            <div>
              <Label htmlFor="splash-bg">Background</Label>
              <Input id="splash-bg" type="color" value={bg} className="mt-1 h-10 w-16 p-1"
                onChange={(e) => { setBg(e.target.value); void refresh(src, e.target.value); }} />
            </div>
            <div className="flex-1">
              <Label htmlFor="splash-scale">Image size ({scale}%)</Label>
              <input id="splash-scale" type="range" min={20} max={100} value={scale} className="mt-3 w-full"
                onChange={(e) => { const v = Number(e.target.value); setScale(v); void refresh(src, bg, v); }} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={submit} disabled={busy || !src}>
              {busy && <Loader2 className="mr-2 size-4 animate-spin" />} Save splash screen
            </Button>
            <Button type="button" variant="outline" onClick={reset} disabled={busy}>
              <RotateCcw className="mr-2 size-4" /> Use default
            </Button>
          </div>
        </div>
        <div className="mx-auto w-28 overflow-hidden rounded-xl border shadow-sm">
          <img src={preview || `/api/public/splash/1170x2532?v=${version}`} alt="Splash screen preview" className="block aspect-[390/844] w-full object-cover" />
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        People who already installed the app may need to remove and re-add it to see the new splash screen.
      </p>
    </Card>
  );
}
