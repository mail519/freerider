import { useEffect, useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Route, Loader2, Trash2 } from "lucide-react";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { RouteMap, type RouteAlt } from "@/components/RouteMap";

export type EditableTrip = {
  id: string;
  dato: string;
  formål: string;
  fra_adresse: string | null;
  til_adresse: string | null;
  km: number;
  sats: number;
  beløb: number;
  retur: boolean;
  noter: string | null;
};

export function EditTripSheet({ trip, onClose, onSaved }: { trip: EditableTrip; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [t, setT] = useState<EditableTrip>(trip);
  const [fraCoords, setFraCoords] = useState<{ lat: number; lng: number } | undefined>();
  const [tilCoords, setTilCoords] = useState<{ lat: number; lng: number } | undefined>();
  const [saving, setSaving] = useState(false);
  const [routing, setRouting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [alternatives, setAlternatives] = useState<RouteAlt[] | null>(null);
  const [selectedAlt, setSelectedAlt] = useState<string | null>(null);
  const [routePoints, setRoutePoints] = useState<{ fra: any; til: any; geometry: [number, number][] } | null>(null);

  const beløb = +(Number(t.km || 0) * Number(t.sats || 0)).toFixed(2);

  const calcRoute = async () => {
    if (!t.fra_adresse?.trim() || !t.til_adresse?.trim()) {
      toast.error("Udfyld både Fra og Til");
      return;
    }
    setRouting(true);
    try {
      const { data, error } = await supabase.functions.invoke("geocode-route", {
        body: { fra: t.fra_adresse, til: t.til_adresse, retur: t.retur, fraCoords, tilCoords },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setT((prev) => ({ ...prev, km: data.km }));
      setAlternatives(data.alternatives ?? null);
      setSelectedAlt(data.primaryType ?? data.alternatives?.[0]?.type ?? null);
      setRoutePoints({ fra: data.fra, til: data.til, geometry: data.geometry ?? [] });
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

  const save = async () => {
    if (!user) return;
    if (!t.km || t.km <= 0) {
      toast.error("Tilføj antal km");
      return;
    }
    setSaving(true);
    try {
      const { error } = await (supabase.from("trips") as any)
        .update({
          dato: t.dato,
          formål: t.formål,
          fra_adresse: t.fra_adresse,
          til_adresse: t.til_adresse,
          km: t.km,
          sats: t.sats,
          beløb,
          retur: t.retur,
          noter: t.noter,
        })
        .eq("id", t.id);
      if (error) throw error;
      toast.success("Tur opdateret");
      onSaved();
    } catch (e: any) {
      toast.error("Kunne ikke gemme", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!user) return;
    if (!confirm("Slet denne tur?")) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from("trips").delete().eq("id", t.id);
      if (error) throw error;
      toast.success("Tur slettet");
      onSaved();
    } catch (e: any) {
      toast.error("Kunne ikke slette", { description: e.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="rounded-t-3xl border-0 max-h-[92vh] overflow-y-auto p-0">
        <div className="px-6 pt-6 pb-8 max-w-xl mx-auto">
          <div className="w-12 h-1.5 rounded-full bg-border mx-auto mb-6" />
          <h2 className="text-2xl mb-1">Rediger tur</h2>
          <p className="text-sm text-muted-foreground mb-6">Ret detaljer eller slet turen.</p>

          <div className="space-y-4">
            <Field label="Formål">
              <Input value={t.formål} onChange={(e) => setT({ ...t, formål: e.target.value })} className="h-12 rounded-xl" />
            </Field>

            <Field label="Dato">
              <Input type="date" value={t.dato} onChange={(e) => setT({ ...t, dato: e.target.value })} className="h-12 rounded-xl num" />
            </Field>

            <Field label="Fra">
              <AddressAutocomplete
                value={t.fra_adresse ?? ""}
                onChange={(v, c) => { setT({ ...t, fra_adresse: v }); setFraCoords(c ? { lat: c.lat, lng: c.lng } : undefined); }}
                className="h-12 rounded-xl"
              />
            </Field>

            <Field label="Til">
              <AddressAutocomplete
                value={t.til_adresse ?? ""}
                onChange={(v, c) => { setT({ ...t, til_adresse: v }); setTilCoords(c ? { lat: c.lat, lng: c.lng } : undefined); }}
                className="h-12 rounded-xl"
              />
            </Field>

            <div className="flex items-center justify-between bg-secondary rounded-xl px-4 py-3">
              <Label htmlFor="retur-edit" className="text-sm">Tur-retur</Label>
              <Switch id="retur-edit" checked={t.retur} onCheckedChange={(v) => setT({ ...t, retur: v })} />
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
              <p className="text-xs text-muted-foreground">{Number(t.sats).toFixed(2)} kr/km · {t.retur ? "tur-retur" : "envejs"}</p>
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
              <div className="pt-1">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-2 block">Alternative ruter</Label>
                <div className="flex flex-wrap gap-2">
                  {alternatives.map((alt) => (
                    <button
                      key={alt.type}
                      type="button"
                      onClick={() => pickAlternative(alt)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition ${
                        selectedAlt === alt.type
                          ? "bg-foreground text-background border-foreground"
                          : "bg-secondary text-foreground border-border hover:border-foreground/40"
                      }`}
                    >
                      {alt.label} · {alt.km} km
                    </button>
                  ))}
                </div>
              </div>
            )}

            {routePoints && routePoints.geometry.length > 1 && (
              <div className="pt-2">
                <RouteMap
                  fra={routePoints.fra}
                  til={routePoints.til}
                  geometry={routePoints.geometry}
                  alternatives={alternatives ?? undefined}
                  selectedAlt={selectedAlt}
                  onSelectAlt={pickAlternative}
                />
              </div>
            )}

            <Field label="Noter">
              <Input value={t.noter ?? ""} onChange={(e) => setT({ ...t, noter: e.target.value || null })} className="h-12 rounded-xl" placeholder="Valgfri" />
            </Field>
          </div>

          <div className="flex gap-3 mt-8">
            <Button variant="ghost" onClick={remove} disabled={deleting} className="rounded-full text-destructive hover:text-destructive">
              <Trash2 size={16} className="mr-1" />
              {deleting ? "Sletter…" : "Slet"}
            </Button>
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}
