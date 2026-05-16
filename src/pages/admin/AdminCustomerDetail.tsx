import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowLeft, Download, Trash2, Plus, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { downloadCsv, logAdminAction } from "@/lib/admin";

type Plan = "free" | "trial" | "pro" | "cancelled";

const PLAN_VARIANT: Record<Plan, "default" | "secondary" | "destructive" | "outline"> = {
  trial: "default",
  pro: "default",
  free: "secondary",
  cancelled: "destructive",
};
const PLAN_LABEL: Record<Plan, string> = {
  free: "Gratis", trial: "Trial", pro: "Pro", cancelled: "Opsagt",
};

export default function AdminCustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<any>(null);
  const [trips, setTrips] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [newNote, setNewNote] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: "", date: new Date().toISOString().slice(0, 10), note: "" });
  const [delOpen, setDelOpen] = useState(false);
  const [delConfirm, setDelConfirm] = useState("");
  const [delStep, setDelStep] = useState<"input" | "final">("input");

  const load = async () => {
    if (!id) return;
    const [{ data: p }, { data: t }, { data: pay }, { data: n }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
      supabase.from("trips").select("*").eq("user_id", id).order("dato", { ascending: false }),
      supabase.from("manual_payments").select("*").eq("user_id", id).order("payment_date", { ascending: false }),
      supabase.from("admin_notes").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    ]);
    setProfile(p);
    setTrips(t ?? []);
    setPayments(pay ?? []);
    setNotes(n ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  async function callAction(action: string, payload?: any) {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-action", {
        body: { action, target_user_id: id, payload },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    } finally {
      setBusy(false);
    }
  }

  const onPlanChange = async (plan: Plan) => {
    try {
      await callAction("set_plan", { plan });
      toast.success(`Plan ændret til ${PLAN_LABEL[plan]}`);
      await load();
    } catch (e: any) { toast.error(e.message); }
  };

  const onSuspend = async (suspended: boolean) => {
    try {
      await callAction("suspend", { suspended });
      toast.success(suspended ? "Konto suspenderet" : "Konto reaktiveret");
      await load();
    } catch (e: any) { toast.error(e.message); }
  };

  const onResetPwd = async () => {
    try {
      await callAction("reset_password");
      toast.success("Reset-mail sendt");
    } catch (e: any) { toast.error(e.message); }
  };

  const onDelete = async () => {
    if (delConfirm.trim().toUpperCase() !== "SLET") {
      toast.error("Skriv SLET for at bekræfte");
      return;
    }
    try {
      await callAction("delete_user", { confirm: "SLET" });
      toast.success("Bruger slettet");
      window.location.href = "/admin/customers";
    } catch (e: any) { toast.error(e.message); }
  };

  const addPayment = async () => {
    const amount = Number(payForm.amount);
    if (!amount || !payForm.date) { toast.error("Beløb og dato kræves"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("manual_payments").insert({
      user_id: id!, amount_dkk: amount, payment_date: payForm.date, note: payForm.note || null, created_by: user!.id,
    });
    if (error) { toast.error(error.message); return; }
    await logAdminAction("manual_payment_added", id!, { amount, date: payForm.date, note: payForm.note });
    setPayOpen(false);
    setPayForm({ amount: "", date: new Date().toISOString().slice(0, 10), note: "" });
    toast.success("Betaling tilføjet");
    load();
  };

  const addNote = async () => {
    if (!newNote.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("admin_notes").insert({
      user_id: id!, note: newNote.trim(), created_by: user!.id,
    });
    if (error) { toast.error(error.message); return; }
    setNewNote("");
    load();
  };

  const deleteNote = async (nid: string) => {
    await supabase.from("admin_notes").delete().eq("id", nid);
    load();
  };

  const exportTrips = () => {
    downloadCsv(`ture-${profile.email || id}.csv`, trips.map((t) => ({
      Dato: t.dato, Formål: t.formål, Til: t.til_adresse ?? "", Km: Math.round(Number(t.km)), Beløb: Math.round(Number(t.beløb)),
    })));
  };

  if (loading) return <div className="text-muted-foreground">Indlæser…</div>;
  if (!profile) return <div>Bruger ikke fundet.</div>;

  const plan: Plan = (profile.plan as Plan) || "free";
  const tripsTotal = trips.reduce((s, t) => s + Number(t.beløb || 0), 0);

  return (
    <div className="space-y-6">
      <Link to="/admin/customers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} /> Tilbage til brugere
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{profile.navn || profile.email || "Bruger"}</h1>
            <Badge variant={PLAN_VARIANT[plan]}>{PLAN_LABEL[plan]}</Badge>
            {profile.suspended && <Badge variant="destructive">Suspenderet</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{profile.email}</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Profil</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <Field label="Navn" value={profile.navn} />
            <Field label="Email" value={profile.email} />
            <Field label="Virksomhed" value={profile.virksomhedsnavn} />
            <Field label="CVR" value={profile.cvr} />
            <Field label="Oprettet" value={new Date(profile.created_at).toLocaleString("da-DK")} />
            <Field label="Sidst aktiv" value={profile.last_active_at ? new Date(profile.last_active_at).toLocaleString("da-DK") : "—"} />
          </dl>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
            <div className="space-y-2">
              <Label className="text-xs">Plan</Label>
              <Select value={plan} onValueChange={(v) => onPlanChange(v as Plan)} disabled={busy}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Gratis</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="cancelled">Opsagt</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
              <div>
                <div className="text-sm font-medium">Suspendér konto</div>
                <div className="text-xs text-muted-foreground">Blokerer login</div>
              </div>
              <Switch checked={!!profile.suspended} onCheckedChange={onSuspend} disabled={busy} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onResetPwd} disabled={busy}>
              <KeyRound size={14} className="mr-2" /> Reset password
            </Button>

            <AlertDialog open={delOpen} onOpenChange={(o) => { setDelOpen(o); if (!o) { setDelConfirm(""); setDelStep("input"); } }}>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={busy}>
                  <Trash2 size={14} className="mr-2" /> Slet bruger
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                {delStep === "input" ? (
                  <>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Slet bruger permanent</AlertDialogTitle>
                      <AlertDialogDescription>
                        Dette sletter <strong>{profile.email}</strong> og alle data permanent. Skriv <strong>SLET</strong> for at fortsætte.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <Input value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} placeholder="SLET" autoFocus />
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => { setDelConfirm(""); setDelStep("input"); }}>Annullér</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={(e) => { e.preventDefault(); setDelStep("final"); }}
                        disabled={delConfirm.trim().toUpperCase() !== "SLET"}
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
                        <strong>{profile.email}</strong> og alle tilknyttede data slettes <strong>permanent</strong>. Dette kan ikke fortrydes.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => setDelStep("input")}>Tilbage</AlertDialogCancel>
                      <AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Ja, slet permanent
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </>
                )}
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="trips">
        <TabsList>
          <TabsTrigger value="trips">Ture ({trips.length})</TabsTrigger>
          <TabsTrigger value="payments">Betalinger ({payments.length})</TabsTrigger>
          <TabsTrigger value="notes">Noter ({notes.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="trips" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              {trips.length} ture · {Math.round(tripsTotal).toLocaleString("da-DK")} kr i alt
            </div>
            <Button variant="outline" size="sm" onClick={exportTrips} disabled={!trips.length}>
              <Download size={14} className="mr-2" /> Eksportér CSV
            </Button>
          </div>
          <div className="border border-border rounded-xl">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dato</TableHead>
                  <TableHead>Formål</TableHead>
                  <TableHead>Til</TableHead>
                  <TableHead className="text-right">Km</TableHead>
                  <TableHead className="text-right">Beløb</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trips.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Ingen ture.</TableCell></TableRow>
                ) : trips.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>{new Date(t.dato).toLocaleDateString("da-DK")}</TableCell>
                    <TableCell>{t.formål}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{t.til_adresse || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{Math.round(Number(t.km))}</TableCell>
                    <TableCell className="text-right tabular-nums">{Math.round(Number(t.beløb))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="payments" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Manuel betalingslog (placeholder for Stripe)</div>
            <Dialog open={payOpen} onOpenChange={setPayOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus size={14} className="mr-2" /> Tilføj betaling</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Manuel betaling</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Beløb (kr)</Label>
                    <Input type="number" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
                  </div>
                  <div>
                    <Label>Dato</Label>
                    <Input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} />
                  </div>
                  <div>
                    <Label>Note</Label>
                    <Input placeholder="fx Bankoverførsel april 2026" value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPayOpen(false)}>Annullér</Button>
                  <Button onClick={addPayment}>Gem</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          <div className="border border-border rounded-xl">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dato</TableHead>
                  <TableHead className="text-right">Beløb (kr)</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Registreret</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Ingen betalinger.</TableCell></TableRow>
                ) : payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{new Date(p.payment_date).toLocaleDateString("da-DK")}</TableCell>
                    <TableCell className="text-right tabular-nums">{Math.round(Number(p.amount_dkk))}</TableCell>
                    <TableCell>{p.note || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString("da-DK")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="notes" className="space-y-3">
          <div className="space-y-2">
            <Textarea placeholder="Skriv intern note…" value={newNote} onChange={(e) => setNewNote(e.target.value)} rows={3} />
            <Button size="sm" onClick={addNote} disabled={!newNote.trim()}>Gem note</Button>
          </div>
          <div className="space-y-2">
            {notes.length === 0 ? (
              <div className="text-sm text-muted-foreground">Ingen noter.</div>
            ) : notes.map((n) => (
              <div key={n.id} className="border border-border rounded-xl p-3 flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="text-xs text-muted-foreground mb-1">{new Date(n.created_at).toLocaleString("da-DK")}</div>
                  <div className="text-sm whitespace-pre-wrap">{n.note}</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteNote(n.id)}>
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || "—"}</dd>
    </div>
  );
}
