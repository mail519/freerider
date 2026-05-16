import { useEffect, useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type StatScope = "monthKm" | "monthBeløb" | "ytdKm" | "ytdBeløb";

type Row = { dato: string; km: number; beløb: number; formål: string; kunde_id: string | null; til_adresse: string | null };

const META: Record<StatScope, { title: string; period: "month" | "ytd"; metric: "km" | "beløb" }> = {
  monthKm: { title: "Km denne måned", period: "month", metric: "km" },
  monthBeløb: { title: "Beløb denne måned", period: "month", metric: "beløb" },
  ytdKm: { title: "Km år til dato", period: "ytd", metric: "km" },
  ytdBeløb: { title: "Beløb år til dato", period: "ytd", metric: "beløb" },
};

const fmtKm = (n: number) => `${n.toLocaleString("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
const fmtKr = (n: number) => `${n.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;

export function StatDetailSheet({ scope, onClose }: { scope: StatScope; onClose: () => void }) {
  const { user } = useAuth();
  const meta = META[scope];
  const [rows, setRows] = useState<Row[]>([]);
  const [kunder, setKunder] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const start = meta.period === "month"
      ? new Date(now.getFullYear(), now.getMonth(), 1)
      : new Date(now.getFullYear(), 0, 1);
    const startISO = start.toISOString().slice(0, 10);
    (async () => {
      setLoading(true);
      const { data } = await (supabase.from("trips") as any)
        .select("dato, km, beløb, formål, kunde_id, til_adresse")
        .gte("dato", startISO)
        .order("dato", { ascending: false });
      const r = (data ?? []) as Row[];
      setRows(r);
      const ids = Array.from(new Set(r.map((x) => x.kunde_id).filter(Boolean))) as string[];
      if (ids.length) {
        const { data: ks } = await supabase.from("kunder").select("id, navn").in("id", ids);
        const map: Record<string, string> = {};
        (ks ?? []).forEach((k: any) => { map[k.id] = k.navn; });
        setKunder(map);
      }
      setLoading(false);
    })();
  }, [user, scope]);

  const totalKm = rows.reduce((s, r) => s + Number(r.km), 0);
  const totalBeløb = rows.reduce((s, r) => s + Number(r.beløb), 0);
  const total = meta.metric === "km" ? totalKm : totalBeløb;
  const fmtTotal = meta.metric === "km" ? fmtKm(total) : fmtKr(total);
  const avg = rows.length ? total / rows.length : 0;
  const fmtAvg = meta.metric === "km" ? fmtKm(avg) : fmtKr(avg);

  // Group by month (YTD) or by day-of-week (month)
  const buckets: { label: string; value: number }[] = (() => {
    if (meta.period === "ytd") {
      const m: Record<string, number> = {};
      rows.forEach((r) => {
        const d = new Date(r.dato);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        m[key] = (m[key] ?? 0) + Number(r[meta.metric]);
      });
      return Object.entries(m)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => {
          const [y, mo] = k.split("-").map(Number);
          const label = new Intl.DateTimeFormat("da-DK", { month: "short" }).format(new Date(y, mo - 1, 1));
          return { label, value: v };
        });
    } else {
      const m: Record<string, number> = {};
      rows.forEach((r) => {
        const d = new Date(r.dato);
        const key = String(d.getDate()).padStart(2, "0");
        m[key] = (m[key] ?? 0) + Number(r[meta.metric]);
      });
      return Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ label: k, value: v }));
    }
  })();

  const max = Math.max(1, ...buckets.map((b) => b.value));

  // Top kunder
  const byKunde: Record<string, { km: number; beløb: number; count: number; navn: string }> = {};
  rows.forEach((r) => {
    const key = r.kunde_id ?? "__none__";
    const navn = r.kunde_id ? (kunder[r.kunde_id] ?? "Ukendt kunde") : "Uden kunde";
    const cur = byKunde[key] ?? { km: 0, beløb: 0, count: 0, navn };
    cur.km += Number(r.km);
    cur.beløb += Number(r.beløb);
    cur.count += 1;
    byKunde[key] = cur;
  });
  const topKunder = Object.values(byKunde)
    .sort((a, b) => (meta.metric === "km" ? b.km - a.km : b.beløb - a.beløb))
    .slice(0, 5);

  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="rounded-t-3xl border-0 max-h-[92vh] overflow-y-auto p-0">
        <div className="px-6 pt-6 pb-8 max-w-2xl mx-auto">
          <div className="w-12 h-1.5 rounded-full bg-border mx-auto mb-6" />
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{meta.title}</p>
          <h2 className="text-4xl mt-1 num font-semibold">{fmtTotal}</h2>
          <p className="text-sm text-muted-foreground mt-2">
            {rows.length} {rows.length === 1 ? "tur" : "ture"} · gennemsnit {fmtAvg} pr. tur
          </p>

          {loading ? (
            <p className="text-sm text-muted-foreground mt-8">Indlæser…</p>
          ) : rows.length === 0 ? (
            <div className="bg-butter/40 rounded-xl p-6 text-center mt-8">
              <p className="text-butter-foreground text-sm">Ingen ture i perioden endnu.</p>
            </div>
          ) : (
            <>
              {/* Bar chart */}
              <section className="mt-8">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-medium mb-4">
                  {meta.period === "ytd" ? "Pr. måned" : "Pr. dag"}
                </p>
                <div className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex items-end gap-1.5 h-40">
                    {buckets.map((b, i) => (
                      <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className="w-full bg-foreground rounded-sm transition-all"
                            style={{ height: `${Math.max(2, (b.value / max) * 100)}%` }}
                            title={meta.metric === "km" ? fmtKm(b.value) : fmtKr(b.value)}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground num truncate w-full text-center">{b.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Top kunder */}
              <section className="mt-6">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-medium mb-4">Top kunder</p>
                <div className="bg-surface border border-border rounded-2xl p-5">
                  <ul className="divide-y divide-border">
                    {topKunder.map((k, i) => {
                      const v = meta.metric === "km" ? k.km : k.beløb;
                      const pct = total > 0 ? (v / total) * 100 : 0;
                      return (
                        <li key={i} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-baseline justify-between gap-4">
                            <p className="font-medium truncate">{k.navn}</p>
                            <p className="num font-semibold shrink-0">
                              {meta.metric === "km" ? fmtKm(k.km) : fmtKr(k.beløb)}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-xs text-muted-foreground mt-1 num">
                            <span>{k.count} {k.count === 1 ? "tur" : "ture"}</span>
                            <span>{pct.toFixed(1)}%</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>

              {/* Top destinationer */}
              <section className="mt-6">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-medium mb-4">Største ture</p>
                <div className="bg-surface border border-border rounded-2xl p-5">
                  <ul className="divide-y divide-border">
                    {[...rows]
                      .sort((a, b) => Number(b[meta.metric]) - Number(a[meta.metric]))
                      .slice(0, 5)
                      .map((r, i) => (
                        <li key={i} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-medium truncate">{r.formål}</p>
                            <p className="text-xs text-muted-foreground mt-1 num truncate">
                              {new Intl.DateTimeFormat("da-DK", { day: "2-digit", month: "2-digit" }).format(new Date(r.dato))}
                              {r.til_adresse ? ` · ${r.til_adresse}` : ""}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="num font-semibold">{fmtKm(Number(r.km))}</p>
                            <p className="num text-xs text-muted-foreground">{fmtKr(Number(r.beløb))}</p>
                          </div>
                        </li>
                      ))}
                  </ul>
                </div>
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
