import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search } from "lucide-react";

type Kunde = {
  id: string;
  navn: string;
  adresse: string | null;
  cvr: string | null;
  email: string | null;
  noter: string | null;
};

type TripCount = { kunde_id: string | null; km: number; beløb: number };

export default function Kunder() {
  const { user } = useAuth();
  const [kunder, setKunder] = useState<Kunde[]>([]);
  const [stats, setStats] = useState<Record<string, { count: number; km: number; beløb: number }>>({});
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Kunde | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("kunder").select("id, navn, adresse, cvr, email, noter").order("navn");
    setKunder((data ?? []) as Kunde[]);
    const { data: trips } = await (supabase.from("trips") as any).select("kunde_id, km, beløb");
    const map: Record<string, { count: number; km: number; beløb: number }> = {};
    ((trips ?? []) as TripCount[]).forEach((t) => {
      if (!t.kunde_id) return;
      const cur = map[t.kunde_id] ?? { count: 0, km: 0, beløb: 0 };
      cur.count += 1;
      cur.km += Number(t.km);
      cur.beløb += Number(t.beløb);
      map[t.kunde_id] = cur;
    });
    setStats(map);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("kunder-trips-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "kunder" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "trips" }, () => load())
      .subscribe();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [user, load]);

  const filtered = kunder.filter((k) =>
    !query.trim() || k.navn.toLowerCase().includes(query.toLowerCase()) || (k.adresse ?? "").toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl mb-2">Kunder</h1>
          <p className="text-sm text-muted-foreground">{kunder.length} {kunder.length === 1 ? "kunde" : "kunder"}</p>
        </div>
        <Button onClick={() => setCreating(true)} className="rounded-full shrink-0 px-3 sm:px-4">
          <Plus size={16} className="sm:mr-1" /> <span className="hidden sm:inline">Ny kunde</span>
        </Button>
      </header>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Søg…"
          className="pl-9 h-11 rounded-xl bg-surface border-border"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-butter/40 rounded-2xl p-8 text-center">
          <p className="text-butter-foreground">
            {kunder.length === 0 ? "Ingen kunder endnu — opret en eller nævn en i en tur." : "Ingen kunder matcher søgningen."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((k) => {
            const s = stats[k.id];
            return (
              <li key={k.id}>
                <button
                  type="button"
                  onClick={() => setEditing(k)}
                  className="w-full text-left bg-surface border border-border rounded-xl p-4 hover:bg-secondary/40 transition group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium flex items-center gap-2">
                        {k.navn}
                        <Pencil size={12} className="opacity-0 group-hover:opacity-60 transition" />
                      </p>
                      {k.adresse && <p className="text-xs text-muted-foreground mt-1 truncate">{k.adresse}</p>}
                      {(k.cvr || k.email) && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">
                          {[k.cvr && `CVR ${k.cvr}`, k.email].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                    {s && (
                      <div className="text-right shrink-0">
                        <p className="num font-semibold">{s.count} {s.count === 1 ? "tur" : "ture"}</p>
                        <p className="num text-sm text-muted-foreground">{s.km.toFixed(0)} km · {Math.round(s.beløb)} kr</p>
                      </div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {(editing || creating) && (
        <KundeSheet
          kunde={editing}
          onClose={() => { setEditing(null); setCreating(false); }}
          onSaved={() => { setEditing(null); setCreating(false); load(); }}
        />
      )}
    </div>
  );
}

function KundeSheet({ kunde, onClose, onSaved }: { kunde: Kunde | null; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [k, setK] = useState<Kunde>(kunde ?? { id: "", navn: "", adresse: "", cvr: "", email: "", noter: "" });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const save = async () => {
    if (!user) return;
    if (!k.navn.trim()) { toast.error("Angiv et navn"); return; }
    setSaving(true);
    try {
      if (kunde) {
        const { error } = await supabase.from("kunder").update({
          navn: k.navn.trim(),
          adresse: k.adresse || null,
          cvr: k.cvr || null,
          email: k.email || null,
          noter: k.noter || null,
        }).eq("id", kunde.id);
        if (error) throw error;
        toast.success("Kunde opdateret");
      } else {
        const { error } = await supabase.from("kunder").insert({
          user_id: user.id,
          navn: k.navn.trim(),
          adresse: k.adresse || null,
          cvr: k.cvr || null,
          email: k.email || null,
          noter: k.noter || null,
        });
        if (error) throw error;
        toast.success("Kunde oprettet");
      }
      onSaved();
    } catch (e: any) {
      toast.error("Kunne ikke gemme", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!kunde) return;
    if (!confirm(`Slet ${kunde.navn}? Tilknyttede ture beholdes.`)) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from("kunder").delete().eq("id", kunde.id);
      if (error) throw error;
      toast.success("Kunde slettet");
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
          <h2 className="text-2xl mb-1">{kunde ? "Rediger kunde" : "Ny kunde"}</h2>
          <p className="text-sm text-muted-foreground mb-6">Detaljer bruges på fakturaer og rapporter.</p>

          <div className="space-y-4">
            <Field label="Navn">
              <Input value={k.navn} onChange={(e) => setK({ ...k, navn: e.target.value })} className="h-12 rounded-xl" />
            </Field>
            <Field label="Adresse">
              <Input value={k.adresse ?? ""} onChange={(e) => setK({ ...k, adresse: e.target.value })} className="h-12 rounded-xl" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="CVR">
                <Input value={k.cvr ?? ""} onChange={(e) => setK({ ...k, cvr: e.target.value })} className="h-12 rounded-xl num" />
              </Field>
              <Field label="Email">
                <Input type="email" value={k.email ?? ""} onChange={(e) => setK({ ...k, email: e.target.value })} className="h-12 rounded-xl" />
              </Field>
            </div>
            <Field label="Noter">
              <Input value={k.noter ?? ""} onChange={(e) => setK({ ...k, noter: e.target.value })} className="h-12 rounded-xl" placeholder="Valgfri" />
            </Field>
          </div>

          <div className="flex gap-3 mt-8">
            {kunde && (
              <Button variant="ghost" onClick={remove} disabled={deleting} className="rounded-full text-destructive hover:text-destructive">
                <Trash2 size={16} className="mr-1" />
                {deleting ? "Sletter…" : "Slet"}
              </Button>
            )}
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
