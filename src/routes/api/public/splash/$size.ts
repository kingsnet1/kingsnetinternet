import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/splash/$size")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const size = String(params.size).replace(/\.(png|jpg)$/, "");
        if (!/^\d{3,4}x\d{3,4}$/.test(size)) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("splash_screens").select("image").eq("size", size).maybeSingle();
        const m = data?.image?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
        if (!m) return new Response(null, { status: 302, headers: { Location: `/splash-${size}.png` } });
        const bin = Uint8Array.from(atob(m[2] ?? ""), (c) => c.charCodeAt(0));
        return new Response(bin, { headers: { "Content-Type": m[1] ?? "image/jpeg", "Cache-Control": "public, max-age=300" } });
      },
    },
  },
});
