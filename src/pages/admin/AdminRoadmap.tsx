import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronRight, Plus, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";

type Category = "produkt" | "marketing" | "salg" | "økonomi" | "drift";

const CAT_COLORS: Record<Category, string> = {
  produkt: "#3266ad",
  marketing: "#1D9E75",
  salg: "#D85A30",
  økonomi: "#BA7517",
  drift: "#7F77DD",
};

const CAT_LABEL: Record<Category, string> = {
  produkt: "Produkt",
  marketing: "Marketing",
  salg: "Salg",
  økonomi: "Økonomi",
  drift: "Drift",
};

type Phase = {
  id: string;
  title: string;
  phase_number: number;
  period: string | null;
  goal_users: string | null;
  budget: string | null;
  focus: string | null;
  sort_order: number;
};

type Task = {
  id: string;
  phase_id: string;
  week_title: string;
  week_meta: string | null;
  milestone: string | null;
  day_label: string;
  task_text: string;
  category: Category;
  completed: boolean;
  completed_at: string | null;
  completed_by: string | null;
  sort_order: number;
};

// ============ SEED DATA ============
type SeedTask = { week_title: string; week_meta?: string; milestone?: string; day_label: string; task_text: string; category: Category };
type SeedPhase = { phase_number: number; title: string; period: string; goal_users: string; budget: string; focus: string; tasks: SeedTask[] };

