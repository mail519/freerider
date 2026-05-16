import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }
    const token = authHeader.replace("Bearer ", "");

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);
    const adminId = userData.user.id;

    const admin = createClient(url, service);
    const { data: roleRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", adminId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) return json({ error: "Forbidden" }, 403);

    const body = await req.json();
    const { action, target_user_id, payload } = body ?? {};
    if (!action || !target_user_id) return json({ error: "Missing fields" }, 400);

    let result: any = {};

    if (action === "delete_user") {
      const confirm: string | undefined = payload?.confirm;
      if (confirm !== "SLET") {
        return json({ error: "Bekræftelse mangler" }, 400);
      }
      const { data: prof } = await admin.from("profiles").select("email").eq("id", target_user_id).maybeSingle();
      if (!prof) return json({ error: "Bruger findes ikke" }, 404);
      // Delete user data first (no FK cascades configured)
      await Promise.all([
        admin.from("trips").delete().eq("user_id", target_user_id),
        admin.from("kunder").delete().eq("user_id", target_user_id),
        admin.from("indstillinger").delete().eq("user_id", target_user_id),
        admin.from("odometer_readings").delete().eq("user_id", target_user_id),
        admin.from("manual_payments").delete().eq("user_id", target_user_id),
        admin.from("admin_notes").delete().eq("user_id", target_user_id),
        admin.from("user_roles").delete().eq("user_id", target_user_id),
      ]);
      await admin.from("profiles").delete().eq("id", target_user_id);
      const { error } = await admin.auth.admin.deleteUser(target_user_id);
      if (error) throw error;
      result = { deleted: true };
    } else if (action === "suspend") {
      const suspended = !!payload?.suspended;
      const { error: e1 } = await admin.auth.admin.updateUserById(target_user_id, {
        ban_duration: suspended ? "876000h" : "none",
      });
      if (e1) throw e1;
      await admin.from("profiles").update({ suspended }).eq("id", target_user_id);
      result = { suspended };
    } else if (action === "set_plan") {
      const plan = String(payload?.plan ?? "free");
      if (!["free", "trial", "pro", "cancelled"].includes(plan)) {
        return json({ error: "Invalid plan" }, 400);
      }
      const updates: any = { plan };
      if (plan === "trial" && payload?.trial_ends_at) updates.trial_ends_at = payload.trial_ends_at;
      const { error } = await admin.from("profiles").update(updates).eq("id", target_user_id);
      if (error) throw error;
      result = { plan };
    } else if (action === "reset_password") {
      const { data: prof } = await admin.from("profiles").select("email").eq("id", target_user_id).maybeSingle();
      if (!prof?.email) return json({ error: "No email" }, 400);
      const { error } = await admin.auth.resetPasswordForEmail(prof.email);
      if (error) throw error;
      result = { sent_to: prof.email };
    } else if (action === "add_admin") {
      const email: string = payload?.email;
      if (!email) return json({ error: "Email required" }, 400);
      const { data: prof } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
      if (!prof) return json({ error: "User not found" }, 404);
      await admin.from("user_roles").insert({ user_id: prof.id, role: "admin" });
      result = { added: prof.id };
    } else if (action === "remove_admin") {
      await admin.from("user_roles").delete().eq("user_id", target_user_id).eq("role", "admin");
      result = { removed: true };
    } else {
      return json({ error: "Unknown action" }, 400);
    }

    await admin.from("admin_actions").insert({
      admin_id: adminId,
      action,
      target_user_id,
      details: { payload, result },
    });

    return json({ ok: true, result });
  } catch (e: any) {
    console.error("admin-user-action error", e);
    return json({ error: e?.message || "Internal error" }, 500);
  }
});

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
