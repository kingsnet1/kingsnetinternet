/** Checks the admin role by reading the caller's own role rows (RLS-protected). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function isAdminUser(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<{ isAdmin: boolean; error: boolean }> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return { isAdmin: Boolean(data), error: Boolean(error) };
}
