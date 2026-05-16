import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring, Sequence } from "remotion";
import { loadFont } from "@remotion/google-fonts/Inter";

const { fontFamily } = loadFont("normal", { weights: ["400", "500", "600", "700"] });

const COLORS = {
  bg: "#faf9f6",
  phone: "#faf9f6",
  ink: "#1A1710",
  muted: "#8B8478",
  butter: "#E8C589",
  card: "#FFFFFF",
  cardBorder: "#EDE8DF",
};

const PhoneFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{
    position: "absolute", inset: 0,
    background: COLORS.phone,
    overflow: "hidden",
    fontFamily,
  }}>
    {children}
  </div>
);

const HomeUI: React.FC<{ phase: "idle" | "recording" | "thinking"; transcript: string; monthKm: number; monthBel: number }> = ({ phase, transcript, monthKm, monthBel }) => {
  const frame = useCurrentFrame();
  const pulse = phase === "recording" ? 1 + Math.sin(frame / 3) * 0.06 : 1;
  const micBg = phase === "recording" ? "#D9534F" : COLORS.butter;
  const micColor = phase === "recording" ? "#fff" : COLORS.ink;

  return (
    <div style={{ padding: "120px 60px 60px", color: COLORS.ink, height: "100%" }}>
      <p style={{ fontSize: 32, color: COLORS.muted, margin: 0, fontWeight: 400 }}>Hej, Nicky</p>
      <h1 style={{ fontSize: 64, fontWeight: 700, margin: "8px 0 0", letterSpacing: -1 }}>Fortæl om en tur</h1>

      <div style={{ display: "flex", justifyContent: "center", marginTop: 90, position: "relative" }}>
        {phase === "recording" && (
          <>
            <div style={{ position: "absolute", top: "50%", left: "50%", width: 280 * pulse * 1.4, height: 280 * pulse * 1.4, borderRadius: "50%", background: "rgba(217,83,79,0.15)", transform: "translate(-50%,-50%)" }} />
            <div style={{ position: "absolute", top: "50%", left: "50%", width: 280 * pulse * 1.7, height: 280 * pulse * 1.7, borderRadius: "50%", background: "rgba(217,83,79,0.08)", transform: "translate(-50%,-50%)" }} />
          </>
        )}
        <div style={{
          width: 280, height: 280, borderRadius: "50%", background: micBg,
          display: "flex", alignItems: "center", justifyContent: "center",
          transform: `scale(${pulse})`, transition: "background 0.2s",
          boxShadow: phase === "recording" ? "0 20px 60px rgba(217,83,79,0.4)" : "0 12px 40px rgba(232,197,137,0.5)",
        }}>
          {phase === "thinking" ? (
            <div style={{ width: 60, height: 60, border: `6px solid ${COLORS.ink}`, borderTopColor: "transparent", borderRadius: "50%", animation: "none", transform: `rotate(${frame * 12}deg)` }} />
          ) : (
            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" stroke={micColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/>
              <line x1="8" y1="23" x2="16" y2="23"/>
            </svg>
          )}
        </div>
      </div>

      <p style={{ textAlign: "center", marginTop: 50, fontSize: 30, color: COLORS.muted, minHeight: 80, padding: "0 40px", lineHeight: 1.3 }}>
        {phase === "idle" && "Tryk og sig fx: møde med Hansen i Randers"}
        {phase === "recording" && (transcript || "Lytter…")}
        {phase === "thinking" && "Et øjeblik — tænker…"}
      </p>

      <p style={{ fontSize: 22, color: COLORS.muted, letterSpacing: 4, fontWeight: 500, marginTop: 60 }}>KØREBOG · NØGLETAL</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 16 }}>
        <StatCard label="KM DENNE MÅNED" value={`${monthKm.toFixed(0)},0 km`} />
        <StatCard label="BELØB DENNE MÅNED" value={`${monthBel.toLocaleString("da-DK")} kr.`} />
        <StatCard label="KM ÅR TIL DATO" value="1.017 km" />
        <StatCard label="BELØB ÅR TIL DATO" value="3.876 kr." />
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`, borderRadius: 24, padding: "26px 28px" }}>
    <p style={{ fontSize: 18, color: COLORS.muted, letterSpacing: 1.5, fontWeight: 500, margin: 0 }}>{label}</p>
    <p style={{ fontSize: 42, fontWeight: 700, color: COLORS.ink, margin: "10px 0 0", letterSpacing: -0.5 }}>{value}</p>
  </div>
);

const ConfirmCard: React.FC<{ progress: number }> = ({ progress }) => {
  const y = interpolate(progress, [0, 1], [100, 0]);
  const opacity = interpolate(progress, [0, 0.3], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{
      position: "absolute", left: 40, right: 40, bottom: 60,
      background: COLORS.card, borderRadius: 40, padding: "44px 44px 50px",
      transform: `translateY(${y}%)`, opacity,
      boxShadow: "0 -20px 80px rgba(40,30,15,0.15)", border: `1px solid ${COLORS.cardBorder}`,
      fontFamily,
    }}>
      <div style={{ width: 80, height: 6, borderRadius: 999, background: "#E8E2D5", margin: "0 auto 28px" }} />
      <h3 style={{ fontSize: 44, fontWeight: 700, color: COLORS.ink, margin: 0, letterSpacing: -0.5 }}>Tjek lige inden vi gemmer</h3>
      <p style={{ fontSize: 24, color: COLORS.muted, marginTop: 10 }}>Du kan rette alt nedenfor.</p>


      <Row label="FORMÅL" value="Møde med Line Jensen" />
      <Row label="KUNDE" value="Spar Nord" />
      <Row label="TIL" value="Spar Nord, Østervold 18, 8900 Randers" />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 22 }}>
        <Big label="KM" value="84,2" />
        <Big label="BELØB" value="321 kr" />
      </div>

      <div style={{
        marginTop: 28, height: 84, borderRadius: 999, background: COLORS.ink,
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "#fff", fontSize: 28, fontWeight: 600,
      }}>
        Gem
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={{ marginTop: 18 }}>
    <p style={{ fontSize: 18, color: COLORS.muted, letterSpacing: 1.5, fontWeight: 500, margin: 0 }}>{label}</p>
    <div style={{ background: "#F4F1EC", borderRadius: 14, padding: "16px 22px", marginTop: 6, fontSize: 26, color: COLORS.ink, fontWeight: 500 }}>{value}</div>
  </div>
);

const Big: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <p style={{ fontSize: 18, color: COLORS.muted, letterSpacing: 1.5, fontWeight: 500, margin: 0 }}>{label}</p>
    <div style={{ background: "#F4F1EC", borderRadius: 14, padding: "20px 22px", marginTop: 6, fontSize: 44, color: COLORS.ink, fontWeight: 700 }}>{value}</div>
  </div>
);

const Toast: React.FC<{ progress: number }> = ({ progress }) => {
  const y = interpolate(progress, [0, 0.4, 1], [-100, 0, 0]);
  const opacity = interpolate(progress, [0, 0.3, 0.85, 1], [0, 1, 1, 0]);
  return (
    <div style={{
      position: "absolute", top: 80, left: "50%", transform: `translate(-50%, ${y}px)`,
      opacity, background: "#1A1710", color: "#fff", borderRadius: 20,
      padding: "22px 32px", fontSize: 26, fontFamily, fontWeight: 500,
      boxShadow: "0 20px 60px rgba(0,0,0,0.3)", display: "flex", alignItems: "center", gap: 14,
    }}>
      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#7CB97A", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      Klar — gemt. 84,2 km · 321 kr
    </div>
  );
};

const Tap: React.FC<{ x: number; y: number; progress: number }> = ({ x, y, progress }) => {
  const scale = interpolate(progress, [0, 0.5, 1], [0, 2.5, 3.5]);
  const opacity = interpolate(progress, [0, 0.2, 1], [0, 0.7, 0]);
  return (
    <div style={{
      position: "absolute", left: x, top: y, width: 80, height: 80,
      borderRadius: "50%", border: "4px solid #1A1710",
      transform: `translate(-50%,-50%) scale(${scale})`, opacity, pointerEvents: "none",
    }} />
  );
};

export const MainVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phases (fps=30, total 480 = 16s):
  // 0-40     idle
  // 40-55    tap
  // 55-230   recording
  // 230-260  thinking (kortere)
  // 260-440  confirm sheet
  // 440-480  gemmer + toast

  let phase: "idle" | "recording" | "thinking" = "idle";
  let transcript = "";
  const fullTranscript = "Møde med Line Jensen hos Spar Nord i Randers";
  if (frame >= 55 && frame < 230) {
    phase = "recording";
    const chars = Math.min(fullTranscript.length, Math.floor((frame - 65) / 2.4));
    transcript = fullTranscript.slice(0, Math.max(0, chars));
  } else if (frame >= 230 && frame < 260) {
    phase = "thinking";
  }

  const saved = frame >= 440;
  const monthKm = saved ? 396.2 : 312;
  const monthBel = saved ? 1509 : 1188;

  const sheetProgress = frame >= 260 && frame < 440
    ? spring({ frame: frame - 260, fps, config: { damping: 18, stiffness: 140 } })
    : frame >= 440
      ? interpolate(frame, [440, 465], [1, 1.4], { extrapolateRight: "clamp" })
      : 0;

  const sheetVisible = frame >= 260 && frame < 465;

  const tapProgress = frame >= 40 && frame < 56 ? (frame - 40) / 16 : -1;

  const toastProgress = saved ? interpolate(frame, [440, 480], [0, 1]) : -1;

  return (
    <AbsoluteFill style={{ background: "#faf9f6", fontFamily }}>
      <PhoneFrame>
        <HomeUI phase={phase} transcript={transcript} monthKm={monthKm} monthBel={monthBel} />
        {sheetVisible && (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", inset: 0, background: "rgba(20,15,8,0.35)", opacity: interpolate(sheetProgress, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }) }} />
            <ConfirmCard progress={sheetProgress < 1 ? sheetProgress : 2 - sheetProgress} />
          </div>
        )}
        {toastProgress >= 0 && <Toast progress={toastProgress} />}
        {tapProgress >= 0 && <Tap x={380} y={650} progress={tapProgress} />}
      </PhoneFrame>
    </AbsoluteFill>
  );
};
