import { useEffect, useRef, useState } from "react";
import { Mic, Check, FileText, Mail, Circle, FileSpreadsheet, Home } from "lucide-react";

/**
 * Self-contained looping demo of the Freerider flow.
 * Designed to fit inside the existing 312px portrait phone frame on Landing.tsx.
 * Matches the real app: bg #faf9f6, Inter font, white cards w/ 0.5px borders,
 * coral mic (#f0c8a0), 2x2 stat grid, mint success (#c8e6d5).
 */

const COLORS = {
  bg: "#faf9f6",
  ink: "#1a1710",
  muted: "rgba(26,23,16,0.45)",
  mutedSoft: "rgba(26,23,16,0.3)",
  cardBorder: "rgba(0,0,0,0.07)",
  coral: "#f0c8a0",
  mint: "#c8e6d5",
  dark: "#111111",
};

const fullScene = {
  position: "absolute" as const,
  top: 0,
  left: 0,
  width: "100%",
  height: "100%",
  minWidth: "100%",
  minHeight: "100%",
  boxSizing: "border-box" as const,
  overflow: "hidden",
  background: COLORS.bg,
  zIndex: 1,
};

// Scene durations in ms
const SCENES = [3000, 5000, 2000, 5000, 3000, 4000] as const;
const TOTAL = SCENES.reduce((a, b) => a + b, 0); // 22000

export default function PhoneDemo() {
  const [t, setT] = useState(0); // ms within loop
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let raf = 0;
    let start = 0;
    let running = false;

    const tick = (now: number) => {
      setT((now - start) % TOTAL);
      raf = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (running) return;
      running = true;
      start = performance.now();
      setT(0);
      raf = requestAnimationFrame(tick);
    };
    const stopLoop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: [0, 0.4, 1] }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  // Determine current scene + local time
  let acc = 0;
  let scene = 0;
  let localT = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (t < acc + SCENES[i]) {
      scene = i;
      localT = t - acc;
      break;
    }
    acc += SCENES[i];
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: COLORS.bg,
        fontFamily: "'Inter Tight', Inter, system-ui, sans-serif",
        color: COLORS.ink,
        overflow: "hidden",
      }}
    >
      {scene === 0 && <SceneHome localT={localT} />}
      {scene === 1 && <SceneRecording localT={localT} />}
      {scene === 2 && <SceneProcessing localT={localT} />}
      {scene === 3 && <SceneConfirm localT={localT} />}
      {scene === 4 && <SceneDashboard localT={localT} />}
      {scene === 5 && <SceneExport localT={localT} />}
    </div>
  );
}

/* ---------- Scene 1: Home ---------- */
function SceneHome({ localT }: { localT: number }) {
  // tap at 2000ms: scale 1 -> 0.92 -> 1 over 200ms
  const tap = localT >= 2000 && localT < 2200;
  const tapPhase = (localT - 2000) / 200; // 0..1
  const tapScale = tap
    ? tapPhase < 0.5
      ? 1 - 0.08 * (tapPhase / 0.5)
      : 0.92 + 0.08 * ((tapPhase - 0.5) / 0.5)
    : 1;

  const fadeOut = localT > 2700 ? (localT - 2700) / 300 : 0;

  return (
    <div style={{ ...fullScene, padding: "44px 22px 22px", opacity: 1 - fadeOut, display: "flex", flexDirection: "column" }}>
      <HomeScreenContent tapScale={tapScale} />

      <style>{`
        @keyframes fr-pulse {
          0% { transform: translate(-50%,-50%) scale(0.9); opacity: 0.35; }
          100% { transform: translate(-50%,-50%) scale(1.7); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

function HomeScreenContent({ tapScale = 1 }: { tapScale?: number }) {
  return (
    <>
      <div style={{ fontSize: 12, color: COLORS.muted, marginBottom: 6 }}>God morgen</div>
      <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", margin: 0 }}>
        Fortæl om din tur
      </h1>

      <div style={{ display: "flex", justifyContent: "center", marginTop: 80, position: "relative" }}>
        {/* Pulse rings */}
        <span
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: 110,
            height: 110,
            borderRadius: "50%",
            background: COLORS.coral,
            transform: "translate(-50%,-50%)",
            opacity: 0.25,
            animation: "fr-pulse 2s ease-out infinite",
          }}
        />
        <button
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            background: COLORS.coral,
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${tapScale})`,
            transition: "transform 60ms linear",
            boxShadow: "0 10px 30px rgba(240,200,160,0.5)",
          }}
        >
          <Mic size={36} color={COLORS.ink} strokeWidth={1.8} />
        </button>
      </div>

      <div style={{ textAlign: "center", marginTop: 28, fontSize: 13, color: COLORS.muted }}>
        Tryk og tal
      </div>

      <style>{`@keyframes fr-pulse { 0% { transform: translate(-50%,-50%) scale(0.9); opacity: 0.35; } 100% { transform: translate(-50%,-50%) scale(1.7); opacity: 0; } }`}</style>
    </>
  );
}

