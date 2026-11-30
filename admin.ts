import { createClient } from "@supabase/supabase-js";

/** Service-role client. Server only. Bypasses RLS, so always filter by user_id yourself. */
export function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
