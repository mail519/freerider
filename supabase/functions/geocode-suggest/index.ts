// Address + POI autocomplete via Photon (OSM). Returns DK-only candidates,
// strongly biased to a city if one is mentioned in the query.
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

const PHOTON = "https://photon.komoot.io/api/";

// Nordic + EU countries (ISO 3166-1 alpha-2)
const ALLOWED_COUNTRIES = new Set([
  "DK","NO","SE","IS","FI",
  "AT","BE","BG","HR","CY","CZ","EE","FR","DE","GR","HU","IE","IT","LV","LT","LU",
  "MT","NL","PL","PT","RO","SK","SI","ES",
]);

type PhotonFeature = {
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    district?: string;
    locality?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    osm_key?: string;
    osm_value?: string;
    type?: string;
  };
  geometry: { coordinates: [number, number] };
};

function formatLabel(p: PhotonFeature["properties"]): string {
  const street = [p.street, p.housenumber].filter(Boolean).join(" ");
  const cityBits = [p.postcode, p.city ?? p.locality ?? p.district].filter(Boolean).join(" ");
  const head = p.name && p.name !== p.street ? p.name : street;
  const tail = [street && street !== head ? street : null, cityBits, p.country].filter(Boolean).join(", ");
  return [head, tail].filter(Boolean).join(", ");
}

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

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Try to detect a Danish city/place portion at the end of the query.
// Returns { core, place } where place is the city-ish suffix and core is the rest.
function splitCity(query: string): { core: string; place: string | null } {
  const words = query.trim().split(/\s+/);
  if (words.length < 2) return { core: query.trim(), place: null };
  // Prefer matching common multi-word place hints first
  const lower = query.toLowerCase();
  const hints = [
    "københavn centrum", "københavn k", "københavn ø", "københavn n", "københavn nv", "københavn s", "københavn sv", "københavn v",
    "københavn", "kbh centrum", "kbh", "frederiksberg", "aarhus c", "aarhus n", "aarhus v", "aarhus", "aalborg", "odense", "esbjerg",
    "horsens", "vejle", "kolding", "randers", "silkeborg", "herning", "roskilde", "helsingør", "næstved", "sønderborg", "skanderborg",
    "viborg", "holstebro", "skive", "fredericia", "haderslev", "hjørring", "frederikshavn", "hillerød", "lyngby", "ballerup", "glostrup",
    "tåstrup", "ishøj", "greve", "køge", "slagelse", "ringsted", "kalundborg", "holbæk", "sorø", "nykøbing", "rønne",
  ];
  for (const h of hints) {
    if (lower.endsWith(h)) {
      const core = query.slice(0, query.length - h.length).trim();
      return { core: core || query, place: query.slice(query.length - h.length) };
    }
  }
  // Fallback: last word as candidate place
  const place = words[words.length - 1];
  const core = words.slice(0, -1).join(" ");
  return { core, place };
}

async function geocodeCity(place: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const params = new URLSearchParams({ q: place, limit: "1", lang: "default" });
    params.set("lat", "56.0");
    params.set("lon", "10.5");
    const r = await fetch(`${PHOTON}?${params}`);
    if (!r.ok) return null;
    const j = await r.json();
    const feats: PhotonFeature[] = j.features ?? [];
    const hit = feats.find((f) => ALLOWED_COUNTRIES.has(f.properties?.countrycode ?? ""));
    if (!hit) return null;
    return { lat: hit.geometry.coordinates[1], lng: hit.geometry.coordinates[0] };
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { query, focus } = await req.json();
    if (!query || typeof query !== "string" || query.trim().length < 2) {
      return new Response(JSON.stringify({ candidates: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalized = normalizeKnownDanishAddress(query);
    const searchQuery = normalized?.query ?? query;

    // Determine a focus point: prefer detected city in query, then explicit focus, then DK fallback.
    const { place } = splitCity(searchQuery);
    let center: { lat: number; lng: number } | null = null;
    if (place) center = await geocodeCity(place);
    if (!center && focus?.lat && focus?.lng) center = { lat: focus.lat, lng: focus.lng };
    if (!center) center = { lat: 56.15, lng: 10.2 };

    const params = new URLSearchParams({
      q: searchQuery.trim(),
      limit: "25",
      lang: "default",
    });
    params.set("lat", String(center.lat));
    params.set("lon", String(center.lng));
    // Strong location bias so nearby results outrank distant ones
    params.set("location_bias_scale", "1.6");
    params.set("zoom", "14");

    const r = await fetch(`${PHOTON}?${params}`);
    if (!r.ok) throw new Error(`Photon fejlede (${r.status})`);
    const j = await r.json();
    const feats: PhotonFeature[] = j.features ?? [];

    const radiusKm = place ? 50 : 3000;

    const enriched = feats
      .filter((f) => ALLOWED_COUNTRIES.has(f.properties?.countrycode ?? ""))
      .map((f, index) => {
        const lat = f.geometry.coordinates[1];
        const lng = f.geometry.coordinates[0];
        return {
          label: index === 0 && normalized ? normalized.label : formatLabel(f.properties),
          name: f.properties.name,
          locality: f.properties.city ?? f.properties.locality,
          lat,
          lng,
          distance: haversineKm(center!, { lat, lng }),
        };
      })
      .filter((c) => c.distance <= radiusKm)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 8)
      .map(({ distance: _d, ...rest }) => rest);

    return new Response(JSON.stringify({ candidates: enriched }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("geocode-suggest error:", e);
    const msg = e instanceof Error ? e.message : "Ukendt fejl";
    return new Response(JSON.stringify({ error: msg, candidates: [] }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
