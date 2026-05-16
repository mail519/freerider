import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const provided =
    req.headers.get("x-admin-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    new URL(req.url).searchParams.get("secret");

  const expected = Deno.env.get("ADMIN_EXPORT_SECRET");
  if (!expected || provided !== expected) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // All auth users (paginated)
    const authUsers: any[] = [];
    let page = 1;
    while (true) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      authUsers.push(...data.users);
      if (data.users.length < 1000) break;
      page++;
    }

    const { data: profiles, error: pErr } = await supabase.from("profiles").select("*");
    if (pErr) throw pErr;

    const { data: trips, error: tErr } = await supabase
      .from("trips")
      .select("user_id, km, beløb, dato, status, created_at");
    if (tErr) throw tErr;

    const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    const statsByUser = new Map<string, { trip_count: number; total_km: number; total_beløb: number; last_trip_at: string | null }>();
    for (const t of trips ?? []) {
      const s = statsByUser.get(t.user_id) ?? { trip_count: 0, total_km: 0, total_beløb: 0, last_trip_at: null as string | null };
      s.trip_count += 1;
      s.total_km += Number(t.km) || 0;
      s.total_beløb += Number(t.beløb) || 0;
      const ts = t.created_at || t.dato;
      if (!s.last_trip_at || (ts && ts > s.last_trip_at)) s.last_trip_at = ts;
      statsByUser.set(t.user_id, s);
    }

    const users = authUsers.map((u) => {
      const p: any = profileMap.get(u.id) ?? {};
      const s = statsByUser.get(u.id) ?? { trip_count: 0, total_km: 0, total_beløb: 0, last_trip_at: null };
      return {
        id: u.id,
        email: u.email ?? p.email ?? null,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        navn: p.navn ?? null,
        virksomhedsnavn: p.virksomhedsnavn ?? null,
        cvr: p.cvr ?? null,
        onboarding_completed: p.onboarding_completed ?? false,
        trip_count: s.trip_count,
        total_km: Math.round(s.total_km * 100) / 100,
        total_beløb: Math.round(s.total_beløb * 100) / 100,
        last_trip_at: s.last_trip_at,
      };
    });

    return new Response(
      JSON.stringify({
        generated_at: new Date().toISOString(),
        user_count: users.length,
        users,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
