// Geocode addresses + compute driving distance via OpenRouteService.
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

const ORS_BASE = "https://api.openrouteservice.org";
const PHOTON = "https://photon.komoot.io/api/";

// Nordic + EU countries (ISO 3166-1 alpha-2)
const ALLOWED_COUNTRIES = [
  "DK","NO","SE","IS","FI",
  "AT","BE","BG","HR","CY","CZ","EE","FR","DE","GR","HU","IE","IT","LV","LT","LU",
  "MT","NL","PL","PT","RO","SK","SI","ES",
];
const ALLOWED_SET = new Set(ALLOWED_COUNTRIES);

async function geocode(q: string, key: string) {
  const url = `${ORS_BASE}/geocode/search?api_key=${encodeURIComponent(key)}&text=${encodeURIComponent(q)}&boundary.country=${ALLOWED_COUNTRIES.join(",")}&size=1`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Geocode fejlede (${r.status})`);
  const j = await r.json();
  const f = j.features?.[0];
  if (!f) return null;
  const [lng, lat] = f.geometry.coordinates;
  return { lat, lng, label: f.properties?.label as string };
}

async function geocodePoi(q: string) {
  const params = new URLSearchParams({ q, limit: "5", lat: "56.15", lon: "10.2" });
  const r = await fetch(`${PHOTON}?${params}`);
  if (!r.ok) return null;
  const f = (await r.json()).features?.find((x: any) => ALLOWED_SET.has(x.properties?.countrycode));
  if (!f) return null;
  const [lng, lat] = f.geometry.coordinates;
  const p = f.properties ?? {};
  const cityBits = [p.postcode, p.city ?? p.locality ?? p.district].filter(Boolean).join(" ");
  const label = [p.name, p.street, cityBits, p.country].filter(Boolean).join(", ");
  return { lat, lng, label: label || q };
}

type Coords = { lat: number; lng: number };
type Pt = { lat: number; lng: number; label: string };

function normalizeKnownDanishAddress(query: string): { label: string; query: string } | null {
  const q = query.toLowerCase();
  if (q.includes("spar nord") && q.includes("svendborg")) {
    return {
      label: "Spar Nord Bank, Møllergade 70, 5700 Svendborg",
      query: "Møllergade 70 5700 Svendborg",
    };
  }
  return null;
}

function validCoords(v: unknown): v is Coords {
  return !!v && typeof v === "object" && typeof (v as Coords).lat === "number" && typeof (v as Coords).lng === "number";
}

async function resolvePoint(addr: string, coords: unknown, key: string, useFoi = false): Promise<Pt | null> {
  if (validCoords(coords)) return { lat: coords.lat, lng: coords.lng, label: addr };
  const normalized = normalizeKnownDanishAddress(addr);
  if (useFoi) {
    const poi = await geocodePoi(normalized?.query ?? addr);
    if (poi) return { ...poi, label: normalized?.label ?? poi.label };
  }
  const point = await geocode(normalized?.query ?? addr, key);
  return point && normalized ? { ...point, label: normalized.label } : point;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const { fra, til, retur, fraCoords, tilCoords } = body;
    // stops: optional array of intermediate addresses (strings) between fra and til
    const stops: { addr: string; coords?: Coords }[] = Array.isArray(body.stops) ? body.stops : [];
    if (!fra || !til) {
      return new Response(JSON.stringify({ error: "fra og til påkrævet" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const KEY = Deno.env.get("OPENROUTESERVICE_API_KEY");
    if (!KEY) throw new Error("OPENROUTESERVICE_API_KEY mangler");

    const a = await resolvePoint(fra, fraCoords, KEY);
    const b = await resolvePoint(til, tilCoords, KEY, true);
    const mid: Pt[] = [];
    for (const s of stops) {
      const p = await resolvePoint(s.addr, s.coords, KEY, true);
      if (!p) {
        return new Response(JSON.stringify({ error: `Kunne ikke finde mellemstop: ${s.addr}` }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      mid.push(p);
    }
    if (!a || !b) {
      return new Response(JSON.stringify({ error: "Kunne ikke finde adresse", fra: !!a, til: !!b }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allPoints: Pt[] = [a, ...mid, b];
    const coords = allPoints.map((p) => [p.lng, p.lat]);
    const hasViaPoints = mid.length > 0;

    type RouteResult = { km: number; hasFerry: boolean; geometry: [number, number][] };

    async function fetchRoutes(opts: { avoidFerries?: boolean; alternatives?: boolean }): Promise<RouteResult[]> {
      const reqBody: any = { coordinates: coords, extra_info: ["waytype"], geometry: true };
      if (opts.avoidFerries) reqBody.options = { avoid_features: ["ferries"] };
      if (opts.alternatives && !hasViaPoints) {
        // More aggressive: more candidates, allow longer detours, less geometry overlap.
        reqBody.alternative_routes = { target_count: 3, weight_factor: 2.4, share_factor: 0.6 };
      }
      const r = await fetch(`${ORS_BASE}/v2/directions/driving-car/geojson`, {
        method: "POST",
        headers: { Authorization: KEY, "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });
      if (!r.ok) {
        const t = await r.text();
        console.error("ORS route error:", r.status, t, JSON.stringify(opts));
        return [];
      }
      const j = await r.json();
      const features = j.features ?? [];
      return features.map((feature: any) => {
        const meters = feature.properties?.summary?.distance ?? 0;
        const waytypes: number[][] = feature.properties?.extras?.waytype?.values ?? [];
        const hasFerry = waytypes.some((v) => v[2] === 10);
        const geometry: [number, number][] = (feature.geometry?.coordinates ?? []).map((c: number[]) => [c[1], c[0]]);
        return { km: meters / 1000, hasFerry, geometry };
      });
    }

    const [altRoutes, noFerryRoutes] = await Promise.all([
      fetchRoutes({ alternatives: true }),
      fetchRoutes({ avoidFerries: true }),
    ]);
    const allRoutes = [...altRoutes, ...noFerryRoutes];
    if (allRoutes.length === 0) throw new Error("Ruteberegning fejlede");

    const mult = retur ? 2 : 1;
    const round = (n: number) => Math.round(n * 10) / 10;

    type Alt = { label: string; km: number; type: string; geometry: [number, number][]; hasFerry: boolean };
    const all: Alt[] = allRoutes.map((r, i) => ({
      label: "", km: round(r.km * mult), type: `route_${i}`, geometry: r.geometry, hasFerry: r.hasFerry,
    }));

    // Dedup by geometry signature (sample of midpoints) so visually distinct routes are kept
    // even when km happens to be similar. Two routes count as duplicates only if their sampled
    // path is nearly identical.
    function geomSignature(g: [number, number][]): string {
      if (g.length === 0) return "";
      const samples = 8;
      const step = Math.max(1, Math.floor(g.length / samples));
      const pts: string[] = [];
      for (let i = 0; i < g.length; i += step) {
        const [lat, lng] = g[i];
        // round to ~1km grid so tiny differences don't create false uniqueness
        pts.push(`${lat.toFixed(2)},${lng.toFixed(2)}`);
      }
      return pts.join("|");
    }
    const seen = new Set<string>();
    const unique = all.filter((a) => {
      const k = geomSignature(a.geometry);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).sort((x, y) => x.km - y.km);

    const ferryAlts = unique.filter((a) => a.hasFerry);
    const roadAlts = unique.filter((a) => !a.hasFerry);
    const labelled: Alt[] = [];
    roadAlts.forEach((a, i) => labelled.push({ ...a, label: roadAlts.length > 1 ? `Vej/bro ${i + 1}` : "Via vej/bro" }));
    ferryAlts.forEach((a, i) => labelled.push({ ...a, label: ferryAlts.length > 1 ? `Færge ${i + 1}` : "Med færge" }));


    const primary = labelled[0] ?? all[0];
    const primaryKm = primary.km;
    const showAlternatives = labelled.length > 1;

    return new Response(JSON.stringify({
      km: primaryKm,
      fra: a, til: b,
      stops: mid,
      geometry: primary.geometry,
      primaryType: primary.type,
      alternatives: showAlternatives ? labelled : undefined,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("geocode-route error:", e);
    const msg = e instanceof Error ? e.message : "Ukendt fejl";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
