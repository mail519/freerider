import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

interface ParsedTrip {
  dato: string;
  formål: string;
  kunde_navn: string | null;
  destination_raw: string;
  retur: boolean;
  km_estimat: number | null;
  usikkerhed: string[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { transcript, today } = await req.json();
    if (!transcript || typeof transcript !== "string") {
      return new Response(JSON.stringify({ error: "transcript påkrævet" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY mangler");

    const todayStr = today ?? new Date().toISOString().slice(0, 10);

    const systemPrompt = `Du er en assistent der udtrækker strukturerede data fra danske beskrivelser af kørsel.
Brugeren beskriver en tur de har kørt for arbejde. Returnér ALTID via tool-kaldet 'gem_tur'.

Dagens dato er ${todayStr} (ISO).

Regler for dato:
- "i dag" = dagens dato
- "i går" = dagen før
- "i forgårs" = to dage før
- "mandag", "tirsdag" osv. = seneste forgangne ugedag før i dag (ikke fremtidig)
- "d. 2. maj", "den anden maj", "2/5", "2. maj" = absolut dato i indeværende år (eller sidste år hvis i fremtiden)
- Returner altid ISO YYYY-MM-DD

Felter:
- formål: kort beskrivelse af hvad turen handlede om. Hvis brugeren siger "hos [firma]" og "talt med [personer]", skriv fx "Møde hos Sydbank med Lone Henriksen og Hans Jensen". Personnavne hører i formål, ikke som kunde.
- kunde_navn: KUN firmanavnet, fx "Spar Nord", "Sydbank", "Nordea". IKKE inkludér by. Brug kun personnavn her hvis der ikke er et firma/sted.
- destination_by: byen/stedet hvor turen gik hen, hvis nævnt (fx "Lyngby", "Sønderborg", "Horsens", "København", "Tromsø"). Null hvis ikke nævnt.
- destination_raw: kombinér firma + by til adressesøgning for SIDSTE/primære destination, fx "Spar Nord Lyngby", "Sydbank Sønderborg". Hvis kun by er nævnt: brug kun byen. Brug ikke mødeformål eller personnavne her.
- mellemstop: array af mellemstop MELLEM start og slutdestination, i rækkefølge. Hvert element er et objekt {addr, kunde_navn}. addr = firma+by eller bare by til adressesøgning. kunde_navn = KUN firmanavn hvis EKSPLICIT nævnt for det stop (fx "Sydbank i Sønderborg" → kunde_navn="Sydbank"), ellers null. Fx "kørte til Sydbank i Sønderborg, så Nordea Odense, så Vejle og hjem": destination_raw="Vejle", mellemstop=[{addr:"Sydbank Sønderborg",kunde_navn:"Sydbank"},{addr:"Nordea Odense",kunde_navn:"Nordea"}]. Hvis "hjem" er sidste stop: sæt retur=true og brug forrige stop som destination_raw (med dets kunde_navn som hovedkunde). Tom array hvis kun ét stop.
- retur: true hvis der køres tur-retur eller turen ender hjemme igen, false ellers
- km_estimat: kun hvis brugeren EKSPLICIT nævner antal km, ellers null
- usikkerhed: array af feltnavne hvor du er usikker

Navnekorrektion:
- Transskription kan høre danske navne forkert. Ret oplagte navne i kontekst, fx "hans yen" → "Hans Jensen".
- Sammenskrevne firmanavne skal splittes: "SparNord" → "Spar Nord", "DnBBank" → "DNB Bank".`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: transcript },
        ],
        tools: [{
          type: "function",
          function: {
            name: "gem_tur",
            description: "Gem den udtrukne tur",
            parameters: {
              type: "object",
              properties: {
                dato: { type: "string", description: "ISO dato YYYY-MM-DD" },
                formål: { type: "string" },
                kunde_navn: { type: ["string", "null"] },
                destination_by: { type: ["string", "null"] },
                destination_raw: { type: "string" },
                mellemstop: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      addr: { type: "string" },
                      kunde_navn: { type: ["string", "null"] },
                    },
                    required: ["addr"],
                    additionalProperties: false,
                  },
                },
                retur: { type: "boolean" },
                km_estimat: { type: ["number", "null"] },
                usikkerhed: { type: "array", items: { type: "string" } },
              },
              required: ["dato", "formål", "destination_raw", "retur", "usikkerhed"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "gem_tur" } },
      }),
    });

    if (!resp.ok) {
      if (resp.status === 429) {
        return new Response(JSON.stringify({ error: "For mange forespørgsler. Prøv igen om lidt." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (resp.status === 402) {
        return new Response(JSON.stringify({ error: "AI-kvoten er opbrugt. Tilføj credits i Lovable workspace." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await resp.text();
      console.error("AI gateway error:", resp.status, t);
      throw new Error("AI-kald fejlede");
    }

    const data = await resp.json();
    const call = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) throw new Error("Intet tool-call returneret");

    const parsed: ParsedTrip = JSON.parse(call.function.arguments);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("parse-trip error:", e);
    const msg = e instanceof Error ? e.message : "Ukendt fejl";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
