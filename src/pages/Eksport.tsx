import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Row = {
  id: string;
  dato: string;
  formål: string;
  fra_adresse: string | null;
  til_adresse: string | null;
  km: number;
  sats: number;
  beløb: number;
  retur: boolean;
  created_at?: string;
};

type Profile = {
  navn: string | null;
  virksomhedsnavn: string | null;
  cvr: string | null;
  hjem_adresse: string | null;
};

type Indst = {
  hjem_adresse: string | null;
  arbejde_adresse: string | null;
  lav_sats: number;
  høj_sats: number;
  tærskel_km: number;
};

function firstOfMonth(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), 1);
  return x.toISOString().slice(0, 10);
}
function lastOfMonth(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return x.toISOString().slice(0, 10);
}

const MONTHS_DA = ["Januar", "Februar", "Marts", "April", "Maj", "Juni", "Juli", "August", "September", "Oktober", "November", "December"];

const sanitizeFilename = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "Bruger";

export default function Eksport() {
  const { user } = useAuth();
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(lastOfMonth());
  const [rows, setRows] = useState<Row[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [indst, setIndst] = useState<Indst | null>(null);
  const [odo, setOdo] = useState<{ start?: { km: number; dato: string }; end?: { km: number; dato: string } }>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("navn, virksomhedsnavn, cvr, hjem_adresse").eq("id", user.id).maybeSingle()
      .then(({ data }) => setProfile((data as Profile) ?? null));
    (supabase.from("indstillinger") as any).select("hjem_adresse, arbejde_adresse, lav_sats, høj_sats, tærskel_km").eq("user_id", user.id).maybeSingle()
      .then(({ data }: any) => setIndst((data as Indst) ?? null));
    (supabase.from("odometer_readings") as any)
      .select("type, km, dato")
      .eq("user_id", user.id)
      .then(({ data }: any) => {
        if (!data) return;
        const o: any = {};
        for (const r of data) o[r.type] = { km: Number(r.km), dato: r.dato };
        setOdo(o);
      });
  }, [user]);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase.from("trips") as any)
      .select("id, dato, formål, fra_adresse, til_adresse, km, sats, beløb, retur, created_at")
      .gte("dato", from).lte("dato", to)
      .order("dato", { ascending: true });
    setLoading(false);
    if (error) { toast.error("Kunne ikke hente ture"); return; }
    setRows((data ?? []) as Row[]);
  };

  useEffect(() => { if (user) load(); }, [user]);

  const totals = useMemo(() => {
    const km = rows.reduce((s, r) => s + Number(r.km), 0);
    const beløb = rows.reduce((s, r) => s + Number(r.beløb), 0);
    return { km, beløb, count: rows.length };
  }, [rows]);

  const formatDanishDate = (iso: string) =>
    new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
  const formatKm = (n: number) => Math.round(n).toLocaleString("da-DK");

  const odoHeaderText = (() => {
    if (odo.start && odo.end) return `Kilometertæller: ${formatKm(odo.start.km)} km (${formatDanishDate(odo.start.dato)}) → ${formatKm(odo.end.km)} km (${formatDanishDate(odo.end.dato)})`;
    if (odo.start) return `Kilometertæller ved opstart: ${formatKm(odo.start.km)} km (${formatDanishDate(odo.start.dato)})`;
    return "OBS: Kilometertæller ikke registreret — udfyld i Indstillinger.";
  })();

  const exportExcel = async () => {
    if (rows.length === 0) { toast("Ingen ture i perioden"); return; }

    const wb = new ExcelJS.Workbook();
    wb.creator = "Freerider";
    wb.created = new Date();

    const navn = profile?.navn || profile?.virksomhedsnavn || "—";
    const cvr = profile?.cvr || "—";
    const hjem = indst?.hjem_adresse || profile?.hjem_adresse || "—";
    const arbejde = indst?.arbejde_adresse;
    const regnr = "—"; // Ikke registreret i systemet
    const lavSats = Number(indst?.lav_sats ?? 3.94);
    const højSats = Number(indst?.høj_sats ?? 2.28);
    const tærskel = Number(indst?.tærskel_km ?? 20000);

    const fromD = new Date(from);
    const toD = new Date(to);
    const periode = fromD.getFullYear() === toD.getFullYear() && fromD.getMonth() === 0 && toD.getMonth() === 11
      ? `${fromD.getFullYear()}`
      : `${MONTHS_DA[fromD.getMonth()]} ${fromD.getFullYear()} – ${MONTHS_DA[toD.getMonth()]} ${toD.getFullYear()}`;

    // ===== Theme =====
    const CORAL = "FFF0C8A0";
    const DARK = "FF1A1710";
    const ALT_ROW = "FFFAF9F6";
    const BORDER_COLOR = "FFE0DDD8";
    const MUTED = "FF8B8478";
    const thin = { style: "thin" as const, color: { argb: BORDER_COLOR } };
    const cellBorder = { top: thin, left: thin, bottom: thin, right: thin };

    const buildHeader = (ws: ExcelJS.Worksheet, columnsCount: number) => {
      const lastCol = String.fromCharCode(64 + columnsCount);
      ws.mergeCells(`A1:${lastCol}1`);
      const r1 = ws.getCell("A1");
      r1.value = "FREERIDER";
      r1.font = { name: "Arial", size: 22, bold: true, color: { argb: DARK } };
      r1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      r1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CORAL } };
      ws.getRow(1).height = 34;

      ws.mergeCells(`A2:${lastCol}2`);
      const r2 = ws.getCell("A2");
      r2.value = "Danmarks nemmeste kørebog";
      r2.font = { name: "Arial", size: 10, italic: true, color: { argb: MUTED } };
      r2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      ws.getRow(2).height = 18;

      const meta: Array<[string, string, string, string]> = [
        ["Navn:", navn, "CVR/CPR:", cvr],
        ["Adresse:", hjem, "Køretøj reg.nr:", regnr],
        ["Periode:", periode, "", ""],
        ["Eksportdato:", formatDanishDate(new Date().toISOString().slice(0, 10)), "", ""],
      ];
      const labelFont = { name: "Arial", size: 10, bold: true, color: { argb: DARK } };
      const valueFont = { name: "Arial", size: 10, color: { argb: DARK } };
      meta.forEach((row, i) => {
        const r = ws.getRow(4 + i);
        r.getCell(1).value = row[0]; r.getCell(1).font = labelFont;
        r.getCell(2).value = row[1]; r.getCell(2).font = valueFont;
        if (columnsCount >= 4) {
          r.getCell(4).value = row[2]; r.getCell(4).font = labelFont;
          r.getCell(5).value = row[3]; r.getCell(5).font = valueFont;
        }
        r.height = 18;
      });
      ws.getRow(8).height = 8;
    };

    // ============ SHEET 1: KØREBOG ============
    const ws1 = wb.addWorksheet("Kørebog", {
      properties: { tabColor: { argb: DARK } },
      views: [{ state: "frozen", ySplit: 9 }],
    });

    const headers1 = ["Dato", "Formål", "Fra", "Til", "Fuld adresse", "Km (én vej)", "Tur-retur", "Km i alt", "Sats (kr/km)", "Beløb (kr)", "Redigeret"];
    buildHeader(ws1, headers1.length);

    const headerRow = ws1.getRow(9);
    headers1.forEach((h, i) => {
      const c = headerRow.getCell(i + 1);
      c.value = h;
      c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK } };
      c.alignment = { vertical: "middle", horizontal: i >= 5 ? "right" : "left", wrapText: true };
      c.border = cellBorder;
    });
    headerRow.height = 28;

    const friendlyFra = (s: string | null) => {
      if (!s) return "";
      const v = s.toLowerCase();
      if (indst?.hjem_adresse && s === indst.hjem_adresse) return "Hjemmeadresse";
      if (indst?.arbejde_adresse && s === indst.arbejde_adresse) return "Arbejdsadresse";
      if (v.includes("hjem")) return "Hjemmeadresse";
      if (v.includes("arbejde") || v.includes("kontor")) return "Arbejdsadresse";
      return s;
    };

    rows.forEach((r, idx) => {
      const rowIdx = 10 + idx;
      const row = ws1.getRow(rowIdx);
      const totalKm = Number(r.km);
      const oneWay = r.retur ? totalKm / 2 : totalKm;
      const edited = r.created_at && new Date(r.created_at).toISOString().slice(0, 10) !== r.dato ? "Ja" : "";
      const cells: any[] = [
        new Date(r.dato),
        r.formål,
        friendlyFra(r.fra_adresse),
        r.til_adresse ?? "",
        r.til_adresse ?? "",
        oneWay,
        r.retur ? "Ja" : "Nej",
        totalKm,
        Number(r.sats),
        Number(r.beløb),
        edited,
      ];
      cells.forEach((v, i) => {
        const c = row.getCell(i + 1);
        c.value = v;
        c.font = { name: "Arial", size: 10, color: { argb: DARK } };
        c.border = cellBorder;
        c.alignment = { vertical: "middle", horizontal: i >= 5 && i <= 9 ? "right" : "left", wrapText: i === 4 };
        if (idx % 2 === 1) {
          c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ALT_ROW } };
        }
      });
      row.getCell(1).numFmt = "dd/mm/yyyy";
      row.getCell(6).numFmt = "#,##0.0";
      row.getCell(8).numFmt = "#,##0.0";
      row.getCell(9).numFmt = "#,##0.00";
      row.getCell(10).numFmt = '#,##0.00 "kr"';
    });

    // Totals row
    const totalRowIdx = 10 + rows.length;
    const totalRow = ws1.getRow(totalRowIdx);
    const totalsCells = ["I ALT", "", "", "", "", "", "", totals.km, "", totals.beløb, ""];
    totalsCells.forEach((v, i) => {
      const c = totalRow.getCell(i + 1);
      c.value = v as any;
      c.font = { name: "Arial", size: 11, bold: true, color: { argb: DARK } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CORAL } };
      c.border = cellBorder;
      c.alignment = { vertical: "middle", horizontal: i >= 5 ? "right" : "left" };
    });
    totalRow.getCell(8).numFmt = "#,##0.0";
    totalRow.getCell(10).numFmt = '#,##0.00 "kr"';
    totalRow.height = 24;

    // SKAT notes
    const noteStart = totalRowIdx + 2;
    const notes = [
      `Sats ${lavSats.toFixed(2).replace(".", ",")} kr/km anvendt for de første ${tærskel.toLocaleString("da-DK")} km`,
      `Sats ${højSats.toFixed(2).replace(".", ",")} kr/km anvendt for km herover`,
      "Kilde: skat.dk — Bekendtgørelse om satser for befordringsgodtgørelse",
    ];
    notes.forEach((n, i) => {
      ws1.mergeCells(noteStart + i, 1, noteStart + i, headers1.length);
      const c = ws1.getCell(noteStart + i, 1);
      c.value = n;
      c.font = { name: "Arial", size: 9, italic: true, color: { argb: MUTED } };
    });

    ws1.columns = [
      { width: 12 }, { width: 30 }, { width: 18 }, { width: 30 }, { width: 38 },
      { width: 14 }, { width: 12 }, { width: 14 }, { width: 14 }, { width: 16 }, { width: 12 },
    ];

    // ============ SHEET 2: OPSUMMERING ============
    const ws2 = wb.addWorksheet("Opsummering", {
      properties: { tabColor: { argb: "FFF0C8A0" } },
      views: [{ state: "frozen", ySplit: 9 }],
    });
    const headers2 = ["Måned", "Antal ture", "Km i alt", "Beløb (kr)"];
    buildHeader(ws2, headers2.length);

    const hr2 = ws2.getRow(9);
    headers2.forEach((h, i) => {
      const c = hr2.getCell(i + 1);
      c.value = h;
      c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK } };
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right" };
      c.border = cellBorder;
    });
    hr2.height = 26;

    // Group by month
    const monthMap = new Map<string, { count: number; km: number; beløb: number; year: number; month: number }>();
    rows.forEach((r) => {
      const d = new Date(r.dato);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const cur = monthMap.get(key) ?? { count: 0, km: 0, beløb: 0, year: d.getFullYear(), month: d.getMonth() };
      cur.count += 1;
      cur.km += Number(r.km);
      cur.beløb += Number(r.beløb);
      monthMap.set(key, cur);
    });
    const monthRows = Array.from(monthMap.values()).sort((a, b) => a.year - b.year || a.month - b.month);

    monthRows.forEach((m, idx) => {
      const r = ws2.getRow(10 + idx);
      const vals: any[] = [`${MONTHS_DA[m.month]} ${m.year}`, m.count, m.km, m.beløb];
      vals.forEach((v, i) => {
        const c = r.getCell(i + 1);
        c.value = v;
        c.font = { name: "Arial", size: 10, color: { argb: DARK } };
        c.border = cellBorder;
        c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right" };
        if (idx % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ALT_ROW } };
      });
      r.getCell(3).numFmt = "#,##0.0";
      r.getCell(4).numFmt = '#,##0.00 "kr"';
    });

    const sumRowIdx2 = 10 + monthRows.length;
    const sumRow2 = ws2.getRow(sumRowIdx2);
    const sumVals = ["I alt", totals.count, totals.km, totals.beløb];
    sumVals.forEach((v, i) => {
      const c = sumRow2.getCell(i + 1);
      c.value = v as any;
      c.font = { name: "Arial", size: 11, bold: true, color: { argb: DARK } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CORAL } };
      c.border = cellBorder;
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right" };
    });
    sumRow2.getCell(3).numFmt = "#,##0.0";
    sumRow2.getCell(4).numFmt = '#,##0.00 "kr"';
    sumRow2.height = 22;

    // Key figures
    const lavKm = Math.min(totals.km, tærskel);
    const højKm = Math.max(0, totals.km - tærskel);
    const lavBeløb = lavKm * lavSats;
    const højBeløb = højKm * højSats;
    const totalFradrag = lavBeløb + højBeløb;

    const kf: Array<[string, string | number, boolean]> = [
      ["Samlede erhvervskørte km:", totals.km, false],
      [`Fradrag ved lav sats (${lavSats.toFixed(2).replace(".", ",")} kr/km):`, lavBeløb, false],
    ];
    if (højKm > 0) {
      kf.push([`Fradrag ved høj sats (${højSats.toFixed(2).replace(".", ",")} kr/km):`, højBeløb, false]);
    }
    kf.push(["Samlet fradrag:", totalFradrag, true]);

    const kfStart = sumRowIdx2 + 3;
    kf.forEach(([label, val, big], i) => {
      const r = ws2.getRow(kfStart + i);
      const lc = r.getCell(1);
      lc.value = label;
      lc.font = { name: "Arial", size: big ? 14 : 11, bold: big, color: { argb: DARK } };
      ws2.mergeCells(kfStart + i, 1, kfStart + i, 3);
      lc.alignment = { vertical: "middle", horizontal: "left" };
      const vc = r.getCell(4);
      vc.value = val;
      vc.font = { name: "Arial", size: big ? 14 : 11, bold: big, color: { argb: DARK } };
      vc.alignment = { vertical: "middle", horizontal: "right" };
      vc.numFmt = i === 0 ? '#,##0.0 "km"' : '#,##0.00 "kr"';
      if (big) {
        r.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CORAL } };
        vc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CORAL } };
        r.height = 28;
      }
    });

    ws2.columns = [{ width: 30 }, { width: 16 }, { width: 16 }, { width: 20 }];

    // ============ SHEET 3: KILOMETERTÆLLER ============
    const ws3 = wb.addWorksheet("Kilometertæller", {
      properties: { tabColor: { argb: "FF888780" } },
      views: [{ state: "frozen", ySplit: 9 }],
    });
    const headers3 = ["Dato", "Type", "Km-stand"];
    buildHeader(ws3, headers3.length);

    const hr3 = ws3.getRow(9);
    headers3.forEach((h, i) => {
      const c = hr3.getCell(i + 1);
      c.value = h;
      c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK } };
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : i === 2 ? "right" : "left" };
      c.border = cellBorder;
    });
    hr3.height = 26;

    const odoRows: Array<[string, string, number]> = [];
    if (odo.start) odoRows.push([odo.start.dato, "Opstartsaflæsning", odo.start.km]);
    if (odo.end) odoRows.push([odo.end.dato, "Årsafslutning", odo.end.km]);

    if (odoRows.length === 0) {
      ws3.mergeCells(10, 1, 10, 3);
      const c = ws3.getCell(10, 1);
      c.value = "Ingen kilometertælleraflæsninger registreret. Udfyld i Indstillinger.";
      c.font = { name: "Arial", size: 10, italic: true, color: { argb: MUTED } };
      c.alignment = { horizontal: "center" };
    } else {
      odoRows.forEach((od, idx) => {
        const r = ws3.getRow(10 + idx);
        r.getCell(1).value = new Date(od[0]);
        r.getCell(2).value = od[1];
        r.getCell(3).value = od[2];
        for (let i = 1; i <= 3; i++) {
          const c = r.getCell(i);
          c.font = { name: "Arial", size: 10, color: { argb: DARK } };
          c.border = cellBorder;
          c.alignment = { vertical: "middle", horizontal: i === 3 ? "right" : "left" };
          if (idx % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ALT_ROW } };
        }
        r.getCell(1).numFmt = "dd/mm/yyyy";
        r.getCell(3).numFmt = '#,##0 "km"';
      });
    }

    const noteRow = 10 + Math.max(odoRows.length, 1) + 2;
    ws3.mergeCells(noteRow, 1, noteRow, 3);
    const nc = ws3.getCell(noteRow, 1);
    nc.value = "SKAT kræver at selvstændige noterer bilens kilometerstand. Se Ligningsvejledningen afsnit 9.B.3.2";
    nc.font = { name: "Arial", size: 9, italic: true, color: { argb: MUTED } };
    nc.alignment = { wrapText: true };

    ws3.columns = [{ width: 14 }, { width: 24 }, { width: 16 }];

    // Save
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const filenameNavn = sanitizeFilename(profile?.navn || profile?.virksomhedsnavn || "Bruger");
    a.download = `Freerider_Kørebog_${filenameNavn}_${fromD.getFullYear()}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    if (rows.length === 0) { toast("Ingen ture i perioden"); return; }
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const navn = profile?.virksomhedsnavn || profile?.navn || "Kørebog";
    doc.setFontSize(18);
    doc.text("Kørebog", 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(navn, 14, 25);
    let y = 30;
    if (profile?.cvr) { doc.text(`CVR: ${profile.cvr}`, 14, y); y += 5; }
    doc.text(`Periode: ${from} – ${to}`, 14, y); y += 5;
    doc.text(odoHeaderText, 14, y); y += 7;

    autoTable(doc, {
      startY: y,
      head: [["Dato", "Formål", "Fra", "Til", "T/R", "Km", "Sats", "Beløb"]],
      body: rows.map((r) => [
        r.dato,
        r.formål,
        r.fra_adresse ?? "",
        r.til_adresse ?? "",
        r.retur ? "✓" : "",
        Number(r.km).toFixed(1),
        Number(r.sats).toFixed(2),
        Number(r.beløb).toFixed(2),
      ]),
      foot: [["", "I alt", "", "", "", totals.km.toFixed(1), "", totals.beløb.toFixed(2)]],
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [30, 30, 30] },
      footStyles: { fillColor: [240, 240, 235], textColor: 20, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 20 },
        4: { halign: "center", cellWidth: 10 },
        5: { halign: "right", cellWidth: 16 },
        6: { halign: "right", cellWidth: 16 },
        7: { halign: "right", cellWidth: 22 },
      },
      margin: { left: 14, right: 14 },
    });

    doc.save(`koerebog_${from}_${to}.pdf`);
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl">Eksport</h1>
        <p className="text-muted-foreground mt-1 text-sm sm:text-base">Kørebog til SKAT eller revisor.</p>
      </header>

      <div className="bg-surface border border-border rounded-2xl p-5 shadow-soft space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Fra</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-12 rounded-xl num mt-1" />
          </div>
          <div>
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Til</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-12 rounded-xl num mt-1" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Denne måned", f: firstOfMonth(), t: lastOfMonth() },
            { label: "Sidste måned", f: firstOfMonth(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)), t: lastOfMonth(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)) },
            { label: "I år", f: `${new Date().getFullYear()}-01-01`, t: `${new Date().getFullYear()}-12-31` },
          ].map((p) => (
            <button key={p.label} onClick={() => { setFrom(p.f); setTo(p.t); }} className="text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-border transition">
              {p.label}
            </button>
          ))}
        </div>
        <Button onClick={load} variant="ghost" className="w-full rounded-full" disabled={loading}>
          {loading ? "Henter…" : "Opdatér"}
        </Button>
      </div>

      <div className="bg-butter/40 rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs uppercase tracking-wider text-butter-foreground/70 font-medium">Ture</p>
            <p className="text-xl sm:text-2xl num font-semibold mt-1">{totals.count}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs uppercase tracking-wider text-butter-foreground/70 font-medium">Km</p>
            <p className="text-xl sm:text-2xl num font-semibold mt-1">{totals.km.toFixed(1)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs uppercase tracking-wider text-butter-foreground/70 font-medium">Beløb</p>
            <p className="text-xl sm:text-2xl num font-semibold mt-1 break-words">{Math.round(totals.beløb).toLocaleString("da-DK")} kr</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button onClick={exportPDF} className="rounded-full h-14 text-base" disabled={rows.length === 0}>
          <FileText size={18} className="mr-2" /> PDF
        </Button>
        <Button onClick={exportExcel} variant="secondary" className="rounded-full h-14 text-base" disabled={rows.length === 0}>
          <FileSpreadsheet size={18} className="mr-2" /> Excel
        </Button>
      </div>

      <div>
        <h2 className="text-lg mb-4 flex items-center gap-2"><FileDown size={18} /> Forhåndsvisning</h2>
        {rows.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-6 text-center text-sm text-muted-foreground">
            Ingen ture i den valgte periode.
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-medium truncate">{r.formål}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(r.dato))}
                    {r.til_adresse ? ` · ${r.til_adresse}` : ""}
                  </p>
                </div>
                <div className="text-right shrink-0 ml-4">
                  <p className="num font-semibold">{Number(r.km).toFixed(1)} km</p>
                  <p className="num text-xs text-muted-foreground">{Math.round(Number(r.beløb))} kr</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
