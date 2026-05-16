import { useEffect, useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { sha256 } from "@/lib/hash";
import { Route, Loader2, Plus, X } from "lucide-react";
import { AddressAutocomplete, type AddressPreset } from "@/components/AddressAutocomplete";
import { RouteMap, type RouteAlt } from "@/components/RouteMap";

export type Stop = { addr: string; coords?: { lat: number; lng: number }; kunde_navn?: string | null };


export type ParsedTrip = {
  dato: string;
  formål: string;
  kunde_navn: string | null;
  destination_raw: string;
  retur: boolean;
  km: number;
  usikkerhed: string[];
  raw_transcript: string;
  parsed_json: any;
  fra_adresse: string;
  til_adresse: string;
  fra_coords?: { lat: number; lng: number };
  til_coords?: { lat: number; lng: number };
  mellemstop?: Stop[];
};

export function ConfirmTripSheet({ trip, onClose, onSaved }: { trip: ParsedTrip; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [t, setT] = useState(trip);
  const [sats, setSats] = useState(3.94);
  const [fraPresets, setFraPresets] = useState<AddressPreset[]>([]);
  const [saving, setSaving] = useState(false);
  const [routing, setRouting] = useState(false);
  const [alternatives, setAlternatives] = useState<RouteAlt[] | null>(null);
  const [selectedAlt, setSelectedAlt] = useState<string | null>(null);
  const [routePoints, setRoutePoints] = useState<{ fra: any; til: any; stops: any[]; geometry: [number, number][] } | null>(null);

  const stops: Stop[] = t.mellemstop ?? [];
  const setStops = (next: Stop[]) => setT((prev) => ({ ...prev, mellemstop: next }));

  const calcRoute = async () => {
    if (!t.fra_adresse?.trim() || !t.til_adresse?.trim()) {
      toast.error("Udfyld både Fra og Til");
      return;
    }
    if (stops.some((s) => !s.addr?.trim())) {
      toast.error("Udfyld alle mellemstop");
      return;
    }
    setRouting(true);
    try {
      const { data, error } = await supabase.functions.invoke("geocode-route", {
        body: {
          fra: t.fra_adresse, til: t.til_adresse, retur: t.retur,
          fraCoords: t.fra_coords, tilCoords: t.til_coords,
          stops: stops.map((s) => ({ addr: s.addr, coords: s.coords })),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setT((prev) => ({ ...prev, km: data.km, til_adresse: data.til?.label ?? prev.til_adresse }));
      setAlternatives(data.alternatives ?? null);
      setSelectedAlt(data.primaryType ?? data.alternatives?.[0]?.type ?? null);
      setRoutePoints({ fra: data.fra, til: data.til, stops: data.stops ?? [], geometry: data.geometry ?? [] });
      toast.success(`Rute beregnet: ${data.km} km`);
    } catch (e: any) {
      toast.error("Kunne ikke beregne", { description: e.message });
    } finally {
      setRouting(false);
    }
  };

  const pickAlternative = (alt: { km: number; type: string }) => {
    setSelectedAlt(alt.type);
    setT((prev) => ({ ...prev, km: alt.km }));
    toast.success(`Skiftet til: ${alt.km} km`);
  };

  const addStop = () => setStops([...stops, { addr: "" }]);
  const removeStop = (i: number) => setStops(stops.filter((_, idx) => idx !== i));
  const updateStop = (i: number, patch: Partial<Stop>) =>
    setStops(stops.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  useEffect(() => {
    if (!user) return;
    supabase.from("indstillinger").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      const d = data as any;
      if (d?.lav_sats) setSats(Number(d.lav_sats));
      const presets: AddressPreset[] = [];
      if (d?.hjem_adresse) presets.push({ kind: "home", label: "Hjem", value: d.hjem_adresse });
      if (d?.arbejde_adresse) presets.push({ kind: "work", label: "Arbejde", value: d.arbejde_adresse });
      // seneste fra-adresse fra trips
      supabase.from("trips").select("fra_adresse,dato").eq("user_id", user.id)
        .order("dato", { ascending: false }).limit(5).then(({ data: tripsData }) => {
          const seen = new Set(presets.map(p => p.value.toLowerCase()));
          (tripsData ?? []).forEach((t: any) => {
            const v = t?.fra_adresse?.trim();
            if (v && !seen.has(v.toLowerCase()) && presets.filter(p => p.kind === "recent").length < 3) {
              seen.add(v.toLowerCase());
              presets.push({ kind: "recent", label: "Seneste", value: v });
            }
          });
          setFraPresets(presets);
        });
    });
  }, [user]);

  // Auto-beregn rute når både fra og til er sat (og km mangler eller retur ændres)
  useEffect(() => {
    if (!t.fra_adresse?.trim() || !t.til_adresse?.trim()) return;
    const handle = window.setTimeout(() => {
      if (!routing) calcRoute();
    }, 600);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.fra_adresse, t.til_adresse, t.retur, JSON.stringify(stops)]);

  const beløb = +(t.km * sats).toFixed(2);
  const isUncertain = (field: string) => t.usikkerhed?.includes(field);
  const destinationSearchQuery = t.kunde_navn?.trim() && !t.til_adresse.toLowerCase().includes(t.kunde_navn.trim().toLowerCase())
    ? `${t.kunde_navn.trim()} ${t.til_adresse}`
    : t.til_adresse;

  const save = async () => {
    if (!user) return;
    if (!t.km || t.km <= 0) {
      toast.error("Tilføj antal km", { description: "Skriv hvor langt du kørte." });
      return;
    }
    setSaving(true);
    try {
      const upsertKunde = async (navn: string, adresse: string): Promise<string | null> => {
        const n = navn.trim();
        if (!n) return null;
        const { data: existing } = await supabase.from("kunder").select("id").eq("user_id", user.id).ilike("navn", n).maybeSingle();
        if (existing) return existing.id;
        const { data: created } = await supabase.from("kunder").insert({
          user_id: user.id, navn: n, adresse,
        }).select("id").single();
        return created?.id ?? null;
      };

      const kunde_id = t.kunde_navn?.trim() ? await upsertKunde(t.kunde_navn, t.til_adresse) : null;

      // Upsert kunde for hvert mellemstop hvor navn er angivet
      const stopsWithKunde: any[] = [];
      for (const s of stops) {
        const stop_kunde_id = s.kunde_navn?.trim() ? await upsertKunde(s.kunde_navn, s.addr) : null;
        stopsWithKunde.push({
          addr: s.addr,
          coords: s.coords ?? null,
          kunde_navn: s.kunde_navn ?? null,
          kunde_id: stop_kunde_id,
        });
      }

      const { error } = await supabase.from("trips").insert({
        user_id: user.id,
        dato: t.dato,
        formål: t.formål,
        kunde_id,
        fra_adresse: t.fra_adresse,
        til_adresse: t.til_adresse,
        km: t.km,
        sats,
        beløb,
        retur: t.retur,
        raw_transcript: t.raw_transcript,
        parsed_json: t.parsed_json,
        mellemstop: stopsWithKunde.length ? stopsWithKunde : null,
        status: "kladde",
      } as any);
      if (error) throw error;
      if (error) throw error;

      // Training data (anonymized)
      try {
        const hash = await sha256(user.id);
        const corrections: any = {};
        if (t.dato !== trip.parsed_json.dato) corrections.dato = { from: trip.parsed_json.dato, to: t.dato };
        if (t.formål !== trip.parsed_json.formål) corrections.formål = { from: trip.parsed_json.formål, to: t.formål };
        if ((t.kunde_navn ?? null) !== (trip.parsed_json.kunde_navn ?? null)) corrections.kunde_navn = { from: trip.parsed_json.kunde_navn, to: t.kunde_navn };
        if (t.retur !== trip.parsed_json.retur) corrections.retur = { from: trip.parsed_json.retur, to: t.retur };
        await supabase.from("training_data").insert({
          user_id_hash: hash,
          raw_transcript: t.raw_transcript,
          parsed_json: trip.parsed_json,
          user_corrections: corrections,
        });
      } catch (e) { console.warn("training capture failed", e); }

      toast.success("Klar — gemt.", {
        description: `${t.formål} · ${t.km.toFixed(1)} km · ${Math.round(beløb)} kr`,
      });
      onSaved();
    } catch (e: any) {
      toast.error("Kunne ikke gemme", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="rounded-t-3xl border-0 max-h-[92vh] overflow-y-auto p-0">
        <div className="px-6 pt-6 pb-8 max-w-xl mx-auto">
          <div className="w-12 h-1.5 rounded-full bg-border mx-auto mb-6" />
          <h2 className="text-2xl mb-1">Tjek lige inden vi gemmer</h2>
          <p className="text-sm text-muted-foreground mb-6">Du kan rette alt nedenfor.</p>


          <div className="space-y-4">
            <Field label="Formål" uncertain={isUncertain("formål")}>
              <Input value={t.formål} onChange={(e) => setT({ ...t, formål: e.target.value })} className="h-12 rounded-xl" />
            </Field>

            <Field label="Dato" uncertain={isUncertain("dato")}>
              <Input type="date" value={t.dato} onChange={(e) => setT({ ...t, dato: e.target.value })} className="h-12 rounded-xl num" />
            </Field>

            <Field label="Kunde (valgfri)" uncertain={isUncertain("kunde_navn")}>
              <Input value={t.kunde_navn ?? ""} onChange={(e) => setT({ ...t, kunde_navn: e.target.value || null })} placeholder="Fx Nordea" className="h-12 rounded-xl" />
            </Field>

            <Field label="Fra">
              <AddressAutocomplete
                value={t.fra_adresse}
                onChange={(v, candidate) => setT({ ...t, fra_adresse: v, fra_coords: candidate ? { lat: candidate.lat, lng: candidate.lng } : undefined })}
                className="h-12 rounded-xl"
                presets={fraPresets}
              />
            </Field>

            {stops.length > 0 && (
              <div className="space-y-3">
                {stops.map((s, i) => (
                  <Field key={i} label={`Stop ${i + 1}`}>
                    <div className="space-y-2">
                      <div className="flex gap-2 items-start">
                        <div className="flex-1 min-w-0">
                          <AddressAutocomplete
                            value={s.addr}
                            onChange={(v, candidate) => updateStop(i, { addr: v, coords: candidate ? { lat: candidate.lat, lng: candidate.lng } : undefined })}
                            className="h-12 rounded-xl"
                            autoSearchOnMount={!!s.addr && !s.coords}
                            autoSelectFirst
                            initialQuery={s.addr}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeStop(i)}
                          className="h-12 w-12 shrink-0 rounded-xl bg-secondary hover:bg-secondary/70 flex items-center justify-center"
                          aria-label="Fjern stop"
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <Input
                        value={s.kunde_navn ?? ""}
                        onChange={(e) => updateStop(i, { kunde_navn: e.target.value || null })}
                        placeholder="Kunde (valgfri)"
                        className="h-10 rounded-xl text-sm"
                      />
                    </div>
                  </Field>
                ))}
              </div>
            )}

            <Field label={stops.length > 0 ? "Sidste stop" : "Til"} uncertain={isUncertain("destination_raw")}>
              <AddressAutocomplete
                value={t.til_adresse}
                onChange={(v, candidate) => setT({ ...t, til_adresse: v, til_coords: candidate ? { lat: candidate.lat, lng: candidate.lng } : undefined })}
                className="h-12 rounded-xl"
                autoSearchOnMount
                autoSelectFirst
                initialQuery={destinationSearchQuery}
              />
            </Field>

            <button
              type="button"
              onClick={addStop}
              className="w-full h-11 rounded-xl border border-dashed border-border hover:border-foreground/40 text-sm text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={16} /> Tilføj mellemstop
            </button>

            <div className="flex items-center justify-between bg-secondary rounded-xl px-4 py-3">
              <div>
                <Label htmlFor="retur" className="text-sm block">Tur-retur</Label>
                <p className="text-xs text-muted-foreground mt-0.5">{t.retur ? "Til og fra (× 2)" : "Kun én vej"}</p>
              </div>
              <Switch id="retur" checked={t.retur} onCheckedChange={(v) => setT({ ...t, retur: v })} />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Km</Label>
                <Input
                  type="number" step="0.1" value={t.km || ""}
                  onChange={(e) => setT({ ...t, km: parseFloat(e.target.value) || 0 })}
                  className="h-14 rounded-xl text-2xl font-semibold num mt-1"
                  placeholder="0"
                />
              </div>
              <div>
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Beløb</Label>
                <div className="h-14 rounded-xl mt-1 px-4 flex items-center bg-secondary text-2xl font-semibold num">
                  {Math.round(beløb).toLocaleString("da-DK")} kr
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between -mt-1">
              <p className="text-xs text-muted-foreground">{sats.toFixed(2)} kr/km · {t.retur ? "tur-retur" : "envejs"}</p>
              <button
                type="button"
                onClick={calcRoute}
                disabled={routing}
                className="text-xs font-medium text-foreground inline-flex items-center gap-1.5 hover:underline disabled:opacity-50"
              >
                {routing ? <Loader2 size={14} className="animate-spin" /> : <Route size={14} />}
                {routing ? "Beregner…" : "Beregn rute"}
              </button>
            </div>

            {alternatives && alternatives.length > 1 && (
              <div className="bg-secondary rounded-xl p-3 space-y-2">
                <p className="text-xs text-muted-foreground">Vælg rute (færge eller bro giver forskellig længde)</p>
                <div className="grid grid-cols-2 gap-2">
                  {alternatives.map((alt) => (
                    <button
                      key={alt.type}
                      type="button"
                      onClick={() => pickAlternative(alt)}
                      className={`rounded-lg px-3 py-2 text-left text-sm border transition-colors ${
                        selectedAlt === alt.type
                          ? "bg-foreground text-background border-foreground"
                          : "bg-background border-border hover:border-foreground/40"
                      }`}
                    >
                      <div className="font-medium">{alt.km.toLocaleString("da-DK")} km</div>
                      <div className="text-xs opacity-70">{alt.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {routePoints && routePoints.geometry.length > 1 && (
              <RouteMap
                fra={routePoints.fra}
                til={routePoints.til}
                stops={routePoints.stops}
                geometry={routePoints.geometry}
                alternatives={alternatives ?? undefined}
                selectedAlt={selectedAlt}
                onSelectAlt={pickAlternative}
              />
            )}
          </div>

          <div className="flex gap-3 mt-8">
            <Button variant="ghost" onClick={onClose} className="rounded-full flex-1">Annullér</Button>
            <Button onClick={save} disabled={saving} className="rounded-full flex-1 h-12">
              {saving ? "Gemmer…" : "Gem"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, uncertain, children }: { label: string; uncertain?: boolean; children: React.ReactNode }) {
  return (
    <div className={uncertain ? "bg-butter/50 rounded-xl p-3 -mx-1" : ""}>
      <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 block">
        {label} {uncertain && <span className="text-butter-foreground normal-case tracking-normal ml-1">· tjek lige</span>}
      </Label>
      {children}
    </div>
  );
}
