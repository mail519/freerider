import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Home, Briefcase, Gauge } from "lucide-react";

const formatDanishDate = (iso: string) =>
  new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

const formatKm = (n: number) => Math.round(n).toLocaleString("da-DK");

export default function Indstillinger() {
  const { user, signOut } = useAuth();
  const [hjem, setHjem] = useState("");
  const [arbejde, setArbejde] = useState("");
  const [saving, setSaving] = useState(false);

  const [startReading, setStartReading] = useState<{ km: number; dato: string } | null>(null);
  const [endKm, setEndKm] = useState("");
  const [endDato, setEndDato] = useState<string | null>(null);
  const [savingOdo, setSavingOdo] = useState(false);
  const year = new Date().getFullYear();
  const endDefaultDate = `${year}-12-31`;

  useEffect(() => {
    if (!user) return;
    supabase.from("indstillinger").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      const d = data as any;
      if (d?.hjem_adresse) setHjem(d.hjem_adresse);
      if (d?.arbejde_adresse) setArbejde(d.arbejde_adresse);
    });
    (supabase.from("odometer_readings") as any)
      .select("type, km, dato")
      .eq("user_id", user.id)
      .order("dato", { ascending: true })
      .then(({ data }: any) => {
        if (!data) return;
        const start = data.find((r: any) => r.type === "start");
        const end = data.find((r: any) => r.type === "end");
        if (start) setStartReading({ km: Number(start.km), dato: start.dato });
        if (end) { setEndKm(String(end.km)); setEndDato(end.dato); }
      });
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("indstillinger").upsert({
      user_id: user.id,
      hjem_adresse: hjem || null,
      arbejde_adresse: arbejde || null,
    } as any, { onConflict: "user_id" });
    setSaving(false);
    if (error) toast.error("Kunne ikke gemme", { description: error.message });
    else toast.success("Gemt");
  };

  const saveEndReading = async () => {
    if (!user) return;
    const kmNum = parseFloat(endKm.replace(/\./g, "").replace(",", "."));
    if (isNaN(kmNum)) { toast.error("Indtast et tal"); return; }
    setSavingOdo(true);
    const { error } = await (supabase.from("odometer_readings") as any).upsert({
      user_id: user.id, type: "end", km: kmNum, dato: endDefaultDate,
    }, { onConflict: "user_id,type,year" });
    setSavingOdo(false);
    if (error) toast.error("Kunne ikke gemme", { description: error.message });
    else { toast.success("Gemt"); setEndDato(endDefaultDate); }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-2xl sm:text-3xl">Indstillinger</h1>
      <div className="bg-surface border border-border rounded-2xl p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Logget ind som</p>
        <p className="font-medium">{user?.email}</p>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg">Standard-adresser</h2>
          <p className="text-sm text-muted-foreground">Bruges som hurtige valg under "Fra" når du opretter en tur.</p>
        </div>
        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
            <Home size={12} /> Hjem
          </Label>
          <AddressAutocomplete value={hjem} onChange={(v) => setHjem(v)} placeholder="Fx Hovedgaden 1, 2800 Lyngby" className="h-12 rounded-xl" />
        </div>
        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
            <Briefcase size={12} /> Arbejde
          </Label>
          <AddressAutocomplete value={arbejde} onChange={(v) => setArbejde(v)} placeholder="Fx Vesterbrogade 10, 1620 København" className="h-12 rounded-xl" />
        </div>
        <Button onClick={save} disabled={saving} className="rounded-full">{saving ? "Gemmer…" : "Gem"}</Button>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg flex items-center gap-2"><Gauge size={18} /> Kilometertæller</h2>
          <p className="text-sm text-muted-foreground">SKAT kræver bilens kilometerstand ved årets start og slut.</p>
        </div>

        {startReading ? (
          <div className="text-sm">
            <span className="text-muted-foreground">Opstartsaflæsning: </span>
            <span className="num font-medium">{formatKm(startReading.km)} km</span>
            <span className="text-muted-foreground"> ({formatDanishDate(startReading.dato)})</span>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground italic">Ingen opstartsaflæsning registreret.</div>
        )}

        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5">
            Årsafslutning (31. dec)
          </Label>
          <Input
            inputMode="numeric"
            value={endKm}
            onChange={(e) => setEndKm(e.target.value)}
            placeholder="fx 67.890"
            className="h-12 rounded-xl num"
          />
          <p className="text-xs text-muted-foreground mt-2">
            Udfyld ved årets slutning inden du laver din årsrapport til revisor.
            {endDato && <> Senest gemt: {formatDanishDate(endDato)}.</>}
          </p>
        </div>
        <Button onClick={saveEndReading} disabled={savingOdo || !endKm.trim()} className="rounded-full">
          {savingOdo ? "Gemmer…" : "Gem årsafslutning"}
        </Button>
      </div>

      <Button onClick={signOut} variant="outline" className="rounded-full">Log ud</Button>
    </div>
  );
}