const SEED: SeedPhase[] = [
  {
    phase_number: 1, title: "Validering", period: "Dag 1–56", goal_users: "50–100 betalende", budget: "0 kr", focus: "Validering",
    tasks: [
      // Uge 1
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Mandag", task_text: "Verificer at alle SKAT-satser er 3,94 / 2,28 kr/km i hele appen", category: "produkt" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Mandag", task_text: "Test signup-flow fra landing → onboarding → første tur", category: "produkt" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Mandag", task_text: "Opret Stripe-konto når firmakonto er klar", category: "drift" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Tirsdag", task_text: "Test PDF og Excel eksport — verificer SKAT-compliance felter", category: "produkt" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Tirsdag", task_text: "Test Whisper transskription på 10 forskellige danske sætninger", category: "produkt" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Tirsdag", task_text: "Tag skærmoptagelse til telefon-mockup på landingside", category: "marketing" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Onsdag", task_text: "Kobl Stripe til signup-flow — trial med kreditkort", category: "økonomi" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Onsdag", task_text: "Test at betalingsflow virker end-to-end", category: "produkt" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Torsdag", task_text: "Skriv personlig besked til 30 personer i netværket — send 10 i dag", category: "salg" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Torsdag", task_text: "Send testinvitation til Casper (revisor)", category: "salg" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Fredag", task_text: "Send de resterende 20 personlige beskeder", category: "salg" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Fredag", task_text: "Opdater landingside med skærmoptagelse i telefon-mockup", category: "marketing" },
      { week_title: "Uge 1 — Produkt klar til test", week_meta: "Dag 1–7", day_label: "Fredag", task_text: "Verificer freerider.nu virker på mobil og desktop", category: "drift" },
      // Uge 2-3
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 2", task_text: "Ring/skriv til alle der har fået beskeden — spørg om de har prøvet det", category: "salg" },
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 2", task_text: "Indsaml feedback og fix de 3 vigtigste bugs", category: "produkt" },
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 2", task_text: "Første LinkedIn-post: 'Jeg har bygget en app der løser verdens kedeligste opgave'", category: "marketing" },
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 3", task_text: "Bed de 5 mest aktive testbrugere om testimonial — konkret tekst med kr-beløb", category: "salg" },
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 3", task_text: "Byg celebration screen og fradragsmål i appen", category: "produkt" },
      { week_title: "Uge 2–3 — Testbrugere og feedback", week_meta: "Dag 8–21", day_label: "Uge 3", task_text: "Anden LinkedIn-post: 'Du giver sandsynligvis 15.000 kr gratis til staten'", category: "marketing" },
      // Uge 4-6
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 4", task_text: "Find 30 små revisorer og bogholdere på LinkedIn", category: "salg" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 4", task_text: "Send 15 personlige LinkedIn-beskeder til revisorer", category: "salg" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 4", task_text: "Tredje LinkedIn-post: 'SKAT's krav til kørebogen i 2026'", category: "marketing" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 5", task_text: "Send de resterende 15 revisor-beskeder", category: "salg" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 5", task_text: "Følg op på uge 4-beskeder — book 5 korte opkald", category: "salg" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 5", task_text: "Tilføj PWA-support — 'Tilføj til hjemmeskærm' guide i onboarding", category: "produkt" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 6", task_text: "Afhold de 5 revisor-opkald — vis appen live", category: "salg" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 6", task_text: "Fjerde LinkedIn-post: testimonial fra første betalende bruger", category: "marketing" },
      { week_title: "Uge 4–6 — Revisor-outreach", week_meta: "Dag 22–42", day_label: "Uge 6", task_text: "Tjek MRR i admin dashboard — er vi på vej mod 50 betalende?", category: "økonomi" },
      // Uge 7-8
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 7", task_text: "Opret LinkedIn annoncekonto — sæt første kampagne op med beregneren som hook", category: "marketing" },
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 7", task_text: "Kontakt SMVdanmark og Dansk Erhverv — tilbyd gæsteindlæg om kørselsfradrag", category: "salg" },
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 7", task_text: "Byg svensk lokalisering — oversæt app og landingside", category: "produkt" },
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 8", task_text: "Evaluer første 8 uger — MRR, churn, CAC. Hvad virker?", category: "økonomi" },
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 8", task_text: "Fem LinkedIn-posts planlagt for fase 2", category: "marketing" },
      { week_title: "Uge 7–8 — Første 50 betalende", week_meta: "Dag 43–56", milestone: "Mål: 50 betalende brugere · 25.000 kr i første omsætning", day_label: "Uge 8", task_text: "Sæt Google Analytics og Hotjar op på freerider.nu", category: "drift" },
    ],
  },
  {
    phase_number: 2, title: "Vækst DK", period: "Dag 57–140", goal_users: "100–500 betalende", budget: "25.000 kr", focus: "Annoncering",
    tasks: [
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 9", task_text: "Launch første LinkedIn-kampagne: 10.000 kr budget, beregneren som landingside", category: "marketing" },
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 9", task_text: "Målret: selvstændige, freelancere, konsulenter i Danmark, 30-55 år", category: "marketing" },
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 9", task_text: "Byg retargeting-pixel på freerider.nu — Facebook og LinkedIn", category: "produkt" },
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 10", task_text: "Evaluer første 7 dages annonceresultater — juster targeting og copy", category: "marketing" },
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 10", task_text: "Start CVR-udtræk af revisorer og bogholdere — filtrer på branchekode 6920", category: "salg" },
      { week_title: "Uge 9–10 — LinkedIn annoncering starter", week_meta: "Dag 57–70", day_label: "Uge 10", task_text: "Opsæt Facebook retargeting til besøgende der ikke signup'ede", category: "marketing" },

      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 11", task_text: "Send kold email til 500 revisorer fra CVR-listen — batch 1", category: "salg" },
      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 11", task_text: "Fortsæt LinkedIn annoncering — øg budget til 15.000 kr/md hvis CAC under 300 kr", category: "marketing" },
      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 11", task_text: "Byg årsopsummering-feature — 'Dit år med Freerider'", category: "produkt" },
      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 12–14", task_text: "Følg op på revisor-emails — send batch 2 og 3 (500 pr. batch)", category: "salg" },
      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 12–14", task_text: "Book opkald med de revisorer der responderer positivt", category: "salg" },
      { week_title: "Uge 11–14 — Revisor email-kampagne", week_meta: "Dag 71–98", day_label: "Uge 12–14", task_text: "PR-outreach: send pressemeddelelse til Børsen, Finans, Iværksætteren", category: "marketing" },

      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 15–17", task_text: "Øg LinkedIn-budget til 25.000 kr/md — tilføj video-annoncer med app-demo", category: "marketing" },
      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 15–17", task_text: "Kontakt Dansk Erhverv og IDA — præsenter Freerider til deres netværk", category: "salg" },
      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 15–17", task_text: "Evaluer unit economics — LTV, CAC, churn. Klar til Sverige?", category: "økonomi" },
      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 18–20", task_text: "Byg norsk lokalisering — norske satser 3,50 NOK/km, norsk tekst", category: "produkt" },
      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 18–20", task_text: "Ansæt første deltids kundesupport eller VA hvis support-volumen kræver det", category: "drift" },
      { week_title: "Uge 15–20 — Skalering mod 500", week_meta: "Dag 99–140", milestone: "Mål: 500 betalende brugere · MRR ~35.000 kr · ARR ~420.000 kr", day_label: "Uge 18–20", task_text: "Forbered svensk launch — svensk landingside, svensk LinkedIn-profil", category: "marketing" },
    ],
  },
  {
    phase_number: 3, title: "Sverige", period: "Dag 141–224", goal_users: "500–2.000 betalende", budget: "75.000 kr", focus: "Sverige",
    tasks: [
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 21", task_text: "Launch sv.freerider.nu — svensk lokalisering live med Skatteverket-satser", category: "produkt" },
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 21", task_text: "Send kold email til 3.000 svenske revisorer fra Bolagsverket", category: "salg" },
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 21", task_text: "Start LinkedIn-annoncering i Sverige — 15.000 kr budget", category: "marketing" },
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 22", task_text: "Følg op på svenske revisor-emails — book opkald med respondenter", category: "salg" },
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 22", task_text: "Svensk PR-outreach — Dagens Industri, Breakit, Realtid", category: "marketing" },
      { week_title: "Uge 21–22 — Sverige launch", week_meta: "Dag 141–154", day_label: "Uge 22", task_text: "Opsæt Stripe multi-currency — SEK og NOK", category: "økonomi" },

      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 23–25", task_text: "Øg Sverige LinkedIn-budget baseret på CAC — mål under 300 SEK", category: "marketing" },
      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 23–25", task_text: "Send batch 2 til svenske revisorer — 2.000 emails", category: "salg" },
      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 23–25", task_text: "Launch Norge — no.freerider.nu med Skatteetaten-satser", category: "produkt" },
      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 26–28", task_text: "Send kold email til 2.500 norske revisorer fra Brønnøysundregistrene", category: "salg" },
      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 26–28", task_text: "Start LinkedIn-annoncering i Norge — 10.000 kr budget", category: "marketing" },
      { week_title: "Uge 23–28 — Sverige vækst + Norge forberedelse", week_meta: "Dag 155–196", day_label: "Uge 26–28", task_text: "Evaluer trelandes-performance — hvilket marked har lavest CAC?", category: "økonomi" },

      { week_title: "Uge 29–32 — 2.000 betalende milestone", week_meta: "Dag 197–224", milestone: "Mål: 2.000 betalende · MRR ~140.000 kr · ARR ~1,7M kr · Virksomhedsværdi ~8-14M kr", day_label: "Uge 29–32", task_text: "Evaluer om kapitalbehov — kan væksten finansieres af omsætning alene?", category: "økonomi" },
      { week_title: "Uge 29–32 — 2.000 betalende milestone", week_meta: "Dag 197–224", milestone: "Mål: 2.000 betalende · MRR ~140.000 kr · ARR ~1,7M kr · Virksomhedsværdi ~8-14M kr", day_label: "Uge 29–32", task_text: "Ansæt fuld-tids kundesupport", category: "drift" },
      { week_title: "Uge 29–32 — 2.000 betalende milestone", week_meta: "Dag 197–224", milestone: "Mål: 2.000 betalende · MRR ~140.000 kr · ARR ~1,7M kr · Virksomhedsværdi ~8-14M kr", day_label: "Uge 29–32", task_text: "Start native iOS-app hvis App Store-distribution er nødvendig", category: "produkt" },
      { week_title: "Uge 29–32 — 2.000 betalende milestone", week_meta: "Dag 197–224", milestone: "Mål: 2.000 betalende · MRR ~140.000 kr · ARR ~1,7M kr · Virksomhedsværdi ~8-14M kr", day_label: "Uge 29–32", task_text: "Forbered fase 4 — øget annoncebudget, mulig seed-runde", category: "økonomi" },
    ],
  },
  {
    phase_number: 4, title: "Skala", period: "Dag 225–420", goal_users: "5.000 betalende", budget: "200.000+ kr", focus: "Skala",
    tasks: [
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 33–36", task_text: "Øg samlet LinkedIn-budget til 75.000 kr/md på tværs af DK, SE, NO", category: "marketing" },
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 33–36", task_text: "Test Google Ads på 'körbog app', 'kjørebok app', 'kørebog app'", category: "marketing" },
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 33–36", task_text: "Byg revisor-partner program — 20% provision per klient de bringer ind", category: "salg" },
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 37–40", task_text: "Launch iOS native app hvis besluttet — App Store submission", category: "produkt" },
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 37–40", task_text: "Overvej første fuldtids marketing-hire", category: "drift" },
      { week_title: "Uge 33–40 — Fuld annonceskala", week_meta: "Dag 225–280", day_label: "Uge 37–40", task_text: "MRR burde nærme sig 250.000 kr — evaluer exit-muligheder eller fortsat vækst", category: "økonomi" },

      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 41–48", task_text: "Evaluer Tyskland og Holland — er CAC acceptabelt uden fuld lokalisering?", category: "marketing" },
      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 41–48", task_text: "Partner-aftaler med 3-5 revisorkæder der kan bringe 100+ klienter hver", category: "salg" },
      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 41–48", task_text: "Byg team-funktionalitet — revisor kan se alle klienters regnskaber", category: "produkt" },
      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 49–52", task_text: "Årsregnskab — dokumenter vækst til eventuelle investorer eller buyer", category: "økonomi" },
      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 49–52", task_text: "Årsopsummering-kampagne: 'Dit 2026 med Freerider' — viral potentiale", category: "marketing" },
      { week_title: "Uge 41–52 — 3.500 brugere", week_meta: "Dag 281–364", milestone: "Mål: 3.500 betalende · MRR ~245.000 kr · ARR ~2,9M kr", day_label: "Uge 49–52", task_text: "Planlæg år 2 — 5.000 brugere er inden for rækkevidde", category: "drift" },

      { week_title: "Uge 53–60 — 5.000 brugere", week_meta: "Dag 365–420", milestone: "Mål: 5.000 betalende · MRR ~350.000 kr · ARR ~4,2M kr · Virksomhedsværdi ~20-34M kr", day_label: "Uge 53–60", task_text: "Evaluer exit — strategisk salg til Visma, Dinero, Billy eller PE-investering", category: "økonomi" },
      { week_title: "Uge 53–60 — 5.000 brugere", week_meta: "Dag 365–420", milestone: "Mål: 5.000 betalende · MRR ~350.000 kr · ARR ~4,2M kr · Virksomhedsværdi ~20-34M kr", day_label: "Uge 53–60", task_text: "Alternativ: fortsæt vækst mod 10.000 brugere og højere exit-multipel", category: "økonomi" },
      { week_title: "Uge 53–60 — 5.000 brugere", week_meta: "Dag 365–420", milestone: "Mål: 5.000 betalende · MRR ~350.000 kr · ARR ~4,2M kr · Virksomhedsværdi ~20-34M kr", day_label: "Uge 53–60", task_text: "Produktet er bevist i 3 lande — klar til international skalering eller exit", category: "produkt" },
      { week_title: "Uge 53–60 — 5.000 brugere", week_meta: "Dag 365–420", milestone: "Mål: 5.000 betalende · MRR ~350.000 kr · ARR ~4,2M kr · Virksomhedsværdi ~20-34M kr", day_label: "Uge 53–60", task_text: "Du har bygget noget der ikke fandtes. Tillykke.", category: "drift" },
    ],
  },
];

