import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type Row = {
  id: string;
  navn: string | null;
  email: string | null;
  virksomhedsnavn: string | null;
  cvr: string | null;
  created_at: string;
  trip_count: number;
  total_km: number;
  last_trip_at: string | null;
};

type SortKey = "created_at" | "last_trip_at";

export default function AdminCustomers() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [emailConfirm, setEmailConfirm] = useState("");
  const [confirmStep, setConfirmStep] = useState<"input" | "final">("input");
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: profiles }, { data: trips }] = await Promise.all([
      supabase.from("profiles").select("id, navn, email, virksomhedsnavn, cvr, created_at"),
      supabase.from("trips").select("user_id, km, dato, created_at"),
    ]);
    const byUser = new Map<string, { count: number; km: number; last: string | null }>();
    (trips ?? []).forEach((t: any) => {
      const cur = byUser.get(t.user_id) ?? { count: 0, km: 0, last: null };
      cur.count += 1;
      cur.km += Number(t.km || 0);
      const ts = t.dato || t.created_at;
      if (!cur.last || ts > cur.last) cur.last = ts;
      byUser.set(t.user_id, cur);
    });
    const out: Row[] = (profiles ?? []).map((p: any) => {
      const s = byUser.get(p.id);
      return {
        id: p.id,
        navn: p.navn,
        email: p.email,
        virksomhedsnavn: p.virksomhedsnavn,
        cvr: p.cvr,
        created_at: p.created_at,
        trip_count: s?.count ?? 0,
        total_km: s?.km ?? 0,
        last_trip_at: s?.last ?? null,
      };
    });
    setRows(out);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let out = rows;
    if (term) {
      out = rows.filter(
        (r) =>
          r.navn?.toLowerCase().includes(term) ||
          r.email?.toLowerCase().includes(term) ||
          r.cvr?.toLowerCase().includes(term),
      );
    }
    out = [...out].sort((a, b) => {
      const av = (sortKey === "created_at" ? a.created_at : a.last_trip_at) ?? "";
      const bv = (sortKey === "created_at" ? b.created_at : b.last_trip_at) ?? "";
      return bv.localeCompare(av);
    });
    return out;
  }, [rows, q, sortKey]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-action", {
        body: {
          action: "delete_user",
          target_user_id: toDelete.id,
          payload: { confirm: "SLET" },
        },
      });
      if (error || (data as any)?.error) throw new Error((data as any)?.error || error?.message);
      toast({ title: "Bruger slettet", description: `${toDelete.email ?? toDelete.navn ?? "Bruger"} og alle data er fjernet.` });
      setRows((r) => r.filter((x) => x.id !== toDelete.id));
      setToDelete(null);
      setEmailConfirm("");
      setConfirmStep("input");
    } catch (e: any) {
      toast({ title: "Kunne ikke slette", description: e.message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Brugere</h1>
        <p className="text-sm text-muted-foreground">{rows.length} brugere</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          placeholder="Søg på navn, email eller CVR…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-sm"
        />
        <div className="flex gap-2">
          <Button
            variant={sortKey === "created_at" ? "default" : "outline"}
            size="sm"
            onClick={() => setSortKey("created_at")}
          >
            Oprettet
          </Button>
          <Button
            variant={sortKey === "last_trip_at" ? "default" : "outline"}
            size="sm"
            onClick={() => setSortKey("last_trip_at")}
          >
            Sidst aktiv
          </Button>
        </div>
      </div>

      <div className="border border-border rounded-xl">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Navn</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Virksomhed</TableHead>
              <TableHead>CVR</TableHead>
              <TableHead>Oprettet</TableHead>
              <TableHead className="text-right">Ture</TableHead>
              <TableHead className="text-right">Km</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Indlæser…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Ingen brugere fundet.</TableCell></TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link to={`/admin/customers/${r.id}`} className="font-medium hover:underline">
                      {r.navn || "—"}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.email || "—"}</TableCell>
                  <TableCell>{r.virksomhedsnavn || "—"}</TableCell>
                  <TableCell>{r.cvr || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString("da-DK")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.trip_count}</TableCell>
                  <TableCell className="text-right tabular-nums">{Math.round(r.total_km)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        setToDelete(r);
                        setEmailConfirm("");
                        setConfirmStep("input");
                      }}
                      aria-label="Slet bruger"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o) { setToDelete(null); setEmailConfirm(""); setConfirmStep("input"); } }}>
        <AlertDialogContent>
          {confirmStep === "input" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Slet bruger og alle data?</AlertDialogTitle>
                <AlertDialogDescription>
                  Dette sletter <strong>{toDelete?.navn || toDelete?.email}</strong> permanent — inkl. ture, kunder, indstillinger og betalinger. Handlingen kan ikke fortrydes.
                  <br /><br />
                  Skriv <strong>SLET</strong> for at fortsætte.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Input
                value={emailConfirm}
                onChange={(e) => setEmailConfirm(e.target.value)}
                placeholder="SLET"
                autoFocus
              />
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Annullér</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => { e.preventDefault(); setConfirmStep("final"); }}
                  disabled={emailConfirm.trim().toUpperCase() !== "SLET"}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Fortsæt
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Er du helt sikker?</AlertDialogTitle>
                <AlertDialogDescription>
                  <strong>{toDelete?.email || toDelete?.navn}</strong> og alle tilknyttede data slettes <strong>permanent</strong>. Dette kan ikke fortrydes.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting} onClick={() => setConfirmStep("input")}>Tilbage</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => { e.preventDefault(); handleDelete(); }}
                  disabled={deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting ? "Sletter…" : "Ja, slet permanent"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
