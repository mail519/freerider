import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
  const token = authHeader.replace("Bearer ", "");
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: claims } = await userClient.auth.getClaims(token);
  if (!claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);
  const admin = createClient(url, service);
  const { data: roleRow } = await admin
    .from("user_roles").select("role")
    .eq("user_id", claims.claims.sub).eq("role", "admin").maybeSingle();
  if (!roleRow) return json({ error: "Forbidden" }, 403);

  const checks = await Promise.all([
    check("OpenAI Whisper API", async () => {
      const key = Deno.env.get("OPENAI_API_KEY");
      if (!key) throw new Error("API key missing");
      const r = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await r.text();
    }),
    check("OpenRouteService API", async () => {
      const key = Deno.env.get("OPENROUTESERVICE_API_KEY");
      if (!key) throw new Error("API key missing");
      const r = await fetch("https://api.openrouteservice.org/v2/health", {
        headers: { Authorization: key },
      }).catch(() => null);
      // ORS doesn't expose a real /health; do a lightweight geocode
      const r2 = await fetch(`https://api.openrouteservice.org/geocode/search?api_key=${key}&text=Copenhagen&size=1`);
      if (!r2.ok) throw new Error(`HTTP ${r2.status}`);
      await r2.text();
    }),
    check("Supabase connection", async () => {
      const { error } = await admin.from("profiles").select("id", { head: true, count: "exact" }).limit(1);
      if (error) throw error;
    }),
  ]);

  return json({ checks });
});

async function check(name: string, fn: () => Promise<void>) {
  const t0 = Date.now();
  try {
    await fn();
    return { name, ok: true, ms: Date.now() - t0 };
  } catch (e: any) {
    return { name, ok: false, error: e?.message || String(e), ms: Date.now() - t0 };
  }
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
