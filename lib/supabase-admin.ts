import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente con service role: SOLO para código de servidor (route handlers).
export const STORAGE_BUCKET = "media";

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPA_SUPABASE_URL!,
  process.env.SUPA_SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
