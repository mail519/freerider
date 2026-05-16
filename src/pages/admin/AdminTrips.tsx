import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download } from "lucide-react";
import { downloadCsv } from "@/lib/admin";

type Row = {
  id: string;
  user_id: string;
  dato: string;
  formål: string;
  fra_adresse: string | null;
  til_adresse: string | null;
  km: number;
  beløb: number;
  status: string;
  user_navn: string | null;
  user_email: string | null;
};

export default function AdminTrips() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [userId, setUserId] = useState<string>("all");
  const [users, setUsers] = useState<{ id: string; label: string }[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: trips }, { data: profiles }] = await Promise.all([
        supabase
          .from("trips")
          .select("id, user_id, dato, formål, fra_adresse, til_adresse, km, beløb, status")
          .order("dato", { ascending: false })
          .limit(2000),
        supabase.from("profiles").select("id, navn, email"),
      ]);
      const pmap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      setUsers((profiles ?? []).map((p: any) => ({ id: p.id, label: p.navn || p.email || p.id.slice(0, 8) })));
      setRows(
        (trips ?? []).map((t: any) => {
          const p: any = pmap.get(t.user_id);
          return { ...t, user_navn: p?.navn ?? null, user_email: p?.email ?? null };
        }),
      );
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (userId !== "all" && r.user_id !== userId) return false;
      if (from && r.dato < from) return false;
      if (to && r.dato > to) return false;
      if (term) {
        const hay = `${r.user_navn ?? ""} ${r.user_email ?? ""} ${r.formål ?? ""} ${r.fra_adresse ?? ""} ${r.til_adresse ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [rows, q, from, to, userId]);

  const exportCsv = () => {
    downloadCsv(`ture-${new Date().toISOString().slice(0, 10)}.csv`, filtered.map((r) => ({
      Dato: r.dato,
      Bruger: r.user_navn || r.user_email || r.user_id,
      Email: r.user_email ?? "",
      Formål: r.formål,
      Fra: r.fra_adresse ?? "",
      Til: r.til_adresse ?? "",
      Km: Math.round(Number(r.km)),
      Beløb: Math.round(Number(r.beløb)),
      Status: r.status,
    })));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Alle ture</h1>
        <p className="text-sm text-muted-foreground">{filtered.length} af {rows.length} ture</p>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Fra</label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Til</label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Bruger</label>
          <Select value={userId} onValueChange={setUserId}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle brugere</SelectItem>
              {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Input
          placeholder="Søg på formål eller destination…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-sm"
        />
        <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}>
          <Download size={14} className="mr-2" /> Eksportér CSV
        </Button>
      </div>

      <div className="border border-border rounded-xl">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dato</TableHead>
              <TableHead>Bruger</TableHead>
              <TableHead>Formål</TableHead>
              <TableHead>Til</TableHead>
              <TableHead className="text-right">Km</TableHead>
              <TableHead className="text-right">Beløb</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Indlæser…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Ingen ture.</TableCell></TableRow>
            ) : filtered.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{new Date(r.dato).toLocaleDateString("da-DK")}</TableCell>
                <TableCell>
                  <Link to={`/admin/customers/${r.user_id}`} className="hover:underline">
                    {r.user_navn || r.user_email || r.user_id.slice(0, 8)}
                  </Link>
                </TableCell>
                <TableCell>{r.formål}</TableCell>
                <TableCell className="text-muted-foreground text-xs max-w-xs truncate">{r.til_adresse || "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{Math.round(Number(r.km))}</TableCell>
                <TableCell className="text-right tabular-nums">{Math.round(Number(r.beløb))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
