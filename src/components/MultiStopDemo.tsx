import { useEffect, useState } from "react";
import { Mic, Check } from "lucide-react";

const SCENE_DURATIONS = [3000, 1500, 4000, 3000];
const TRANSCRIPT = "Først møde med revisor i Randers, så kunde i Hobro";

export default function MultiStopDemo() {
  const [scene, setScene] = useState(0);
  const [wordCount, setWordCount] = useState(0);
  const [routeSelected, setRouteSelected] = useState(false);
  const [gemHighlight, setGemHighlight] = useState(false);

  // Scene loop
  useEffect(() => {
    const t = setTimeout(() => setScene((s) => (s + 1) % 4), SCENE_DURATIONS[scene]);
    return () => clearTimeout(t);
  }, [scene]);

  // Word reveal in scene 1
  useEffect(() => {
    if (scene !== 0) {
      setWordCount(0);
      return;
    }
    const words = TRANSCRIPT.split(" ");
    const interval = setInterval(() => {
      setWordCount((c) => {
        if (c >= words.length) {
          clearInterval(interval);
          return c;
        }
        return c + 1;
      });
    }, 220);
    return () => clearInterval(interval);
  }, [scene]);

  // Route selection in scene 3
  useEffect(() => {
    if (scene !== 2) {
      setRouteSelected(false);
      return;
    }
    const t = setTimeout(() => setRouteSelected(true), 2000);
    return () => clearTimeout(t);
  }, [scene]);

  // Gem highlight in scene 4
  useEffect(() => {
    if (scene !== 3) {
      setGemHighlight(false);
      return;
    }
    const t = setTimeout(() => setGemHighlight(true), 1500);
    return () => clearTimeout(t);
  }, [scene]);

  const words = TRANSCRIPT.split(" ");

  return (
    <div
      className="relative w-full max-w-[480px] mx-auto"
      style={{
        height: 360,
        borderRadius: 16,
        border: "0.5px solid rgba(0,0,0,0.08)",
        overflow: "hidden",
        background: "#faf9f6",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <style>{`
        @keyframes msPulse { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.15);opacity:0.7} }
        @keyframes msFadeIn { from{opacity:0} to{opacity:1} }
        @keyframes msSlideUp { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes msPinDrop { 0%{transform:translateY(-8px) scale(0);opacity:0} 60%{transform:translateY(2px) scale(1.1);opacity:1} 100%{transform:translateY(0) scale(1);opacity:1} }
        @keyframes msDraw { to{stroke-dashoffset:0} }
        @keyframes msHighlight { 0%,100%{background:rgba(240,200,160,0.15)} 50%{background:rgba(240,200,160,0.45)} }
      `}</style>

      {/* SVG Map (always behind) — Google-Maps inspired */}
      <svg
        viewBox="0 0 480 360"
        className="absolute inset-0 w-full h-full"
        style={{ opacity: scene === 0 ? 0.35 : 1, transition: "opacity 300ms ease", background: "#eef3e3" }}
      >
        <defs>
          <pattern id="msgrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,0,0,0.025)" strokeWidth="0.5" />
          </pattern>
          {/* outer (casing) + inner (fill) for roads */}
        </defs>

        {/* Land base + grid */}
        <rect width="480" height="360" fill="#eef3e3" />
        <rect width="480" height="360" fill="url(#msgrid)" />

        {/* Forests / parks (subtle darker green blobs) */}
        <g fill="#dde7c8" opacity="0.7">
          <ellipse cx="70" cy="120" rx="55" ry="32" />
          <ellipse cx="420" cy="280" rx="50" ry="28" />
          <ellipse cx="320" cy="60" rx="40" ry="22" />
        </g>

        {/* Water — bay / fjord on the right side */}
        <path
          d="M 480 360 L 480 140 Q 420 160 400 200 Q 380 240 420 280 Q 450 320 480 360 Z"
          fill="#a8d6f0"
        />
        {/* Small lake */}
        <ellipse cx="180" cy="180" rx="22" ry="10" fill="#a8d6f0" />

        {/* Road casings (darker outline) */}
        <g stroke="#c9c4b8" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 20 320 Q 120 290 180 250 T 320 160 T 460 60" />
          <path d="M 60 340 L 200 280 L 280 200 L 380 100" />
          <path d="M 0 200 L 380 200" />
          <path d="M 250 0 L 250 360" />
        </g>
        {/* Road fill (white) */}
        <g stroke="#ffffff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 20 320 Q 120 290 180 250 T 320 160 T 460 60" />
          <path d="M 60 340 L 200 280 L 280 200 L 380 100" />
          <path d="M 0 200 L 380 200" />
          <path d="M 250 0 L 250 360" />
        </g>
        {/* Highlighted highway (yellow) */}
        <path d="M 20 320 Q 120 290 180 250 T 320 160 T 460 60" stroke="#ffd566" strokeWidth="4" fill="none" strokeLinecap="round" />

        {/* Route A (recommended) — blue, appears scene 2+ */}
        {scene >= 1 && (
          <>
            <path
              d="M 90 310 Q 160 280 200 230 T 280 160 T 380 70"
              stroke="#ffffff"
              strokeWidth="7"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M 90 310 Q 160 280 200 230 T 280 160 T 380 70"
              stroke="#3b7ddd"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
              strokeDasharray="600"
              strokeDashoffset={scene === 1 ? 600 : 0}
              style={{
                animation: scene === 1 ? "msDraw 1.2s ease-out forwards" : undefined,
                transition: "stroke-dashoffset 300ms",
              }}
            />
          </>
        )}
        {/* Route B (alternative) — gray-blue, scene 3 */}
        {scene === 2 && (
          <path
            d="M 90 310 L 160 260 L 220 240 L 290 180 L 380 70"
            stroke="#9ab4c7"
            strokeWidth="4.5"
            fill="none"
            strokeLinecap="round"
            style={{ animation: "msFadeIn 400ms ease forwards" }}
          />
        )}

        {/* Pins — scene 2+ */}
        {scene >= 1 && (
          <g>
            <Pin x={90} y={310} delay={0} label="🏠 Hjemmeadresse" />
            <Pin x={200} y={230} delay={300} label="📍 Revisor, Randers" />
            <Pin x={380} y={70} delay={600} label="📍 Kunde, Hobro" />
          </g>
        )}
      </svg>

      {/* Scene 1 — voice */}
      {scene === 0 && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-8"
          style={{ background: "rgba(26,23,16,0.78)", color: "#fff", animation: "msFadeIn 300ms ease" }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              background: "#f0c8a0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 20,
              animation: "msPulse 1.4s ease-in-out infinite",
            }}
          >
            <Mic size={20} color="#1a1710" />
          </div>
          <div style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.5, maxWidth: 360 }}>
            "{words.slice(0, wordCount).join(" ")}
            {wordCount < words.length && <span style={{ opacity: 0.4 }}>{wordCount > 0 ? " " : ""}</span>}"
          </div>
        </div>
      )}

      {/* Scene 3 — route picker card */}
      {scene === 2 && (
        <div
          className="absolute right-3 bottom-3"
          style={{
            width: 220,
            background: "#fff",
            borderRadius: 12,
            border: "0.5px solid rgba(0,0,0,0.08)",
            padding: 10,
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
            animation: "msSlideUp 400ms ease",
            fontSize: 12,
          }}
        >
          <div style={{ fontSize: 11, opacity: 0.5, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8, fontWeight: 500 }}>
            Vælg rute
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 10px",
              borderRadius: 6,
              background: routeSelected ? "rgba(240,200,160,0.35)" : "rgba(0,0,0,0.03)",
              marginBottom: 6,
              transition: "background 300ms ease",
              animation: routeSelected ? "msHighlight 1s ease" : undefined,
            }}
          >
            <div>
              <div style={{ fontWeight: 600, color: "#1a1710" }}>187 km · 2t 12min</div>
              <div style={{ fontSize: 10, opacity: 0.5 }}>Anbefalet</div>
            </div>
            {routeSelected && <Check size={16} color="#1a1710" />}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 10px",
              borderRadius: 6,
              background: "rgba(0,0,0,0.02)",
              marginBottom: 8,
            }}
          >
            <div>
              <div style={{ fontWeight: 500, color: "#1a1710", opacity: 0.7 }}>194 km · 2t 28min</div>
              <div style={{ fontSize: 10, opacity: 0.5 }}>Alternativ</div>
            </div>
          </div>
          <button
            style={{
              width: "100%",
              background: "#1a1710",
              color: "#fff",
              borderRadius: 4,
              padding: "8px",
              fontSize: 12,
              fontWeight: 500,
              border: "none",
            }}
          >
            Bekræft
          </button>
        </div>
      )}

      {/* Scene 4 — confirmation */}
      {scene === 3 && (
        <>
          <div className="absolute inset-0" style={{ background: "rgba(250,249,246,0.45)" }} />
          <div
            className="absolute left-3 right-3 bottom-3"
            style={{
              background: "#fff",
              borderRadius: 12,
              border: "0.5px solid rgba(0,0,0,0.08)",
              padding: 14,
              boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
              animation: "msSlideUp 400ms ease",
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.5, marginBottom: 4 }}>2 stop · 187 km i alt</div>
            <div style={{ fontSize: 11, opacity: 0.4, marginBottom: 8 }}>2 × 187 km · 3,94 kr/km</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#d97c4a", letterSpacing: "-0.02em", marginBottom: 12 }}>
              1.474 kr i fradrag
            </div>
            <button
              style={{
                width: "100%",
                background: gemHighlight ? "#f0c8a0" : "#1a1710",
                color: gemHighlight ? "#1a1710" : "#fff",
                borderRadius: 4,
                padding: "10px",
                fontSize: 13,
                fontWeight: 600,
                border: "none",
                transition: "all 300ms ease",
                transform: gemHighlight ? "scale(1.02)" : "scale(1)",
              }}
            >
              Gem
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Pin({ x, y, delay, label }: { x: number; y: number; delay: number; label: string }) {
  return (
    <g style={{ animation: `msPinDrop 500ms ease ${delay}ms both`, transformOrigin: `${x}px ${y}px`, transformBox: "fill-box" as any }}>
      <circle cx={x} cy={y} r={9} fill="#1a1710" />
      <circle cx={x} cy={y} r={3.5} fill="#fff" />
      <foreignObject x={x + 12} y={y - 18} width={150} height={24}>
        <div
          style={{
            fontSize: 10,
            fontFamily: "Inter, sans-serif",
            background: "#fff",
            border: "0.5px solid rgba(0,0,0,0.1)",
            borderRadius: 4,
            padding: "2px 6px",
            display: "inline-block",
            color: "#1a1710",
            whiteSpace: "nowrap",
            fontWeight: 500,
          }}
        >
          {label}
        </div>
      </foreignObject>
    </g>
  );
}
