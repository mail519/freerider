import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Action = {
  id: string;
  created_at: string;
  admin_id: string;
  action: string;
  target_user_id: string | null;
  details: any;
};

const ACTION_LABEL: Record<string, string> = {
  set_plan: "Plan ændret",
  suspend: "Suspension ændret",
  delete_user: "Bruger slettet",
  reset_password: "Password reset sendt",
  add_admin: "Admin tilføjet",
  remove_admin: "Admin fjernet",
  manual_payment_added: "Manuel betaling tilføjet",
};

export default function AdminAuditLog() {
  const [rows, setRows] = useState<Action[]>([]);
  const [users, setUsers] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [adminFilter, setAdminFilter] = useState("all");

  useEffect(() => {
    (async () => {
      const [{ data: actions }, { data: profiles }] = await Promise.all([
        supabase.from("admin_actions").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("profiles").select("id, navn, email"),
      ]);
      setUsers(new Map((profiles ?? []).map((p: any) => [p.id, p])));
      setRows(actions ?? []);
      setLoading(false);
    })();
  }, []);

  const adminOptions = useMemo(() => {
    const ids = Array.from(new Set(rows.map((r) => r.admin_id)));
    return ids.map((id) => {
      const u = users.get(id);
      return { id, label: u?.navn || u?.email || id.slice(0, 8) };
    });
  }, [rows, users]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (adminFilter !== "all" && r.admin_id !== adminFilter) return false;
      const d = r.created_at.slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }, [rows, adminFilter, from, to]);

  const detailSummary = (r: Action) => {
    const d = r.details?.payload ?? r.details;
    if (!d) return "";
    if (r.action === "set_plan") return `→ ${d.plan}`;
    if (r.action === "suspend") return d.suspended ? "suspenderet" : "reaktiveret";
    if (r.action === "manual_payment_added") return `${d.amount} kr`;
    if (r.action === "add_admin") return d.email ?? "";
    return "";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-muted-foreground">{filtered.length} af {rows.length} handlinger</p>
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
          <label className="text-xs text-muted-foreground">Admin</label>
          <Select value={adminFilter} onValueChange={setAdminFilter}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle admins</SelectItem>
              {adminOptions.map((a) => <SelectItem key={a.id} value={a.id}>{a.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border border-border rounded-xl">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tidspunkt</TableHead>
              <TableHead>Admin</TableHead>
              <TableHead>Handling</TableHead>
              <TableHead>Bruger</TableHead>
              <TableHead>Detaljer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Indlæser…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Ingen handlinger.</TableCell></TableRow>
            ) : filtered.map((r) => {
              const admin = users.get(r.admin_id);
              const target = r.target_user_id ? users.get(r.target_user_id) : null;
              return (
                <TableRow key={r.id}>
                  <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("da-DK")}</TableCell>
                  <TableCell>{admin?.navn || admin?.email || r.admin_id.slice(0, 8)}</TableCell>
                  <TableCell>{ACTION_LABEL[r.action] ?? r.action}</TableCell>
                  <TableCell className="text-muted-foreground">{target?.email || target?.navn || (r.target_user_id?.slice(0, 8) ?? "—")}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{detailSummary(r)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
