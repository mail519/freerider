import { useEffect, useRef } from "react";
import { Mic } from "lucide-react";

type Props = {
  open: boolean;
  analyzing: boolean;
  transcript: string;
  level: number;
  onTap: () => void;
};

export default function RecordingOverlay({ open, analyzing, transcript, level, onTap }: Props) {
  // Track which words have already been animated so new words slide in
  const animatedCountRef = useRef(0);

  useEffect(() => {
    if (!open) animatedCountRef.current = 0;
  }, [open]);

  if (!open) return null;

  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const startNew = animatedCountRef.current;
  // Update ref for next render
  animatedCountRef.current = words.length;

  return (
    <div
      onClick={onTap}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-between"
      style={{ background: "#111111", color: "#fff", fontFamily: "Inter, sans-serif", padding: "32px 20px" }}
    >
      <style>{`
        @keyframes recPulse { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.25);opacity:0.55} }
        @keyframes recWordIn { from{opacity:0; transform:translateY(6px)} to{opacity:1; transform:translateY(0)} }
        @keyframes recDots { 0%{opacity:0.2} 50%{opacity:1} 100%{opacity:0.2} }
      `}</style>

      {/* Top: status */}
      <div className="flex items-center gap-2.5 mt-4" style={{ fontSize: 14, fontWeight: 500, letterSpacing: "0.01em" }}>
        <span
          style={{
            width: 10, height: 10, borderRadius: 999,
            background: "#ff3b30", animation: "recPulse 1.4s ease-in-out infinite",
          }}
        />
        <Mic size={16} />
        <span>{analyzing ? "Analyserer…" : "Optager…"}</span>
      </div>

      {!analyzing && (
        <p
          style={{
            position: "absolute",
            top: 64,
            left: 0,
            right: 0,
            textAlign: "center",
            fontSize: 12,
            fontWeight: 400,
            color: "#fff",
            opacity: 0.5,
            letterSpacing: "0.01em",
          }}
        >
          Stopper automatisk når du holder pause · tryk for at stoppe nu
        </p>
      )}

      {/* Center: live transcript */}
      <div
        className="flex-1 flex items-center justify-center w-full"
        style={{ padding: "0 10%" }}
      >
        <p
          style={{
            fontFamily: "Inter, sans-serif",
            fontSize: 18,
            fontWeight: 500,
            lineHeight: 1.6,
            color: "#fff",
            textAlign: "center",
            maxWidth: "80%",
            wordBreak: "break-word",
          }}
        >
          {words.length === 0 ? (
            <span style={{ opacity: 0.45 }}>Tal nu — jeg lytter</span>
          ) : (
            words.map((w, i) => (
              <span
                key={`${i}-${w}`}
                style={{
                  display: "inline-block",
                  marginRight: "0.32em",
                  opacity: i < startNew ? 1 : 0,
                  animation: i < startNew ? undefined : `recWordIn 280ms ease-out forwards`,
                  animationDelay: i < startNew ? undefined : `${(i - startNew) * 60}ms`,
                }}
              >
                {w}
              </span>
            ))
          )}
        </p>
      </div>

      {/* Bottom: waveform or analyzing */}
      <div className="mb-10 h-12 flex items-end justify-center gap-2" style={{ width: 180 }}>
        {analyzing ? (
          <div className="flex items-center gap-1.5" style={{ fontSize: 14, fontWeight: 500 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  width: 6, height: 6, borderRadius: 999, background: "#fff",
                  animation: `recDots 1.1s ease-in-out infinite`,
                  animationDelay: `${i * 160}ms`,
                }}
              />
            ))}
          </div>
        ) : (
          Array.from({ length: 7 }).map((_, i) => {
            const shape = [0.34, 0.58, 0.82, 1, 0.74, 0.52, 0.38][i];
            const activeLevel = Math.min(1, Math.max(0, level));
            const height = 10 + Math.round(activeLevel * 34 * shape);
            const isSilent = activeLevel < 0.03;
            return (
            <span
              key={i}
              style={{
                width: 4,
                height,
                borderRadius: 4,
                background: "#fff",
                opacity: isSilent ? 0.28 : 0.9,
                transition: "height 90ms ease-out, opacity 120ms ease-out",
              }}
            />
          );})
        )}
      </div>
    </div>
  );
}