async function seedIfEmpty() {
  const { count } = await supabase.from("roadmap_phases").select("*", { count: "exact", head: true });
  if ((count ?? 0) > 0) return;
  for (const p of SEED) {
    const { data: phase, error } = await supabase
      .from("roadmap_phases")
      .insert({ title: p.title, phase_number: p.phase_number, period: p.period, goal_users: p.goal_users, budget: p.budget, focus: p.focus, sort_order: p.phase_number })
      .select()
      .single();
    if (error || !phase) continue;
    const rows = p.tasks.map((t, i) => ({
      phase_id: phase.id,
      week_title: t.week_title,
      week_meta: t.week_meta ?? null,
      milestone: t.milestone ?? null,
      day_label: t.day_label,
      task_text: t.task_text,
      category: t.category,
      sort_order: i,
    }));
    await supabase.from("roadmap_tasks").insert(rows);
  }
}

// ============ COMPONENT ============

export default function AdminRoadmap() {
  const { user } = useAuth();
  const [phases, setPhases] = useState<Phase[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhaseId, setActivePhaseId] = useState<string | null>(null);
  const [openWeeks, setOpenWeeks] = useState<Set<string>>(new Set());

  // Modals
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [newTaskCtx, setNewTaskCtx] = useState<{ phaseId: string; week_title: string; week_meta: string | null; milestone: string | null; day_label: string } | null>(null);
  const [newWeekPhaseId, setNewWeekPhaseId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);

  const reload = async () => {
    const [{ data: ph }, { data: ts }] = await Promise.all([
      supabase.from("roadmap_phases").select("*").order("sort_order"),
      supabase.from("roadmap_tasks").select("*").order("sort_order"),
    ]);
    setPhases((ph ?? []) as Phase[]);
    setTasks((ts ?? []) as Task[]);
    if (!activePhaseId && ph && ph.length > 0) setActivePhaseId(ph[0].id);
    setLoading(false);
  };

  useEffect(() => {
    (async () => {
      await seedIfEmpty();
      await reload();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const phaseTasks = useMemo(() => tasks.filter((t) => t.phase_id === activePhaseId), [tasks, activePhaseId]);
  const totalCompleted = tasks.filter((t) => t.completed).length;
  const totalTasks = tasks.length;
  const pct = totalTasks ? Math.round((totalCompleted / totalTasks) * 100) : 0;

  // Group by week, then day
  const weeks = useMemo(() => {
    const map = new Map<string, { week_title: string; week_meta: string | null; milestone: string | null; days: Map<string, Task[]> }>();
    phaseTasks.forEach((t) => {
      const key = t.week_title;
      if (!map.has(key)) map.set(key, { week_title: t.week_title, week_meta: t.week_meta, milestone: t.milestone, days: new Map() });
      const w = map.get(key)!;
      if (t.milestone && !w.milestone) w.milestone = t.milestone;
      if (!w.days.has(t.day_label)) w.days.set(t.day_label, []);
      w.days.get(t.day_label)!.push(t);
    });
    return Array.from(map.values());
  }, [phaseTasks]);

  // Default open: first week of active phase
  useEffect(() => {
    if (weeks.length > 0) {
      setOpenWeeks((prev) => {
        if (prev.size === 0) return new Set([weeks[0].week_title]);
        return prev;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePhaseId]);

  const toggleWeek = (key: string) => {
    setOpenWeeks((p) => {
      const n = new Set(p);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  const toggleComplete = async (t: Task) => {
    const completed = !t.completed;
    setTasks((prev) => prev.map((x) => x.id === t.id ? { ...x, completed, completed_at: completed ? new Date().toISOString() : null, completed_by: completed ? user?.id ?? null : null } : x));
    const { error } = await supabase
      .from("roadmap_tasks")
      .update({ completed, completed_at: completed ? new Date().toISOString() : null, completed_by: completed ? user?.id : null })
      .eq("id", t.id);
    if (error) { toast.error("Kunne ikke opdatere"); reload(); }
  };

  const saveTask = async (data: { task_text: string; category: Category; day_label: string }) => {
    if (!editTask) return;
    const { error } = await supabase.from("roadmap_tasks").update(data).eq("id", editTask.id);
    if (error) { toast.error("Kunne ikke gemme"); return; }
    toast.success("Gemt");
    setEditTask(null);
    reload();
  };

  const createTask = async (data: { task_text: string; category: Category; day_label: string }) => {
    if (!newTaskCtx) return;
    const maxSort = Math.max(0, ...tasks.filter((t) => t.phase_id === newTaskCtx.phaseId).map((t) => t.sort_order));
    const { error } = await supabase.from("roadmap_tasks").insert({
      phase_id: newTaskCtx.phaseId,
      week_title: newTaskCtx.week_title,
      week_meta: newTaskCtx.week_meta,
      milestone: newTaskCtx.milestone,
      day_label: data.day_label,
      task_text: data.task_text,
      category: data.category,
      sort_order: maxSort + 1,
    });
    if (error) { toast.error("Kunne ikke oprette"); return; }
    toast.success("Oprettet");
    setNewTaskCtx(null);
    reload();
  };

  const createWeek = async (data: { week_title: string; week_meta: string; milestone: string }) => {
    if (!newWeekPhaseId) return;
    const maxSort = Math.max(0, ...tasks.filter((t) => t.phase_id === newWeekPhaseId).map((t) => t.sort_order));
    const { error } = await supabase.from("roadmap_tasks").insert({
      phase_id: newWeekPhaseId,
      week_title: data.week_title,
      week_meta: data.week_meta || null,
      milestone: data.milestone || null,
      day_label: "Dag 1",
      task_text: "Ny opgave",
      category: "produkt" as Category,
      sort_order: maxSort + 1,
    });
    if (error) { toast.error("Kunne ikke oprette uge"); return; }
    toast.success("Uge tilføjet");
    setOpenWeeks((p) => new Set([...p, data.week_title]));
    setNewWeekPhaseId(null);
    reload();
  };

  const deleteTask = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.from("roadmap_tasks").delete().eq("id", confirmDelete.id);
    if (error) { toast.error("Kunne ikke slette"); return; }
    toast.success("Slettet");
    setConfirmDelete(null);
    setEditTask(null);
    reload();
  };

  const activePhase = phases.find((p) => p.id === activePhaseId);

  if (loading) {
    return <div className="text-white/60">Indlæser roadmap…</div>;
  }

  return (
    <div className="space-y-6 text-white" style={{ background: "#0f0f0f", margin: "-2rem", padding: "2rem", minHeight: "calc(100vh - 0px)" }}>
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold">Roadmap — vej til 5.000 brugere</h1>
        <div className="mt-4 max-w-2xl">
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: "#1D9E75" }} />
          </div>
          <div className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.6)" }}>
            {totalCompleted} af {totalTasks} opgaver fuldført ({pct}%)
          </div>
        </div>
      </div>

      {/* Phase tabs */}
      <div className="flex gap-2 flex-wrap">
        {phases.map((p) => (
          <button
            key={p.id}
            onClick={() => { setActivePhaseId(p.id); setOpenWeeks(new Set()); }}
            className="px-4 py-2 rounded-lg text-sm transition-colors"
            style={
              p.id === activePhaseId
                ? { background: "#f0c8a0", color: "#0f0f0f", fontWeight: 600 }
                : { background: "#1a1a1a", color: "rgba(255,255,255,0.7)", border: "0.5px solid rgba(255,255,255,0.06)" }
            }
          >
            Fase {p.phase_number} · {p.title}
          </button>
        ))}
      </div>

      {/* Stats row */}
      {activePhase && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Periode", value: activePhase.period },
            { label: "Mål brugere", value: activePhase.goal_users },
            { label: "Budget", value: activePhase.budget },
            { label: "Fokus", value: activePhase.focus },
          ].map((s) => (
            <div key={s.label} className="rounded-xl p-4" style={{ background: "#161616", border: "0.5px solid rgba(255,255,255,0.06)" }}>
              <div className="text-[10px] uppercase tracking-[0.18em]" style={{ color: "rgba(255,255,255,0.5)" }}>{s.label}</div>
              <div className="text-base font-semibold mt-1">{s.value || "—"}</div>
            </div>
          ))}
        </div>
      )}

      {/* Weeks */}
      <div className="space-y-3">
        {weeks.map((w) => {
          const isOpen = openWeeks.has(w.week_title);
          const days = Array.from(w.days.entries());
          const weekDone = Array.from(w.days.values()).flat().filter((t) => t.completed).length;
          const weekTotal = Array.from(w.days.values()).flat().length;
          return (
            <div key={w.week_title} className="rounded-xl overflow-hidden" style={{ background: "#161616", border: "0.5px solid rgba(255,255,255,0.06)" }}>
              <button onClick={() => toggleWeek(w.week_title)} className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/[0.02]">
                <div className="flex items-center gap-3">
                  {isOpen ? <ChevronDown size={16} className="text-white/50" /> : <ChevronRight size={16} className="text-white/50" />}
                  <div>
                    <div className="font-semibold">{w.week_title}</div>
                    {w.week_meta && <div className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>{w.week_meta}</div>}
                  </div>
                </div>
                <div className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>{weekDone}/{weekTotal}</div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 space-y-4">
                  {w.milestone && (
                    <div className="rounded-lg px-4 py-3 text-sm" style={{ background: "rgba(240,200,160,0.08)", border: "0.5px solid rgba(240,200,160,0.25)", color: "#f0c8a0" }}>
                      🎯 {w.milestone}
                    </div>
                  )}

                  {days.map(([day, dayTasks]) => (
                    <div key={day} className="grid grid-cols-[120px_1fr] gap-4">
                      <div className="text-sm font-medium pt-1" style={{ color: "rgba(255,255,255,0.7)" }}>{day}</div>
                      <div className="space-y-2">
                        {dayTasks.map((t) => (
                          <div key={t.id} className="flex items-start gap-3 group">
                            <button
                              onClick={() => toggleComplete(t)}
                              className="mt-1 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors"
                              style={{
                                borderColor: t.completed ? "#1D9E75" : "rgba(255,255,255,0.25)",
                                background: t.completed ? "#1D9E75" : "transparent",
                              }}
                            >
                              {t.completed && <Check size={12} className="text-white" />}
                            </button>
                            <span className="w-2 h-2 rounded-full shrink-0 mt-2" style={{ background: CAT_COLORS[t.category] }} />
                            <div className="flex-1 min-w-0">
                              <button
                                onClick={() => setEditTask(t)}
                                className="text-left text-sm hover:underline"
                                style={{
                                  color: t.completed ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.9)",
                                  textDecoration: t.completed ? "line-through" : "none",
                                }}
                              >
                                {t.task_text}
                              </button>
                              {t.completed && t.completed_at && (
                                <div className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                                  Fuldført {new Date(t.completed_at).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" })}
                                </div>
                              )}
                            </div>
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0" style={{ background: `${CAT_COLORS[t.category]}22`, color: CAT_COLORS[t.category] }}>
                              {CAT_LABEL[t.category]}
                            </span>
                          </div>
                        ))}
                        <button
                          onClick={() => setNewTaskCtx({ phaseId: activePhaseId!, week_title: w.week_title, week_meta: w.week_meta, milestone: w.milestone, day_label: day })}
                          className="text-xs flex items-center gap-1 hover:text-white transition-colors"
                          style={{ color: "rgba(255,255,255,0.4)" }}
                        >
                          <Plus size={12} /> Tilføj opgave
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {activePhaseId && (
          <button
            onClick={() => setNewWeekPhaseId(activePhaseId)}
            className="w-full rounded-xl py-3 text-sm flex items-center justify-center gap-2 hover:bg-white/[0.04] transition-colors"
            style={{ background: "#161616", border: "0.5px dashed rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.6)" }}
          >
            <Plus size={14} /> Tilføj uge
          </button>
        )}
      </div>

      {/* Edit/New task modal */}
      <TaskModal
        open={!!editTask || !!newTaskCtx}
        onClose={() => { setEditTask(null); setNewTaskCtx(null); }}
        initial={editTask ?? (newTaskCtx ? { task_text: "", category: "produkt", day_label: newTaskCtx.day_label } : null)}
        isNew={!!newTaskCtx}
        onSave={(d) => (editTask ? saveTask(d) : createTask(d))}
        onDelete={editTask ? () => setConfirmDelete(editTask) : undefined}
      />

      {/* New week modal */}
      <WeekModal
        open={!!newWeekPhaseId}
        onClose={() => setNewWeekPhaseId(null)}
        onSave={createWeek}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet opgave?</AlertDialogTitle>
            <AlertDialogDescription>Denne handling kan ikke fortrydes.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuller</AlertDialogCancel>
            <AlertDialogAction onClick={deleteTask}>Slet</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TaskModal({
  open, onClose, initial, isNew, onSave, onDelete,
}: {
  open: boolean;
  onClose: () => void;
  initial: { task_text: string; category: Category; day_label: string } | null;
  isNew: boolean;
  onSave: (d: { task_text: string; category: Category; day_label: string }) => void;
  onDelete?: () => void;
}) {
  const [text, setText] = useState("");
  const [cat, setCat] = useState<Category>("produkt");
  const [day, setDay] = useState("");

  useEffect(() => {
    if (initial) {
      setText(initial.task_text);
      setCat(initial.category);
      setDay(initial.day_label);
    }
  }, [initial, open]);

  if (!initial) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isNew ? "Ny opgave" : "Rediger opgave"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">Opgave</label>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Kategori</label>
            <Select value={cat} onValueChange={(v) => setCat(v as Category)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(CAT_LABEL) as Category[]).map((c) => (
                  <SelectItem key={c} value={c}>{CAT_LABEL[c]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Dag</label>
            <Input value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="flex justify-between sm:justify-between">
          <div>
            {onDelete && (
              <button onClick={onDelete} className="text-sm text-destructive flex items-center gap-1 hover:underline">
                <Trash2 size={14} /> Slet
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm rounded-md border">Annuller</button>
            <button
              onClick={() => onSave({ task_text: text.trim(), category: cat, day_label: day.trim() || "Dag 1" })}
              disabled={!text.trim()}
              className="px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground disabled:opacity-50"
            >
              Gem
            </button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WeekModal({
  open, onClose, onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (d: { week_title: string; week_meta: string; milestone: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [meta, setMeta] = useState("");
  const [ms, setMs] = useState("");

  useEffect(() => { if (open) { setTitle(""); setMeta(""); setMs(""); } }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Tilføj uge</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">Titel</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Uge X — Titel" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Periode (fx Dag 1–7)</label>
            <Input value={meta} onChange={(e) => setMeta(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Milestone (valgfri)</label>
            <Textarea value={ms} onChange={(e) => setMs(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-md border">Annuller</button>
          <button
            onClick={() => onSave({ week_title: title.trim(), week_meta: meta.trim(), milestone: ms.trim() })}
            disabled={!title.trim()}
            className="px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground disabled:opacity-50"
          >
            Opret
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
