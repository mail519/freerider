import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { EditTripSheet, type EditableTrip } from "@/components/EditTripSheet";
import { Pencil } from "lucide-react";

type Trip = EditableTrip & { status: string };

export default function Ture() {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [editing, setEditing] = useState<Trip | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    const start = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const endDate = new Date(y, m, 1).toISOString().slice(0, 10);
    (supabase.from("trips") as any)
      .select("id, dato, formål, km, sats, beløb, fra_adresse, til_adresse, status, retur, noter")
      .gte("dato", start).lt("dato", endDate)
      .order("dato", { ascending: false })
      .then(({ data }: { data: any }) => setTrips(((data ?? []) as unknown) as Trip[]));
  }, [user, month]);

  useEffect(() => { load(); }, [load]);

  const totalKm = trips.reduce((s, t) => s + Number(t.km), 0);
  const totalBeløb = trips.reduce((s, t) => s + Number(t.beløb), 0);
  const monthLabel = new Intl.DateTimeFormat("da-DK", { month: "long", year: "numeric" }).format(new Date(`${month}-01`));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl mb-2">Ture</h1>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="bg-surface border border-border rounded-xl px-3 py-2 text-sm num"
        />
      </header>

      <div className="bg-foreground text-background rounded-2xl p-4 sm:p-5">
        <p className="text-[11px] sm:text-xs uppercase tracking-wider opacity-70 mb-2">{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</p>
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <p className="num"><span className="text-2xl sm:text-3xl font-semibold">{totalKm.toFixed(1)}</span> <span className="opacity-70">km</span></p>
          <p className="num"><span className="text-2xl sm:text-3xl font-semibold">{Math.round(totalBeløb).toLocaleString("da-DK")}</span> <span className="opacity-70">kr</span></p>
        </div>
        <p className="text-xs opacity-70 mt-2">{trips.length} {trips.length === 1 ? "tur" : "ture"}</p>
      </div>

      {trips.length === 0 ? (
        <div className="bg-butter/40 rounded-2xl p-8 text-center">
          <p className="text-butter-foreground">Ingen ture i denne måned.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {trips.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setEditing(t)}
                className="w-full text-left bg-surface border border-border rounded-xl p-4 hover:bg-secondary/40 transition group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium flex items-center gap-2">
                      {t.formål}
                      <Pencil size={12} className="opacity-0 group-hover:opacity-60 transition" />
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {t.fra_adresse} → {t.til_adresse}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 num">
                      {new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(t.dato))}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="num font-semibold">{Number(t.km).toFixed(1)} km</p>
                    <p className="num text-sm text-muted-foreground">{Math.round(Number(t.beløb))} kr</p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <EditTripSheet
          trip={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