/* ---------- Scene 2: Recording ---------- */
function SceneRecording({ localT }: { localT: number }) {
  const words = "I dag var jeg til møde med Lene Jensen hos Spar Nord Bank i Svendborg".split(" ");
  // Reveal one word every ~300ms across 4s
  const revealStart = 400;
  const visible = Math.min(words.length, Math.max(0, Math.floor((localT - revealStart) / 280)));

  const slideIn = Math.min(1, localT / 280);
  const fadeOut = localT > 4700 ? (localT - 4700) / 300 : 0;

  return (
    <div
      style={{
        ...fullScene,
        background: COLORS.dark,
        transform: `translateY(${(1 - slideIn) * 100}%)`,
        opacity: 1 - fadeOut,
        display: "flex",
        flexDirection: "column",
        padding: "44px 22px 32px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#ef4444",
            animation: "fr-blink 1s ease-in-out infinite",
          }}
        />
        <Mic size={14} color="#fff" strokeWidth={1.8} />
        <span style={{ color: "#fff", fontSize: 12, opacity: 0.85 }}>Optager…</span>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "0 8px",
        }}
      >
        <div
          style={{
            color: "#fff",
            fontSize: 18,
            fontWeight: 500,
            lineHeight: 1.45,
            textAlign: "center",
            letterSpacing: "-0.01em",
          }}
        >
          {words.slice(0, visible).map((w, i) => (
            <span
              key={i}
              style={{
                opacity: 0,
                animation: "fr-fadein 280ms ease-out forwards",
              }}
            >
              {w}{" "}
            </span>
          ))}
        </div>
      </div>

      {/* Waveform */}
      <div style={{ display: "flex", justifyContent: "center", gap: 5, height: 36, alignItems: "center" }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span
            key={i}
            style={{
              width: 3,
              borderRadius: 2,
              background: "#fff",
              opacity: 0.85,
              animation: `fr-bar ${600 + i * 80}ms ease-in-out ${i * 70}ms infinite alternate`,
              height: 8,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes fr-blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes fr-fadein { from{opacity:0; transform:translateY(4px)} to{opacity:1; transform:none} }
        @keyframes fr-bar { from{height:6px} to{height:28px} }
      `}</style>
    </div>
  );
}

/* ---------- Scene 3: Processing ---------- */
function SceneProcessing({ localT }: { localT: number }) {
  const fadeOut = localT > 1700 ? (localT - 1700) / 300 : 0;
  return (
    <div
      style={{
        ...fullScene,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: 1 - fadeOut,
      }}
    >
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: COLORS.ink,
              opacity: 0.4,
              animation: `fr-dot 1.2s ease-in-out ${i * 200}ms infinite`,
            }}
          />
        ))}
      </div>
      <div style={{ fontSize: 13, color: COLORS.muted }}>Analyserer din tur…</div>
      <style>{`
        @keyframes fr-dot { 0%,100%{opacity:0.25; transform:scale(0.85)} 50%{opacity:1; transform:scale(1)} }
      `}</style>
    </div>
  );
}

/* ---------- Scene 4: Confirmation ---------- */
function SceneConfirm({ localT }: { localT: number }) {
  const slideIn = Math.min(1, localT / 350);
  const highlight = localT >= 2500;
  const success = localT >= 3500;
  const fadeOut = localT > 4700 ? (localT - 4700) / 300 : 0;

  const rows: [string, React.ReactNode, boolean?][] = [
    ["Dato", "7. maj 2026"],
    [
      "Fra",
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <Home size={11} strokeWidth={1.8} /> Hjemmeadresse
      </span>,
      true,
    ],
    ["Formål", "Møde med Lene Jensen"],
    ["Til", "Spar Nord Bank, Møllergade 70, 5700 Svendborg"],
    ["Distance", "2 × 47,3 km"],
    ["Sats", "3,94 kr/km"],
  ];

  return (
    <div style={{ ...fullScene, background: COLORS.bg, opacity: 1 - fadeOut }}>
      <div style={{ ...fullScene, padding: "44px 22px 22px", display: "flex", flexDirection: "column", filter: "grayscale(10%)", opacity: 0.72 }}>
        <HomeScreenContent />
      </div>
      <div style={{ ...fullScene, background: "rgba(0,0,0,0.4)", zIndex: 2 }} />
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 10,
          bottom: 10,
          zIndex: 3,
          background: success ? COLORS.mint : "#fff",
          borderRadius: 18,
          border: `0.5px solid ${COLORS.cardBorder}`,
          padding: "18px 18px 16px",
          transform: `translateY(${(1 - slideIn) * 100}%)`,
          transition: "background 300ms ease",
          boxShadow: "0 -10px 30px rgba(0,0,0,0.08)",
        }}
      >
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 999,
            background: "rgba(0,0,0,0.12)",
            margin: "0 auto 14px",
          }}
        />
        <div
          style={{
            fontSize: 10,
            letterSpacing: "0.12em",
            color: COLORS.mutedSoft,
            fontWeight: 500,
            marginBottom: 10,
          }}
        >
          BEKRÆFT TUR
        </div>

        <div>
          {rows.map(([k, v, mutedValue], i) => (
            <div
              key={k as string}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 8,
                padding: "8px 0",
                borderTop: i === 0 ? `0.5px solid ${COLORS.cardBorder}` : undefined,
                borderBottom: `0.5px solid ${COLORS.cardBorder}`,
                fontSize: 11,
              }}
            >
              <span style={{ color: COLORS.muted, flexShrink: 0 }}>{k}</span>
              <span style={{ color: COLORS.ink, fontWeight: 500, textAlign: "right", minWidth: 0, opacity: mutedValue ? 0.45 : 1 }}>{v}</span>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 14,
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            color: COLORS.ink,
          }}
        >
          <span style={{ background: COLORS.coral, padding: "2px 10px", borderRadius: 999 }}>
            372 kr
          </span>
          <span style={{ fontSize: 13, color: COLORS.muted, marginLeft: 8, fontWeight: 500 }}>
            i fradrag
          </span>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button
            style={{
              flex: 1,
              padding: "10px 0",
              background: COLORS.ink,
              color: "#fff",
              border: "none",
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 500,
              boxShadow: highlight && !success ? "0 0 0 3px rgba(240,200,160,0.6)" : "none",
              transition: "box-shadow 200ms",
            }}
          >
            {success ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <Check size={14} strokeWidth={2.5} /> Gemt
              </span>
            ) : (
              "Gem"
            )}
          </button>
          <button
            style={{
              flex: 1,
              padding: "10px 0",
              background: "transparent",
              color: COLORS.ink,
              border: "none",
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            Rediger
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Scene 5: Dashboard ---------- */
function SceneDashboard({ localT }: { localT: number }) {
  const fadeOut = localT > 2700 ? (localT - 2700) / 300 : 0;
  const fadeIn = Math.min(1, localT / 300);

  const stats: [string, string][] = [
    ["KM denne måned", "461 km"],
    ["Fradrag", "1.814 kr"],
    ["Ture", "12"],
    ["Sidste tur", "I dag"],
  ];

  return (
    <div style={{ ...fullScene, padding: "32px 18px 18px", opacity: fadeIn * (1 - fadeOut) }}>
      <div style={{ fontSize: 11, color: COLORS.mutedSoft, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
        Maj 2026
      </div>
      <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.015em", marginBottom: 14 }}>
        1.814 kr i fradrag denne måned
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
        {stats.map(([l, v]) => (
          <div
            key={l}
            style={{
              background: "#fff",
              border: `0.5px solid ${COLORS.cardBorder}`,
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontSize: 9, color: COLORS.mutedSoft, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
              {l}
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>{v}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          background: "#fff",
          border: `0.5px solid ${COLORS.cardBorder}`,
          borderRadius: 12,
          padding: "10px 12px",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginBottom: 6 }}>
          <span style={{ color: COLORS.mutedSoft, letterSpacing: "0.08em", textTransform: "uppercase" }}>
            KM år til dato
          </span>
          <span style={{ color: COLORS.ink, fontWeight: 500 }}>3.420 km</span>
        </div>
        <div style={{ height: 4, background: "rgba(0,0,0,0.06)", borderRadius: 999 }}>
          <div
            style={{
              width: `${Math.min(100, (localT / 1500) * 65)}%`,
              height: "100%",
              background: COLORS.coral,
              borderRadius: 999,
              transition: "width 100ms linear",
            }}
          />
        </div>
      </div>

      <div
        style={{
          background: "#fff",
          border: `0.5px solid ${COLORS.cardBorder}`,
          borderRadius: 12,
          padding: "12px",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <Circle size={10} color="#7CB97A" fill="#7CB97A" />
        <div style={{ flex: 1, fontSize: 12, fontWeight: 500 }}>Møde med Lene Jensen</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#c98a4d" }}>372 kr</div>
      </div>
    </div>
  );
}

/* ---------- Scene 6: Export ---------- */
function SceneExport({ localT }: { localT: number }) {
  const highlight = localT >= 1500;
  const sent = localT >= 2400;
  const fadeOut = localT > 3700 ? (localT - 3700) / 300 : 0;

  return (
    <div style={{ ...fullScene, padding: "32px 18px 18px", opacity: 1 - fadeOut }}>
      <div style={{ fontSize: 11, color: COLORS.mutedSoft, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
        Eksport
      </div>
      <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.015em", marginBottom: 16 }}>
        Maj 2026
      </div>

      {/* Card 1: PDF */}
      <div
        style={{
          background: "#fff",
          border: `0.5px solid ${COLORS.cardBorder}`,
          borderRadius: 12,
          padding: "12px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 8,
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: "#f4f1ec",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <FileText size={15} color={COLORS.ink} strokeWidth={1.8} />
        </div>
        <div style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>Download PDF</div>
      </div>

      {/* Card 2: Excel */}
      <div
        style={{
          background: "#fff",
          border: `0.5px solid ${COLORS.cardBorder}`,
          borderRadius: 12,
          padding: "12px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 8,
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: "#f4f1ec",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <FileSpreadsheet size={15} color={COLORS.ink} strokeWidth={1.8} />
        </div>
        <div style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>Download Excel</div>
      </div>

      {/* Card 3: Send til revisor */}
      <div
        style={{
          background: highlight ? "#fdf5ec" : "#fff",
          border: `0.5px solid ${highlight ? "rgba(240,200,160,0.7)" : COLORS.cardBorder}`,
          borderRadius: 12,
          padding: "12px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          transition: "background 200ms, border-color 200ms",
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: highlight ? COLORS.coral : "#f4f1ec",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background 200ms",
          }}
        >
          <Mail size={15} color={COLORS.ink} strokeWidth={1.8} />
        </div>
        <div style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>Send til revisor</div>
      </div>

      {/* Envelope rises */}
      {highlight && !sent && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 80,
            transform: "translateX(-50%)",
            animation: "fr-envelope 900ms ease-out forwards",
          }}
        >
          <Mail size={28} color={COLORS.ink} strokeWidth={1.6} />
        </div>
      )}

      {sent && (
        <div
          style={{
            marginTop: 18,
            fontSize: 12,
            color: COLORS.muted,
            textAlign: "center",
            animation: "fr-fadein 300ms ease-out",
          }}
        >
          Sendt til din-revisor@firma.dk ✓
        </div>
      )}

      <style>{`
        @keyframes fr-envelope {
          from { transform: translate(-50%, 0); opacity: 1; }
          to { transform: translate(-50%, -60px); opacity: 0; }
        }
        @keyframes fr-fadein { from{opacity:0} to{opacity:1} }
      `}</style>
    </div>
  );
}
