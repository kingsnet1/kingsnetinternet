import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useBranding } from "@/hooks/use-branding";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isAdminUser } from "@/lib/is-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin Sign In — KingsNetWifi Manager" },
      {
        name: "description",
        content:
          "Secure administrator sign-in for the KingsNetWifi voucher and subscriber management system.",
      },
      { property: "og:title", content: "Admin Sign In — KingsNetWifi Manager" },
      {
        property: "og:description",
        content: "Restricted access. Administrators only.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://wifi.kingsnethost.com/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://wifi.kingsnethost.com/og-image.png" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      const { data } = await supabase.auth.getUser();
      const { isAdmin } = await isAdminUser(supabase, data.user!.id);
      if (!isAdmin) {
        await supabase.auth.signOut();
        throw new Error("This account does not have administrator access.");
      }
      toast.success("Welcome back.");
      navigate({ to: "/admin", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  const brand = useBranding();
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-hero px-4 py-10">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sidebar-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 size-80 rounded-full bg-primary/30 blur-3xl" />

      <main className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center text-sidebar-foreground">
          <span className="flex size-24 items-center justify-center rounded-2xl bg-card p-2 shadow-lg">
            <img
              src={brand.logo}
              alt={`${brand.site_name} logo`}
              className="size-full object-contain"
            />
          </span>
          <h1 className="text-2xl font-semibold">{brand.site_name} administrator sign-in</h1>
          <p className="text-sm opacity-70">Administrator access only</p>
        </div>

        <form
          onSubmit={signIn}
          className="space-y-4 rounded-3xl border border-border/40 bg-card p-6 shadow-2xl"
        >
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            <Lock className="size-4" /> {busy ? "Signing in…" : "Sign in"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Accounts are created by the system owner. Public sign-up is disabled.
          </p>
        </form>
      </main>
    </div>
  );
}
