import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Check, X, RefreshCw, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

type Check = { name: string; ok: boolean; error?: string; ms?: number };

export default function AdminSettings() {
  const [checks, setChecks] = useState<Check[]>([]);
  const [running, setRunning] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [removeTarget, setRemoveTarget] = useState<any>(null);

  const runChecks = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-system-status");
      if (error) throw error;
      setChecks((data as any).checks ?? []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRunning(false);
    }
  };

  const loadAdmins = async () => {
    const { data: roles } = await supabase.from("user_roles").select("user_id, created_at").eq("role", "admin");
    if (!roles?.length) { setAdmins([]); return; }
    const { data: profs } = await supabase.from("profiles").select("id, email, navn").in("id", roles.map((r: any) => r.user_id));
    const pmap = new Map((profs ?? []).map((p: any) => [p.id, p]));
    setAdmins(roles.map((r: any) => ({
      ...r, ...(pmap.get(r.user_id) ?? {}),
    })));
  };

  useEffect(() => { runChecks(); loadAdmins(); }, []);

  const addAdmin = async () => {
    if (!newAdminEmail.trim()) return;
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-action", {
        body: { action: "add_admin", target_user_id: "00000000-0000-0000-0000-000000000000", payload: { email: newAdminEmail.trim() } },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Admin tilføjet");
      setNewAdminEmail("");
      loadAdmins();
    } catch (e: any) { toast.error(e.message); }
  };

  const removeAdmin = async () => {
    if (!removeTarget) return;
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-action", {
        body: { action: "remove_admin", target_user_id: removeTarget.user_id },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Admin fjernet");
      setRemoveTarget(null);
      loadAdmins();
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Admin-indstillinger</h1>
        <p className="text-sm text-muted-foreground">Konfiguration og system-status</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">System Status</CardTitle>
          <Button variant="outline" size="sm" onClick={runChecks} disabled={running}>
            <RefreshCw size={14} className={`mr-2 ${running ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {checks.length === 0 && !running && <li className="py-3 text-sm text-muted-foreground">Ingen data endnu.</li>}
            {checks.map((c) => (
              <li key={c.name} className="flex items-center justify-between py-3">
                <div>
                  <div className="text-sm font-medium">{c.name}</div>
                  {c.error && <div className="text-xs text-destructive">{c.error}</div>}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {c.ms != null && <span className="text-xs text-muted-foreground tabular-nums">{c.ms} ms</span>}
                  {c.ok ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600"><Check size={16} /> OK</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-destructive"><X size={16} /> Fejl</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Admin-brugere</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input placeholder="email@eksempel.dk" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} />
            <Button onClick={addAdmin}><Plus size={14} className="mr-2" /> Tilføj</Button>
          </div>
          <ul className="divide-y divide-border">
            {admins.length === 0 ? (
              <li className="py-3 text-sm text-muted-foreground">Ingen admins.</li>
            ) : admins.map((a) => (
              <li key={a.user_id} className="flex items-center justify-between py-3">
                <div>
                  <div className="text-sm font-medium">{a.navn || a.email || a.user_id}</div>
                  <div className="text-xs text-muted-foreground">{a.email} · oprettet {new Date(a.created_at).toLocaleDateString("da-DK")}</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setRemoveTarget(a)}>
                  <Trash2 size={14} />
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <AlertDialog open={!!removeTarget} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Fjern admin-rettighed</AlertDialogTitle>
            <AlertDialogDescription>
              Fjern admin-adgang for <strong>{removeTarget?.email}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annullér</AlertDialogCancel>
            <AlertDialogAction onClick={removeAdmin}>Fjern</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
