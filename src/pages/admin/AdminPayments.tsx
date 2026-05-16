import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AdminPayments() {
  const [rows, setRows] = useState<any[]>([]);
  const [users, setUsers] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: pays }, { data: profs }] = await Promise.all([
        supabase.from("manual_payments").select("*").order("payment_date", { ascending: false }).limit(500),
        supabase.from("profiles").select("id, navn, email"),
      ]);
      setUsers(new Map((profs ?? []).map((p: any) => [p.id, p])));
      setRows(pays ?? []);
      setLoading(false);
    })();
  }, []);

  const total = rows.reduce((s, r) => s + Number(r.amount_dkk || 0), 0);

  return (
    <div className="space-y-6 text-[#0f0f0f]">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Betalinger</h1>
        <p className="text-sm" style={{ color: "rgba(15,15,15,0.55)" }}>
          {rows.length} manuelle betalinger · {Math.round(total).toLocaleString("da-DK")} kr i alt
        </p>
      </div>

      <div className="rounded-xl" style={{ background: "#ffffff", border: "0.5px solid rgba(15,15,15,0.1)" }}>
        <Table>
          <TableHeader>
            <TableRow className="border-black/[0.08] hover:bg-transparent">
              <TableHead className="text-black/55">Dato</TableHead>
              <TableHead className="text-black/55">Bruger</TableHead>
              <TableHead className="text-black/55 text-right">Beløb (kr)</TableHead>
              <TableHead className="text-black/55">Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={4} className="text-center text-black/55">Indlæser…</TableCell></TableRow>
            ) : rows.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center text-black/55">Ingen betalinger registreret.</TableCell></TableRow>
            ) : rows.map((r) => {
              const u = users.get(r.user_id);
              return (
                <TableRow key={r.id} className="border-black/[0.08] hover:bg-white/[0.04]">
                  <TableCell>{new Date(r.payment_date).toLocaleDateString("da-DK")}</TableCell>
                  <TableCell>
                    <Link to={`/admin/customers/${r.user_id}`} className="hover:underline">
                      {u?.navn || u?.email || r.user_id.slice(0, 8)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{Math.round(Number(r.amount_dkk))}</TableCell>
                  <TableCell className="text-black/70">{r.note || "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
