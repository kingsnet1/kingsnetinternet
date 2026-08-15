/** Server-only guard: confirms the caller holds the admin role. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isAdminUser } from "./is-admin";

export async function assertAdmin(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const { isAdmin, error } = await isAdminUser(supabase, userId);
  if (error) throw new Error("Could not verify admin access");
  if (!isAdmin) throw new Error("Forbidden: admin access required");
}
