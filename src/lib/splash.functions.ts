import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const SPLASH_SIZES = ["1290x2796","1179x2556","1170x2532","1284x2778","1125x2436","828x1792","750x1334","2048x2732"] as const;

const schema = z.object({
  images: z.array(z.object({
    size: z.enum(SPLASH_SIZES),
    image: z.string().startsWith("data:image/").max(1_500_000),
  })).max(SPLASH_SIZES.length),
});

/** Admin only (RLS enforces admin role). Empty list resets to the default splash. */
export const saveSplashScreens = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }) => {
    if (data.images.length === 0) {
      const { error } = await context.supabase.from("splash_screens").delete().in("size", [...SPLASH_SIZES]);
      if (error) throw new Error("Could not reset splash screen");
      return { ok: true };
    }
    for (const img of data.images) {
      const { error } = await context.supabase
        .from("splash_screens")
        .upsert({ ...img, updated_at: new Date().toISOString() });
      if (error) throw new Error("Could not save splash screen");
    }
    return { ok: true };
  });
