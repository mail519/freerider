// Whisper transcription fallback. Accepts base64-encoded audio (webm/mp4/wav).
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { audio_base64, mime } = await req.json();
    if (!audio_base64 || typeof audio_base64 !== "string") {
      return new Response(JSON.stringify({ error: "audio_base64 påkrævet" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY mangler");

    // Decode base64 to bytes (chunked to avoid stack overflow)
    const binary = atob(audio_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    // Detect format from magic bytes (don't trust client mime header alone)
    let ext = "webm";
    let detectedMime = "audio/webm";
    if (bytes[0] === 0x1A && bytes[1] === 0x45 && bytes[2] === 0xDF && bytes[3] === 0xA3) {
      ext = "webm"; detectedMime = "audio/webm";
    } else if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
      ext = "mp4"; detectedMime = "audio/mp4";
    } else if (bytes[0] === 0x4F && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      ext = "ogg"; detectedMime = "audio/ogg";
    } else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      ext = "wav"; detectedMime = "audio/wav";
    } else {
      console.warn("Unrecognized audio header:", Array.from(bytes.slice(0, 16)).map((b) => b.toString(16)).join(" "));
      return new Response(JSON.stringify({ error: "Optagelsen var ufuldstændig. Prøv igen og tal i mindst et sekund." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const blob = new Blob([bytes], { type: detectedMime });

    const form = new FormData();
    form.append("file", blob, `audio.${ext}`);
    form.append("model", "whisper-1");
    form.append("language", "da");
    form.append("response_format", "json");
    form.append("temperature", "0");
    // Bias Whisper toward trip-logging vocabulary in Danish to reduce hallucinations on short/silent clips
    form.append(
      "prompt",
      "Erhvervskørsel, møde, kunde, adresse, by, dato, kørsel, revisor, Randers, Aarhus, København, Odense, Aalborg, Esbjerg, Horsens, Vejle, Kolding, Silkeborg, Herning, Roskilde, tur-retur, kilometer.",
    );

    const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: form,
    });

    if (!resp.ok) {
      const txt = await resp.text();
      console.error("Whisper error:", resp.status, txt);
      return new Response(JSON.stringify({ error: "Transskription fejlede", detail: txt }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    let transcript: string = (data.text ?? "").trim();

    // Filter known Whisper hallucinations on silent / very short audio
    const HALLU = [
      /abonn[ée]r p[åa] kanalen/i,
      /tak fordi du s[åa] med/i,
      /tak for at se med/i,
      /undertekster sponsoreret af/i,
      /^\s*tak[\.!]?\s*$/i,
      /amara\.org/i,
    ];
    if (HALLU.some((re) => re.test(transcript))) {
      console.warn("Filtered Whisper hallucination:", transcript);
      transcript = "";
    }

    return new Response(JSON.stringify({ transcript }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("transcribe-audio error:", e);
    const msg = e instanceof Error ? e.message : "Ukendt fejl";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
