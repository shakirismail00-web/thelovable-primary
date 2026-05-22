import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Returns commission_pct for a given user. Allowed only when the caller is
// the user themselves, or a super admin. Anyone else gets 0.
export const getDispatcherCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ user_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    if (data.user_id !== userId) {
      const { data: role } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "super_admin")
        .maybeSingle();
      if (!role) return { commission_pct: 0 };
    }
    const { data: p, error } = await supabaseAdmin
      .from("profiles")
      .select("commission_pct")
      .eq("id", data.user_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { commission_pct: Number(p?.commission_pct ?? 0) };
  });
