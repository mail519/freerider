import { Link, Navigate } from "react-router-dom";
import { Mic, ChevronDown } from "lucide-react";
import { useRef, useState, useEffect } from "react";

// På native iOS/Android (Capacitor) skal appen ikke vise marketing-landing.
// Vi sender direkte videre til /app, som selv router til /login hvis ikke logget ind.
const isNativeApp =
  typeof window !== "undefined" &&
  ((window as any).Capacitor?.isNativePlatform?.() === true ||
    /(?:ios|android).*lovable/i.test(navigator.userAgent ?? ""));
import PhoneDemo from "@/components/PhoneDemo";
import MultiStopDemo from "@/components/MultiStopDemo";
import freeriderLogo from "@/assets/freerider-logo.png";

const scrollTo = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
};

const VIDEO_START = 12.0; // sekunder — start hvor bilen er længere fremme

export default function Landing() {
  if (isNativeApp) return <Navigate to="/app" replace />;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [kmPerYear, setKmPerYear] = useState(10000);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hourlyRate, setHourlyRate] = useState(600);
  const [method, setMethod] = useState<"excel" | "gps" | "forget">("excel");
  const [tripsPerMonth, setTripsPerMonth] = useState(20);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const minutesPerTrip = method === "excel" ? 8 : method === "gps" ? 3 : 0;
  const hoursWastedPerYear = Math.max(0, ((minutesPerTrip - 0.167) * tripsPerMonth * 12) / 60);
  const wastedKr = Math.round(hoursWastedPerYear * hourlyRate);
  const lostDeduction = method === "forget" ? Math.round(tripsPerMonth * 12 * 0.35 * 80 * 3.94) : 0;
  const savings = Math.round(wastedKr + lostDeduction - 499);
  const fmt = (n: number) => n.toLocaleString("da-DK");
  const tærskel = 20000;
  const fradrag = Math.round(
    kmPerYear <= tærskel
      ? kmPerYear * 3.94
      : tærskel * 3.94 + (kmPerYear - tærskel) * 2.28,
  );
  return (
    <div className="font-[Inter] text-[#1a1710] antialiased">
      <style>{`
        @keyframes micPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.04)} }
        .mic-pulse { animation: micPulse 2s ease-in-out infinite; }
        html { scroll-behavior: smooth; }
        @keyframes heroSlideIn { from { opacity: 0; transform: translateX(-60px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes heroFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes heroFadeInBtn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .hero-line-1 { opacity: 0; animation: heroSlideIn 1.4s cubic-bezier(0.16,1,0.3,1) 0.4s forwards; }
        .hero-line-2 { opacity: 0; animation: heroSlideIn 1.4s cubic-bezier(0.16,1,0.3,1) 0.9s forwards; }
        .hero-sub { opacity: 0; animation: heroFadeIn 1.0s ease-out 1.4s forwards; }
        .hero-cta { opacity: 0; animation: heroFadeInBtn 0.8s ease-out 1.8s forwards; }
        @keyframes scrollBounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(6px); } }
        .scroll-indicator { animation: scrollBounce 1.5s ease-in-out infinite; }
      `}</style>

      {/* HERO */}
      <section className="relative w-full h-screen overflow-hidden bg-[#1a1208]">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/hero-poster.jpg"
          className="absolute inset-0 w-full h-full object-cover"
          onLoadedMetadata={(e) => { e.currentTarget.currentTime = VIDEO_START; }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration && v.currentTime >= v.duration - 0.5) {
              v.currentTime = VIDEO_START;
              v.play().catch(() => {});
            }
          }}
          onEnded={(e) => {
            const v = e.currentTarget;
            v.currentTime = VIDEO_START;
            v.play().catch(() => {});
          }}
        >
          <source src="/hero-video-720.mp4" type="video/mp4" media="(max-width: 768px)" />
          <source src="/hero-video-1080.mp4" type="video/mp4" />
        </video>
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 80% 80%, rgba(232,120,32,0.12), transparent 60%), linear-gradient(to bottom, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.25) 35%, rgba(0,0,0,0.35) 60%, rgba(0,0,0,0.85) 100%)",
          }}
        />
        {/* Top nav gradient for legibility */}
        <div
          className="absolute top-0 left-0 right-0 pointer-events-none z-[5]"
          style={{
            height: "30%",
            background: "linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, transparent 100%)",
          }}
        />

        {/* Nav */}
        <nav className="absolute top-0 left-0 right-0 grid grid-cols-3 items-center text-white z-20 px-5 md:px-10" style={{ paddingTop: 20, paddingBottom: 20, background: "transparent" }}>
          <div className="hidden md:flex items-center gap-8" style={{ fontSize: 15, color: "#fff", fontWeight: 400 }}>
            <a href="#hvordan" onClick={scrollTo("hvordan")} className="transition-opacity hover:opacity-80">Funktioner</a>
            <a href="#priser" onClick={scrollTo("priser")} className="transition-opacity hover:opacity-80">Priser</a>
            <a href="#om" onClick={scrollTo("om")} className="transition-opacity hover:opacity-80">Om os</a>
          </div>
          <div className="md:hidden" />
          <div className="flex items-center justify-center">
            <img src={freeriderLogo} alt="Freerider" className="h-12 md:h-[72px]" style={{ width: "auto", filter: "invert(1)" }} />
          </div>
          <div className="flex items-center justify-end" style={{ gap: 8 }}>
            <Link
              to="/login"
              className="hidden md:inline-flex items-center hover:bg-white/10 transition-colors"
              style={{ borderRadius: 4, fontSize: 13, fontWeight: 400, padding: "6px 16px", border: "0.5px solid #fff", color: "rgba(255,255,255,0.85)", background: "transparent" }}
            >
              Log ind
            </Link>
            <Link
              to="/signup"
              className="hidden sm:inline-flex items-center bg-white hover:bg-white/90 transition-colors"
              style={{ borderRadius: 4, fontSize: 13, fontWeight: 500, padding: "6px 16px", color: "#1a1710" }}
            >
              Prøv gratis
            </Link>
            <button
              aria-label="Menu"
              className="md:hidden inline-flex flex-col justify-center items-center w-10 h-10 border border-white/30"
              style={{ borderRadius: 4, gap: 4 }}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span style={{ width: 16, height: 1.5, background: "#fff", display: "block" }} />
              <span style={{ width: 16, height: 1.5, background: "#fff", display: "block" }} />
              <span style={{ width: 16, height: 1.5, background: "#fff", display: "block" }} />
            </button>
          </div>
        </nav>

        {/* Mobile menu */}
        {menuOpen && (
          <div
            className="md:hidden absolute left-0 right-0 z-30 text-white"
            style={{ top: 76, background: "rgba(10,8,4,0.95)", backdropFilter: "blur(8px)", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}
          >
            <a href="#hvordan" onClick={(e) => { scrollTo("hvordan")(e); setMenuOpen(false); }} style={{ fontSize: 16, padding: "8px 0" }}>Funktioner</a>
            <a href="#priser" onClick={(e) => { scrollTo("priser")(e); setMenuOpen(false); }} style={{ fontSize: 16, padding: "8px 0" }}>Priser</a>
            <a href="#om" onClick={(e) => { scrollTo("om")(e); setMenuOpen(false); }} style={{ fontSize: 16, padding: "8px 0" }}>Om os</a>
            <Link to="/login" style={{ fontSize: 16, padding: "8px 0", borderTop: "0.5px solid rgba(255,255,255,0.15)", marginTop: 4 }}>Log ind</Link>
            <Link to="/signup" style={{ fontSize: 16, padding: "8px 0", fontWeight: 500 }}>Prøv gratis →</Link>
          </div>
        )}

        {/* Hero content centered */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white z-10 px-5 md:px-10">
          <h1 style={{ fontSize: "clamp(36px, 9vw, 96px)", fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 0.95, marginBottom: 0, textShadow: "0 2px 12px rgba(0,0,0,0.4)" }}>
            <span className="hero-line-1" style={{ display: "block" }}>Kør frit.</span>
            <span className="hero-line-2" style={{ display: "block" }}>Vi tager regnskabet.</span>
          </h1>
          <p className="hero-sub" style={{ fontSize: 18, fontWeight: 400, color: "rgba(255,255,255,0.7)", marginTop: 20, marginBottom: 0, textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>
            Danmarks mest hadede opgave. Løst på 10 sekunder.
          </p>
          <Link
            to="/signup"
            className="hero-cta inline-flex items-center justify-center bg-white text-[#1a1710]"
            style={{ borderRadius: 4, fontSize: 16, fontWeight: 500, padding: "14px 36px", marginTop: 32 }}
          >
            Prøv gratis
          </Link>
        </div>

        {/* Scroll indicator */}
        <button
          onClick={scrollTo("hvordan")}
          className="absolute bottom-6 left-1/2 z-10 flex flex-col items-center gap-2 text-white transition-opacity duration-300"
          style={{ transform: "translateX(-50%)", opacity: scrolled ? 0 : 1, pointerEvents: scrolled ? "none" : "auto" }}
          aria-label="Se mere"
        >
          <ChevronDown className="scroll-indicator" size={32} style={{ color: "#fff", opacity: 1 }} />
          <span style={{ fontSize: 14, color: "#fff", opacity: 1, textTransform: "uppercase", letterSpacing: "0.1em" }}>Se mere</span>
        </button>
      </section>

      {/* HOW IT WORKS */}
      <section id="hvordan" className="bg-[#ede8e0] px-5 md:px-10" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 items-center gap-10 md:gap-16">
          <div>
            <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(26,23,16,0.35)", fontWeight: 500, marginBottom: 20 }}>
              Sådan virker det
            </div>
            <h2 style={{ fontSize: "clamp(34px,4.5vw,42px)", fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.12, marginBottom: 20 }}>
              Ingen GPS.<br />Ingen hardware.<br />Bare din stemme.
            </h2>
            <p style={{ fontSize: 16, color: "rgba(26,23,16,0.45)", maxWidth: 360, marginBottom: 40, lineHeight: 1.6 }}>
              Du glemmer at trykke stop. Vi ved det. Alle gør det. Tal bare én sætning når mødet er slut — vi klarer resten.
            </p>
            <div>
              {[
                ["01", "Sig det højt — vi hører dig", "Tal naturligt dansk: \u201CFørst møde med revisor i Randers, så kunde i Hobro.\u201D Freerider forstår flere stop på én gang og beregner den samlede rute automatisk."],
                ["02", "Prøv ikke at blive overrasket", "Vi beregner afstanden med statens takst og viser dig præcis hvad turen er værd i kroner. Spoiler: det er mere end du troede."],
                ["03", "Send. Gå hjem. Færdig.", "PDF eller Excel klar til revisor. Opfylder alle SKATs krav. Send direkte fra appen. Din revisor bliver glad. Din mor bliver stolt."],
              ].map(([n, t, d], i, arr) => (
                <div
                  key={n}
                  className="flex"
                  style={{
                    borderTop: "0.5px solid rgba(0,0,0,0.07)",
                    borderBottom: i === arr.length - 1 ? "0.5px solid rgba(0,0,0,0.07)" : undefined,
                    padding: "16px 0",
                    gap: 16,
                  }}
                >
                  <div style={{ fontSize: 13, opacity: 0.25, minWidth: 24, fontWeight: 500 }}>{n}</div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 3 }}>{t}</div>
                    <div style={{ fontSize: 15, opacity: 0.42, lineHeight: 1.6 }}>{d}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Phone mockup */}
          <div className="flex justify-center items-center">
            <div
              className="w-[260px] sm:w-[290px] md:w-[312px]"
              style={{
                borderRadius: 44,
                background: "#000",
                border: "3px solid #000",
                boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
                overflow: "hidden",
                position: "relative",
                aspectRatio: "9 / 19.5",
              }}
            >
              <PhoneDemo />
            </div>
          </div>
        </div>
      </section>

      {/* MULTI-STOP */}
      <section className="bg-[#faf9f6] px-5 md:px-10" style={{ paddingTop: 64, paddingBottom: 80, borderTop: "0.5px solid rgba(0,0,0,0.06)" }}>
        <div className="max-w-[1100px] mx-auto grid grid-cols-1 md:grid-cols-2 items-center gap-10 md:gap-16">
          <div>
            <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(26,23,16,0.35)", fontWeight: 500, marginBottom: 20 }}>
              Multi-stop og ruter
            </div>
            <h2 style={{ fontSize: "clamp(30px,4.5vw,42px)", fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.12, marginBottom: 20 }}>
              Flere kunder på én dag.<br />Sig det hele på én gang.
            </h2>
            <p style={{ fontSize: 16, color: "rgba(26,23,16,0.45)", maxWidth: 380, marginBottom: 32, lineHeight: 1.6 }}>
              Freerider forstår flere stop, beregner den samlede rute og viser dig alternativerne — du vælger og godkender.
            </p>
            <div>
              {[
                ["🔀", "Start hjemmefra eller fra kontoret"],
                ["📍", "Flere stop i én sætning"],
                ["🗺️", "Vælg mellem alternative ruter"],
              ].map(([icon, t], i, arr) => (
                <div
                  key={t}
                  className="flex"
                  style={{
                    borderTop: "0.5px solid rgba(0,0,0,0.07)",
                    borderBottom: i === arr.length - 1 ? "0.5px solid rgba(0,0,0,0.07)" : undefined,
                    padding: "14px 0",
                    gap: 14,
                    alignItems: "center",
                  }}
                >
                  <div style={{ fontSize: 18, minWidth: 24, filter: "grayscale(1)", opacity: 0.5 }}>{icon}</div>
                  <div style={{ fontSize: 16, fontWeight: 500 }}>{t}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <MultiStopDemo />
          </div>
        </div>
      </section>

      {/* CALCULATOR */}
      <section className="bg-[#ede8e0] px-5 md:px-10" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <div className="max-w-[560px] mx-auto text-center">
          <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.4, fontWeight: 500, marginBottom: 16 }}>
            HVAD GIVER DU GRATIS TIL STATEN?
          </div>
          <h2 style={{ fontSize: "clamp(30px,4.5vw,42px)", fontWeight: 600, letterSpacing: "-0.025em", marginBottom: 12 }}>
            Find ud af hvad du mister hvert år
          </h2>
          <p style={{ fontSize: 16, opacity: 0.5, marginBottom: 32, lineHeight: 1.6 }}>
            Flyt slideren. Bliv lidt ked af det. Tilmeld dig.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-6" style={{ marginBottom: 32 }}>
            <div className="flex-1 text-center w-full">
              <div style={{ fontSize: "clamp(36px,7vw,72px)", fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1, color: "#1a1710" }}>
                {kmPerYear.toLocaleString("da-DK")} km
              </div>
              <div style={{ fontSize: 15, opacity: 0.5, marginTop: 8 }}>erhvervskørte km om året</div>
            </div>
            <div className="hidden sm:block" style={{ fontSize: 20, opacity: 0.3, fontWeight: 300 }}>→</div>
            <div className="sm:hidden" style={{ fontSize: 20, opacity: 0.3, fontWeight: 300 }}>↓</div>
            <div className="flex-1 text-center w-full">
              <div
                style={{
                  fontSize: "clamp(36px,7vw,72px)",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  lineHeight: 1,
                  color: "#1a1710",
                }}
              >
                {fradrag.toLocaleString("da-DK")} kr
              </div>
              <div style={{ fontSize: 15, opacity: 0.5, marginTop: 8 }}>i fradrag om året</div>
            </div>
          </div>

          <input
            type="range"
            min={500}
            max={50000}
            step={500}
            value={kmPerYear}
            onChange={(e) => setKmPerYear(Number(e.target.value))}
            className="w-full calc-slider"
            style={{ marginBottom: 12 }}
          />
          <style>{`
            .calc-slider { -webkit-appearance: none; appearance: none; height: 4px; border-radius: 999px; outline: none; border: none;
              background: linear-gradient(to right, #1a1710 0%, #1a1710 ${((kmPerYear - 500) / (50000 - 500)) * 100}%, rgba(0,0,0,0.1) ${((kmPerYear - 500) / (50000 - 500)) * 100}%, rgba(0,0,0,0.1) 100%); }
            .calc-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #1a1710; cursor: pointer; border: none; }
            .calc-slider::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #1a1710; cursor: pointer; border: none; }
          `}</style>


          <div style={{ fontSize: 13, opacity: 0.35, marginBottom: 28, lineHeight: 1.6 }}>
            Indtast dine samlede erhvervskørte km om året inkl. tur-retur · 3,94 kr/km de første 20.000 km · 2,28 kr/km herover · Kilde: skat.dk
          </div>

          <Link
            to="/signup"
            className="inline-flex bg-[#1a1710] text-white font-medium"
            style={{ borderRadius: 4, fontSize: 15, padding: "13px 28px" }}
          >
            Start 30 dages gratis prøve
          </Link>
        </div>
      </section>

      {/* ROI CALCULATOR */}
      <section className="px-5 md:px-10" style={{ background: "#faf9f6", padding: "80px 20px" }}>
        <div className="mx-auto" style={{ maxWidth: 720 }}>
          <div className="text-center">
            <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.4, fontWeight: 500, marginBottom: 16 }}>
            HVAD KOSTER DIN NUVÆRENDE LØSNING?
          </div>
          <h2 style={{ fontSize: "clamp(28px,4.2vw,40px)", fontWeight: 600, letterSpacing: "-0.025em", marginBottom: 12, lineHeight: 1.15 }}>
            Hvad koster det dig at hade kørebog?
          </h2>
            <p style={{ fontSize: 16, opacity: 0.5, marginBottom: 40, lineHeight: 1.6 }}>
              Indtast dine tal og se hvad du reelt bruger på det i dag.
            </p>
          </div>

          {/* Inputs */}
          <div style={{ display: "flex", flexDirection: "column", gap: 28, marginBottom: 32 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
                <label style={{ fontSize: 14, fontWeight: 500 }}>Hvad er din timepris?</label>
                <span style={{ fontSize: 16, fontWeight: 600 }}>{fmt(hourlyRate)} kr/t</span>
              </div>
              <input
                type="range" min={200} max={2000} step={50}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Number(e.target.value))}
                className="w-full roi-slider"
                style={{ ["--pct" as any]: `${((hourlyRate - 200) / 1800) * 100}%` }}
              />
            </div>

            <div>
              <label style={{ fontSize: 14, fontWeight: 500, display: "block", marginBottom: 10 }}>Hvordan registrerer du kørsel i dag?</label>
              <div className="grid grid-cols-1 sm:grid-cols-3" style={{ gap: 8 }}>
                {([
                  ["excel", "Excel eller papir"],
                  ["gps", "GPS-app"],
                  ["forget", "Jeg glemmer det"],
                ] as const).map(([val, label]) => {
                  const active = method === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMethod(val)}
                      style={{
                        background: active ? "#1a1710" : "#fff",
                        color: active ? "#fff" : "#1a1710",
                        border: "0.5px solid rgba(0,0,0,0.15)",
                        borderRadius: 8,
                        padding: "12px 14px",
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
                <label style={{ fontSize: 14, fontWeight: 500 }}>Hvor mange erhvervsture har du om måneden?</label>
                <span style={{ fontSize: 16, fontWeight: 600 }}>{tripsPerMonth} ture/md</span>
              </div>
              <input
                type="range" min={5} max={100} step={5}
                value={tripsPerMonth}
                onChange={(e) => setTripsPerMonth(Number(e.target.value))}
                className="w-full roi-slider"
                style={{ ["--pct" as any]: `${((tripsPerMonth - 5) / 95) * 100}%` }}
              />
            </div>
          </div>

          <style>{`
            .roi-slider { -webkit-appearance: none; appearance: none; height: 4px; border-radius: 999px; outline: none; border: none;
              background: linear-gradient(to right, #1a1710 0%, #1a1710 var(--pct), rgba(0,0,0,0.1) var(--pct), rgba(0,0,0,0.1) 100%); }
            .roi-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #1a1710; cursor: pointer; border: none; }
            .roi-slider::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #1a1710; cursor: pointer; border: none; }
          `}</style>

          {/* Output cards */}
          <div className="grid grid-cols-1 md:grid-cols-3" style={{ gap: 12, marginBottom: 32 }}>
            {/* Card 1 — tidsspild */}
            <div style={{ background: "#fff", border: "0.5px solid rgba(0,0,0,0.1)", borderRadius: 16, padding: 24, borderTop: "3px solid #f59e0b" }}>
              <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.5, fontWeight: 600, marginBottom: 12 }}>
                TIDSSPILD OM ÅRET
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", color: "#1a1710", lineHeight: 1.1 }}>
                {fmt(Math.round(hoursWastedPerYear))} timer
              </div>
              <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>
                svarer til {fmt(wastedKr)} kr i din tid
              </div>
              <div style={{ fontSize: 11, opacity: 0.4, marginTop: 10 }}>
                vs. 10 sekunder med Freerider
              </div>
            </div>

            {/* Card 2 — tabt fradrag */}
            <div style={{
              background: "#fff",
              border: "0.5px solid rgba(0,0,0,0.1)",
              borderRadius: 16,
              padding: 24,
              borderTop: method === "forget" ? "3px solid #ef4444" : "3px solid rgba(0,0,0,0.1)",
              opacity: method === "forget" ? 1 : 0.65,
            }}>
              <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.5, fontWeight: 600, marginBottom: 12 }}>
                TABT FRADRAG OM ÅRET
              </div>
              {method === "forget" ? (
                <>
                  <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", color: "#ef4444", lineHeight: 1.1 }}>
                    {fmt(lostDeduction)} kr
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>
                    ture du sandsynligvis glemmer at registrere
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 24, fontWeight: 600, color: "#1a1710", lineHeight: 1.1 }}>
                    0 kr tabt
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>
                    du husker det hele 👍
                  </div>
                </>
              )}
            </div>

            {/* Card 3 — besparelse */}
            <div style={{ background: "#fff", border: "0.5px solid rgba(0,0,0,0.1)", borderRadius: 16, padding: 24, borderTop: "3px solid #4ade80" }}>
              <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.5, fontWeight: 600, marginBottom: 12 }}>
                DIN BESPARELSE MED FREERIDER
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", color: "#16a34a", lineHeight: 1.1 }}>
                {fmt(savings)} kr
              </div>
              <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>
                om året
              </div>
              <div style={{ fontSize: 11, opacity: 0.4, marginTop: 10 }}>
                efter Freerider koster 499 kr/år
              </div>
            </div>
          </div>

          <div className="text-center">
            <div style={{ fontSize: 24, fontWeight: 600, color: "#1a1710", letterSpacing: "-0.02em", marginBottom: 12 }}>
              Du er i plus efter første tur. Det er mere end du kan sige om din revisorregning.
            </div>
            <div style={{ fontSize: 13, opacity: 0.45, lineHeight: 1.6, maxWidth: 560, margin: "0 auto" }}>
              Beregnet på baggrund af din timepris og nuværende registreringsmetode. Fradragstab er et estimat baseret på gennemsnitlig erhvervstur på 40 km.
            </div>
            <Link
              to="/signup"
              className="inline-flex bg-[#1a1710] text-white font-medium"
              style={{ borderRadius: 4, fontSize: 15, padding: "14px 32px", marginTop: 32 }}
            >
              Start 30 dages gratis prøve
            </Link>
          </div>
        </div>
      </section>

      {/* PRICING */}

      <section id="priser" className="bg-[#faf9f6] px-5 md:px-10" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <div className="max-w-3xl mx-auto text-center">
          <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.35, marginBottom: 16, fontWeight: 500 }}>
            Priser
          </div>
          <h2 style={{ fontSize: "clamp(34px,4.5vw,42px)", fontWeight: 600, letterSpacing: "-0.025em", marginBottom: 14 }}>
            Enkelt og fair
          </h2>
          <p style={{ fontSize: 17, opacity: 0.45, marginBottom: 48 }}>
            30 dage gratis — derefter 79 kr/md. Opsig til enhver tid.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 max-w-[560px] mx-auto" style={{ gap: 12 }}>
            {/* Månedlig */}
            <div className="text-left flex flex-col" style={{ background: "#fff", border: "0.5px solid rgba(0,0,0,0.1)", borderRadius: 16, padding: "28px 24px" }}>
              <div style={{ fontSize: 13, textTransform: "uppercase", opacity: 0.4, marginBottom: 14 }}>MÅNEDLIG</div>
              <div style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1, color: "#1a1710" }}>79 kr</div>
              <div style={{ fontSize: 14, opacity: 0.4, marginTop: 4, marginBottom: 8 }}>per måned, ex. moms</div>
              <div style={{ fontSize: 14, opacity: 0.35, fontStyle: "italic", marginBottom: 24 }}>Ingen binding. Ingen undskyldninger. Ingen kørebog du glemmer.</div>
              <ul style={{ fontSize: 15, opacity: 0.45, lineHeight: 2.2, listStyle: "none", padding: 0, margin: 0 }}>
                <li>— Ubegrænsede ture</li>
                <li>— Multi-stop ruter</li>
                <li>— PDF + Excel eksport</li>
                <li>— Send direkte til revisor</li>
                <li>— Kundeadresser</li>
                <li>— Årsrapport</li>
              </ul>
              <Link
                to="/signup"
                className="block text-center bg-[#1a1710] text-white"
                style={{ borderRadius: 4, padding: 13, marginTop: 24, fontSize: 15, fontWeight: 500, width: "100%" }}
              >
                Start 30 dages gratis prøve
              </Link>
            </div>
            {/* Årlig */}
            <div className="text-left flex flex-col relative" style={{ background: "#1a1710", borderRadius: 16, padding: "28px 24px" }}>
              <div style={{ position: "absolute", top: 12, right: 12, background: "#f0c8a0", color: "#1a1710", fontSize: 13, borderRadius: 4, padding: "4px 8px", fontWeight: 500 }}>Spar 47%</div>
              <div style={{ fontSize: 13, textTransform: "uppercase", color: "#fff", opacity: 0.35, marginBottom: 14 }}>ÅRLIG</div>
              <div style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1, color: "#fff" }}>499 kr</div>
              <div style={{ fontSize: 14, color: "#fff", opacity: 0.25, marginTop: 4, marginBottom: 4 }}>per år, ex. moms</div>
              <div style={{ fontSize: 14, color: "#fff", opacity: 0.35, fontStyle: "italic", marginBottom: 24 }}>42 kr/md — du sparer 449 kr</div>
              <ul style={{ fontSize: 15, color: "#fff", opacity: 0.45, lineHeight: 2.2, listStyle: "none", padding: 0, margin: 0 }}>
                <li>— Alt i Månedlig</li>
                <li>— Faktureres én gang om året</li>
              </ul>
              <Link
                to="/signup"
                className="block text-center bg-white text-[#1a1710]"
                style={{ borderRadius: 4, padding: 13, marginTop: 24, fontSize: 15, fontWeight: 500, width: "100%" }}
              >
                Start 30 dages gratis prøve
              </Link>
            </div>
          </div>

          <div style={{ fontSize: 14, opacity: 0.35, marginTop: 24, lineHeight: 1.6 }}>
            499 kr om året. Én glemt tur koster dig det dobbelte. Regnestykket er ikke svært.
          </div>
        </div>
      </section>

      {/* CTA */}
      <section
        id="om"
        className="text-white relative overflow-hidden px-5 md:px-10"
        style={{
          background: "#111111",
          paddingTop: 72,
          paddingBottom: 72,
        }}
      >
        <div className="relative max-w-3xl mx-auto text-center">
          <h2 style={{ fontSize: "clamp(32px,5.5vw,52px)", fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.1, marginBottom: 12 }}>
            Den mest indbringende hadeopgave.<br />Vi klarer den på 10 sekunder.
          </h2>
          <p style={{ fontSize: 17, opacity: 0.7, fontWeight: 300, marginBottom: 32 }}>
            30 dage gratis. SKAT bliver glad. Din revisor bliver glad. Din mor bliver stolt.
          </p>
          <Link
            to="/signup"
            className="inline-flex bg-white text-[#1a1710] font-medium"
            style={{ borderRadius: 4, fontSize: 16, padding: "13px 28px" }}
          >
            Start din gratis prøveperiode
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#0f0f0f] text-white px-5 md:px-10" style={{ borderTop: "0.5px solid rgba(255,255,255,0.08)", paddingTop: 40, paddingBottom: 40 }}>
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6 md:items-start">
          <div>
            <img src={freeriderLogo} alt="Freerider" loading="lazy" style={{ height: 76, width: "auto", filter: "invert(1)", opacity: 0.9 }} />
            <div style={{ fontSize: 13, opacity: 0.4, marginTop: 12 }}>Den kedelige opgave. Den fede gevinst.</div>
          </div>
          <div className="flex flex-col" style={{ gap: 8, fontSize: 13, opacity: 0.45 }}>
            <a href="#funktioner" className="no-underline hover:opacity-100">Funktioner</a>
            <a href="#priser" className="no-underline hover:opacity-100">Priser</a>
            <a href="#" className="no-underline hover:opacity-100">Privatlivspolitik</a>
            <a href="#" className="no-underline hover:opacity-100">Vilkår og betingelser</a>
            <a href="#" className="no-underline hover:opacity-100">Kontakt</a>
          </div>
          <div className="md:text-right">
            <div style={{ fontSize: 13, opacity: 0.35 }}>© 2026 Freerider</div>
            <div style={{ fontSize: 12, opacity: 0.25, marginTop: 4 }}>Alle priser er ex. moms</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
