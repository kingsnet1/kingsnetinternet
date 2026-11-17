import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Branding = {
  site_name: string;
  tagline: string;
  logo_url: string | null;
  support_phone: string | null;
  footer_text: string;
};

export const DEFAULT_BRANDING: Branding = {
  site_name: "KingsNetWifi",
  tagline: "Fast WiFi. Pay with MoMo.",
  logo_url: null,
  support_phone: null,
  footer_text: "Stay connected",
};

/** Public: branding shown on the shop, sign-in and admin pages. */
export const getBranding = createServerFn({ method: "GET" }).handler(async (): Promise<Branding> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("site_name, tagline, logo_url, support_phone, footer_text")
    .eq("id", 1)
    .maybeSingle();
  return { ...DEFAULT_BRANDING, ...(data ?? {}) };
});

const schema = z.object({
  site_name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(120),
  logo_url: z
    .string()
    .max(450_000, "Logo is too large — use an image under 300KB")
    .refine((v) => v === "" || v.startsWith("data:image/") || v.startsWith("https://"), "Invalid logo")
    .nullable(),
  support_phone: z.string().trim().max(30).nullable(),
  footer_text: z.string().trim().max(120),
});

/** Admin only (RLS enforces admin role). */
export const saveBranding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("site_settings")
      .upsert({ id: 1, ...data, logo_url: data.logo_url || null, updated_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw new Error("Could not save branding");
    return { ok: true };
  });
