import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const STEPS = ["velkommen", "navn", "adresse", "virksomhed", "satser", "kmstart", "klar"] as const;

const formatDanishDate = (d: Date) =>
  new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric" }).format(d);

export default function Onboarding() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<boolean | null>(null);

  const [navn, setNavn] = useState("");
  const [adresse, setAdresse] = useState("");
  const [virk, setVirk] = useState("");
  const [cvr, setCvr] = useState("");
  const [lavSats, setLavSats] = useState("3.94");
  const [højSats, setHøjSats] = useState("2.28");
  const [kmStart, setKmStart] = useState("");
  const [savingKm, setSavingKm] = useState(false);
  const today = new Date();
  const todayISO = today.toISOString().slice(0, 10);
  const todayLabel = formatDanishDate(today);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("onboarding_completed, navn, hjem_adresse, virksomhedsnavn, cvr").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data?.onboarding_completed) {
        setDone(true);
      } else {
        setNavn(data?.navn ?? "");
        setAdresse(data?.hjem_adresse ?? "");
        setVirk(data?.virksomhedsnavn ?? "");
        setCvr(data?.cvr ?? "");
        setDone(false);
      }
    });
  }, [user]);

  if (loading || done === null) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (done) return <Navigate to="/app" replace />;

  const next = () => setStep((s) => Math.min(s + 1, STEPS.length - 1));
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const finish = async (opts?: { skipKm?: boolean }) => {
    if (!opts?.skipKm && kmStart.trim()) {
      const kmNum = parseFloat(kmStart.replace(/\./g, "").replace(",", "."));
      if (!isNaN(kmNum)) {
        setSavingKm(true);
        await (supabase.from("odometer_readings") as any).upsert({
          user_id: user.id, type: "start", km: kmNum, dato: todayISO,
        }, { onConflict: "user_id,type,year" });
        setSavingKm(false);
      }
    }
    const { error: pErr } = await supabase.from("profiles").update({
      navn, hjem_adresse: adresse, virksomhedsnavn: virk, cvr, onboarding_completed: true,
    }).eq("id", user.id);
    const { error: iErr } = await supabase.from("indstillinger").update({
      lav_sats: parseFloat(lavSats), høj_sats: parseFloat(højSats),
    }).eq("user_id", user.id);
    if (pErr || iErr) { toast.error("Kunne ikke gemme"); return; }
    toast.success("Klar!");
    nav("/app", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-xl">
          <div className="flex gap-1.5 mb-10 justify-center">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-1 w-10 rounded-full transition-colors ${i <= step ? "bg-foreground" : "bg-border"}`} />
            ))}
          </div>

          {step === 0 && (
            <div className="text-center animate-fade-in">
              <div className="mx-auto w-32 h-32 rounded-full bg-coral flex items-center justify-center mb-8 shadow-soft">
                <svg className="w-14 h-14 text-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3" />
                </svg>
              </div>
              <h1 className="text-4xl sm:text-5xl mb-4">Hej!</h1>
              <p className="text-lg text-muted-foreground mb-10">Freerider gemmer dine ture når du fortæller om dem. Lad os lige sætte dig op først.</p>
              <Button onClick={next} className="rounded-full h-12 px-8 text-base">Lad os komme i gang</Button>
            </div>
          )}

          {step === 1 && (
            <div className="animate-fade-in">
              <h1 className="text-3xl sm:text-4xl mb-3">Hvad hedder du?</h1>
              <p className="text-muted-foreground mb-8">Bruges på din kørebog.</p>
              <Input autoFocus value={navn} onChange={(e) => setNavn(e.target.value)} placeholder="Fornavn Efternavn" className="h-14 rounded-xl text-lg" />
              <div className="flex gap-3 mt-8">
                <Button variant="ghost" onClick={back} className="rounded-full">Tilbage</Button>
                <Button onClick={next} disabled={!navn.trim()} className="rounded-full h-12 px-8 ml-auto">Næste</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in">
              <h1 className="text-3xl sm:text-4xl mb-3">Hvor bor du?</h1>
              <p className="text-muted-foreground mb-8">Vi regner km fra din adresse til dine kunder. (Kan ændres senere)</p>
              <Label htmlFor="adr">Hjem-adresse</Label>
              <Input id="adr" autoFocus value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Vejnavn 12, 8000 Aarhus" className="h-14 rounded-xl text-lg mt-2" />
              <div className="flex gap-3 mt-8">
                <Button variant="ghost" onClick={back} className="rounded-full">Tilbage</Button>
                <Button onClick={next} disabled={!adresse.trim()} className="rounded-full h-12 px-8 ml-auto">Næste</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="animate-fade-in">
              <h1 className="text-3xl sm:text-4xl mb-3">Lidt om din virksomhed</h1>
              <p className="text-muted-foreground mb-8">CVR er valgfrit — du kan tilføje det senere.</p>
              <div className="space-y-4">
                <div>
                  <Label>Virksomhedsnavn</Label>
                  <Input value={virk} onChange={(e) => setVirk(e.target.value)} className="h-14 rounded-xl text-lg mt-2" />
                </div>
                <div>
                  <Label>CVR (valgfri)</Label>
                  <Input value={cvr} onChange={(e) => setCvr(e.target.value)} className="h-14 rounded-xl text-lg mt-2" />
                </div>
              </div>
              <div className="flex gap-3 mt-8">
                <Button variant="ghost" onClick={back} className="rounded-full">Tilbage</Button>
                <Button onClick={next} className="rounded-full h-12 px-8 ml-auto">Næste</Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="animate-fade-in">
              <h1 className="text-3xl sm:text-4xl mb-3">Bekræft satser</h1>
              <p className="text-muted-foreground mb-8">Forudfyldt med 2026-takster — tjek altid på <a href="https://skat.dk" target="_blank" rel="noreferrer" className="underline">skat.dk</a>.</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Lav sats (kr/km)</Label>
                  <Input value={lavSats} onChange={(e) => setLavSats(e.target.value)} type="number" step="0.01" className="h-14 rounded-xl text-lg num mt-2" />
                  <p className="text-xs text-muted-foreground mt-2">Op til 20.000 km/år</p>
                </div>
                <div>
                  <Label>Høj sats (kr/km)</Label>
                  <Input value={højSats} onChange={(e) => setHøjSats(e.target.value)} type="number" step="0.01" className="h-14 rounded-xl text-lg num mt-2" />
                  <p className="text-xs text-muted-foreground mt-2">Over 20.000 km/år</p>
                </div>
              </div>
              <div className="flex gap-3 mt-8">
                <Button variant="ghost" onClick={back} className="rounded-full">Tilbage</Button>
                <Button onClick={next} className="rounded-full h-12 px-8 ml-auto">Næste</Button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="animate-fade-in">
              <h1 className="text-3xl sm:text-4xl mb-3">Hvad viser din kilometertæller i dag?</h1>
              <p className="text-muted-foreground mb-8">SKAT kræver at selvstændige noterer bilens kilometerstand. Du noterer igen når året slutter.</p>
              <Input
                autoFocus
                inputMode="numeric"
                value={kmStart}
                onChange={(e) => setKmStart(e.target.value)}
                placeholder="fx 45.230"
                className="h-14 rounded-xl text-lg num"
              />
              <p className="text-xs text-muted-foreground mt-2">km — aflæst i dag, {todayLabel}</p>
              <div className="flex flex-col items-center gap-4 mt-8">
                <Button onClick={() => finish()} disabled={savingKm || !kmStart.trim()} className="rounded-full h-12 px-8 text-base w-full">
                  {savingKm ? "Gemmer…" : "Gem og kom i gang"}
                </Button>
                <button onClick={() => finish({ skipKm: true })} className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-4">
                  Spring over — jeg tilføjer det senere i Indstillinger
                </button>
              </div>
              <div className="flex justify-start mt-4">
                <Button variant="ghost" onClick={back} className="rounded-full">Tilbage</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
