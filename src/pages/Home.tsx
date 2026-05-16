import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Keyboard, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";

import { ConfirmTripSheet, ParsedTrip } from "@/components/ConfirmTripSheet";
import { StatDetailSheet, type StatScope } from "@/components/StatDetailSheet";
import RecordingOverlay from "@/components/RecordingOverlay";
import { toast } from "sonner";

type Trip = {
  id: string;
  dato: string;
  formål: string;
  km: number;
  beløb: number;
  fra_adresse: string | null;
  til_adresse: string | null;
};

export default function Home() {
  const { user } = useAuth();
  const rec = useAudioRecorder();
  const speech = useSpeechRecognition();
  
  const [phase, setPhase] = useState<"idle" | "listening" | "thinking">("idle");
  const [parsed, setParsed] = useState<ParsedTrip | null>(null);
  const [typing, setTyping] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [statScope, setStatScope] = useState<StatScope | null>(null);
  const [profile, setProfile] = useState<{ navn: string | null; hjem_adresse: string | null } | null>(null);
  const [partialTranscript, setPartialTranscript] = useState("");
  const [voiceFlow, setVoiceFlow] = useState(false);
  const heardAudioRef = useRef(false);
  const lastLoudAtRef = useRef<number | null>(null);
  const stopRequestedRef = useRef(false);
  const [stats, setStats] = useState({
    monthKm: 0, monthBeløb: 0,
    ytdKm: 0, ytdBeløb: 0,
    threshold: 20000,
  });

  const loadData = async () => {
    if (!user) return;
    const { data: p } = await supabase.from("profiles").select("navn, hjem_adresse").eq("id", user.id).maybeSingle();
    setProfile(p ?? null);
    const { data: ind } = await (supabase.from("indstillinger") as any).select("tærskel_km").eq("user_id", user.id).maybeSingle();
    const threshold = Number((ind as any)?.tærskel_km ?? 20000);

    const { data: t } = await (supabase.from("trips") as any)
      .select("id, dato, formål, km, beløb, fra_adresse, til_adresse")
      .order("dato", { ascending: false }).limit(5);
    setTrips(((t ?? []) as unknown) as Trip[]);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);

    const { data: ytd } = await (supabase.from("trips") as any).select("km, beløb, dato").gte("dato", startOfYear);
    if (ytd) {
      const ytdKm = ytd.reduce((s: number, r: any) => s + Number(r.km), 0);
      const ytdBeløb = ytd.reduce((s: number, r: any) => s + Number(r.beløb), 0);
      const monthRows = ytd.filter((r: any) => r.dato >= startOfMonth);
      const monthKm = monthRows.reduce((s: number, r: any) => s + Number(r.km), 0);
      const monthBeløb = monthRows.reduce((s: number, r: any) => s + Number(r.beløb), 0);
      setStats({ monthKm, monthBeløb, ytdKm, ytdBeløb, threshold });
    } else {
      setStats((s) => ({ ...s, threshold }));
    }
  };

  useEffect(() => { loadData(); }, [user]);

  useEffect(() => {
    if (rec.error) toast.error(rec.error);
  }, [rec.error]);

  useEffect(() => {
    if (speech.error) toast.error(speech.error);
  }, [speech.error]);


  useEffect(() => {
    if (phase === "listening" && !rec.recording) setPhase("idle");
  }, [phase, rec.recording]);

  // Close overlay when we have a parsed result or fall back to idle without listening
  useEffect(() => {
    if (parsed) setVoiceFlow(false);
    if (phase === "idle" && !rec.recording) setVoiceFlow(false);
  }, [parsed, phase, rec.recording]);

  const stopAndProcess = async () => {
    if (!rec.recording || stopRequestedRef.current) return;
    stopRequestedRef.current = true;
    setPhase("thinking");
    const liveTranscriptPromise = speech.listening
      ? speech.stop()
      : Promise.resolve(speech.transcript.trim());
    const result = await rec.stop();
    const liveTranscript = (await liveTranscriptPromise).trim();

    // Hybrid: prefer Whisper (more accurate on Danish names/numbers).
    // Fall back to the browser's live transcript only if Whisper fails or returns nothing.
    const finishWith = async (text: string) => {
      setPartialTranscript(text);
      await processTranscript(text);
    };

    if (!result || result.base64.length < 2000) {
      if (liveTranscript) {
        await finishWith(liveTranscript);
      } else {
        setPhase("idle"); setVoiceFlow(false);
        toast.error(result ? "For kort optagelse" : "Hørte ikke noget. Prøv igen.",
          result ? { description: "Hold knappen nede og tal i mindst et sekund." } : undefined);
      }
      setPartialTranscript("");
      stopRequestedRef.current = false;
      return;
    }

    try {
      const { data: tr, error: trErr } = await supabase.functions.invoke("transcribe-audio", {
        body: { audio_base64: result.base64, mime: result.mime },
      });
      if (trErr) throw trErr;
      if (tr?.error) throw new Error(tr.error);
      const whisperText: string = (tr?.transcript ?? "").trim();
      const finalText = whisperText || liveTranscript;
      if (!finalText) {
        setPhase("idle"); setVoiceFlow(false);
        toast.error("Hørte ikke noget. Prøv igen.");
        return;
      }
      await finishWith(finalText);
    } catch (e: any) {
      if (liveTranscript) {
        // Whisper failed — use the browser transcript so the user isn't blocked.
        await finishWith(liveTranscript);
      } else {
        toast.error("Kunne ikke transskribere", { description: e.message });
        setPhase("idle"); setVoiceFlow(false);
      }
    } finally {
      setPartialTranscript("");
      stopRequestedRef.current = false;
    }
  };

  const handleMicClick = async () => {
    if (phase === "thinking") return;
    if (rec.recording) { await stopAndProcess(); return; }
    stopRequestedRef.current = false;
    heardAudioRef.current = false;
    lastLoudAtRef.current = null;
    speech.reset();
    // Whisper handles transcription server-side. Browser SpeechRecognition is disabled
    // because it conflicts with MediaRecorder for the microphone (causes recorder to
    // fail on desktop Chrome and mobile Safari).
    const started = await rec.start();
    if (started) {
      setPartialTranscript("");
      setVoiceFlow(true);
      setPhase("listening");
    } else {
      setVoiceFlow(false);
      setPhase("idle");
    }
  };

  useEffect(() => {
    if (phase !== "listening") return;
    const text = speech.transcript.trim();
    if (text) setPartialTranscript(text);
  }, [phase, speech.transcript]);

  // Track loudness for silence-based auto-stop
  useEffect(() => {
    if (rec.level > 0.035) {
      heardAudioRef.current = true;
      lastLoudAtRef.current = Date.now();
    }
  }, [rec.level]);

  // Silence auto-stop while listening. Use 2.5s so users have time to think mid-sentence.
  useEffect(() => {
    if (phase !== "listening" || !rec.recording) return;
    let cancelled = false;

    const silenceTimer = window.setInterval(() => {
      if (cancelled) return;
      if (heardAudioRef.current && lastLoudAtRef.current && Date.now() - lastLoudAtRef.current > 1200) {
        stopAndProcess();
      }
    }, 200);

    return () => {
      cancelled = true;
      clearInterval(silenceTimer);
    };
  }, [phase, rec.recording]);

  const processTranscript = async (text: string) => {
    setPhase("thinking");
    try {
      const { data, error } = await supabase.functions.invoke("parse-trip", {
        body: { transcript: text, today: new Date().toISOString().slice(0, 10) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const km = data.km_estimat ?? 0;
      setParsed({
        dato: data.dato,
        formål: data.formål,
        kunde_navn: data.kunde_navn,
        destination_raw: data.destination_raw,
        retur: true,
        km,
        usikkerhed: data.usikkerhed ?? [],
        raw_transcript: text,
        parsed_json: data,
        fra_adresse: profile?.hjem_adresse ?? "",
        til_adresse: data.destination_raw,
        mellemstop: Array.isArray(data.mellemstop)
          ? data.mellemstop
              .map((s: any) => typeof s === "string" ? { addr: s, kunde_navn: null } : { addr: s?.addr ?? "", kunde_navn: s?.kunde_navn ?? null })
              .filter((s: any) => s.addr.trim())
          : [],
      });
    } catch (e: any) {
      toast.error("Hov", { description: e.message ?? "Kunne ikke forstå turen" });
    } finally {
      setPhase("idle");
    }
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 10) return "Godmorgen";
    if (h < 18) return "Hej";
    return "God aften";
  })();

  const isListening = rec.recording;
  const phaseText = isListening
    ? "Lytter… tryk igen når du er færdig"
    : phase === "thinking"
    ? "Analyserer…"
    : "Tryk og fortæl om din tur — fx \u201CMøde med Hansen i Randers\u201D";

  const fmtKm = (n: number) => `${n.toLocaleString("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
  const fmtKr = (n: number) => `${n.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;
  const progress = stats.threshold > 0 ? Math.min(100, (stats.ytdKm / stats.threshold) * 100) : 0;

  return (
    <div className="space-y-8 md:space-y-10">
      <header className="pt-2">
        <p className="text-muted-foreground text-sm sm:text-base">{greeting}{profile?.navn ? `, ${profile.navn.split(" ")[0]}` : ""}</p>
        <h1 className="text-2xl sm:text-3xl mt-1">Fortæl om din tur</h1>
      </header>

      <div className="flex flex-col items-center pt-2 pb-2">
        <button
          onClick={handleMicClick}
          disabled={phase === "thinking"}
          className={`relative w-44 h-44 md:w-48 md:h-48 rounded-full bg-coral text-foreground flex items-center justify-center shadow-soft transition-transform active:scale-95 disabled:opacity-60 ${
            !isListening && phase === "idle" ? "animate-mic-pulse" : ""
          } ${isListening ? "animate-mic-listening bg-foreground text-coral" : ""}`}
          aria-label={isListening ? "Stop optagelse" : "Start optagelse"}
        >
          {isListening ? <MicOff size={56} strokeWidth={2} /> : <Mic size={56} strokeWidth={2} />}
        </button>

        {isListening && (
          <div className="mt-6 w-44 md:w-48">
            <div className="flex items-end justify-center gap-1 h-8">
              {Array.from({ length: 14 }).map((_, i) => {
                const displayLevel = rec.level;
                const shape = 1 - Math.abs(i - 6.5) / 7.5;
                const active = displayLevel > 0.045;
                const height = active ? `${18 + Math.min(72, displayLevel * 78 * shape)}%` : "14%";
                return (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all duration-75 ${active ? "bg-coral" : "bg-border"}`}
                    style={{ height }}
                  />
                );
              })}
            </div>
            <p className="text-[11px] text-center text-muted-foreground mt-2">
              {rec.level > 0.045 ? "Lyder godt" : "Lytter…"}
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-base text-muted-foreground max-w-xs min-h-[3rem] px-4">
          {phaseText}
        </p>

        {!isListening && phase !== "thinking" && (
          typing ? (
            <div className="mt-4 w-full max-w-md px-4">
              <textarea
                autoFocus
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Fx: Møde med Hansen i Randers, derefter kunde i Hobro"
                rows={3}
                className="w-full rounded-2xl border border-border bg-surface p-4 text-base shadow-soft focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
              <div className="flex justify-between items-center mt-2">
                <button
                  onClick={() => { setTyping(false); setTypedText(""); }}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Annullér
                </button>
                <button
                  onClick={async () => {
                    const t = typedText.trim();
                    if (!t) return;
                    setTyping(false);
                    setTypedText("");
                    await processTranscript(t);
                  }}
                  disabled={!typedText.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-foreground text-background px-4 py-2 text-sm font-medium disabled:opacity-40"
                >
                  <Send size={14} /> Send
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setTyping(true)}
              className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <Keyboard size={14} /> Skriv i stedet
            </button>
          )
        )}
      </div>

      {/* Nøgletal */}
      <section>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground font-medium mb-3">Kørebog · Nøgletal</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          <StatCard label="Km denne måned" value={fmtKm(stats.monthKm)} onClick={() => setStatScope("monthKm")} />
          <StatCard label="Beløb denne måned" value={fmtKr(stats.monthBeløb)} onClick={() => setStatScope("monthBeløb")} />
          <StatCard label="Km år til dato" value={fmtKm(stats.ytdKm)} onClick={() => setStatScope("ytdKm")} />
          <StatCard label="Beløb år til dato" value={fmtKr(stats.ytdBeløb)} onClick={() => setStatScope("ytdBeløb")} />
        </div>
      </section>

      {/* Progression */}
      <section className="bg-surface border border-border rounded-2xl p-5 shadow-soft">
        <p className="font-medium mb-4">Progression mod {stats.threshold.toLocaleString("da-DK")} km grænse</p>
        <div className="relative h-1.5 bg-border rounded-full overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-foreground rounded-full transition-all"
            style={{ width: `${Math.max(progress, 0.4)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-3 num">
          <span>{fmtKm(stats.ytdKm)}</span>
          <span>{progress.toFixed(1)}%</span>
          <span>{stats.threshold.toLocaleString("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km</span>
        </div>
      </section>

      {/* Seneste ture */}
      <section className="bg-surface border border-border rounded-2xl p-5 shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium">Seneste 5 ture</h2>
          <Link to="/app/ture" className="text-sm text-muted-foreground hover:text-foreground transition">
            Se alle →
          </Link>
        </div>
        {trips.length === 0 ? (
          <div className="bg-butter/40 rounded-xl p-6 text-center">
            <p className="text-butter-foreground text-sm">Ingen ture endnu. Tryk på mikrofonen og fortæl om din første.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {trips.map((t) => (
              <li key={t.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium truncate">{t.formål}</p>
                  <p className="text-xs text-muted-foreground mt-1 num">
                    {new Intl.DateTimeFormat("da-DK", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(t.dato))}
                    {t.til_adresse ? ` · ${t.til_adresse}` : ""}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="num font-semibold">{fmtKm(Number(t.km))}</p>
                  <p className="num text-xs text-muted-foreground">{fmtKr(Number(t.beløb))}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {parsed && (
        <ConfirmTripSheet
          trip={parsed}
          onClose={() => setParsed(null)}
          onSaved={() => { setParsed(null); loadData(); }}
        />
      )}

      {statScope && <StatDetailSheet scope={statScope} onClose={() => setStatScope(null)} />}

      <RecordingOverlay
        open={voiceFlow && !parsed}
        analyzing={phase === "thinking"}
        transcript={partialTranscript}
        level={rec.level}
        onTap={() => { if (phase === "listening") stopAndProcess(); }}
      />
    </div>
  );
}

function StatCard({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-surface border border-border rounded-2xl p-3.5 sm:p-4 shadow-soft text-left hover:bg-secondary/30 hover:border-foreground/20 transition active:scale-[0.99] min-w-0"
    >
      <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{label}</p>
      <p className="text-lg sm:text-2xl md:text-3xl mt-2 num font-semibold leading-tight break-words">{value}</p>
    </button>
  );
}
