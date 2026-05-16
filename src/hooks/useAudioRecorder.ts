// Records mic audio + exposes a live input level (0-1) so users can see the mic works.
import { useCallback, useEffect, useRef, useState } from "react";

export function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const mrRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const peakRef = useRef(0);
  const noiseFloorRef = useRef(0.018);
  const calibrationStartedAtRef = useRef(0);

  const pickMime = () => {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/mpeg"];
    for (const m of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(m)) return m;
    }
    return "";
  };

  const cleanup = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mrRef.current = null;
    setLevel(0);
  };

  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    peakRef.current = 0;
    noiseFloorRef.current = 0.018;
    calibrationStartedAtRef.current = performance.now();
    cleanup();

    // Diagnostics
    console.log("[mic] start() called", {
      hasMediaDevices: !!navigator.mediaDevices,
      hasGetUserMedia: !!navigator.mediaDevices?.getUserMedia,
      isSecureContext: window.isSecureContext,
      inIframe: window.self !== window.top,
      protocol: window.location.protocol,
    });

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const inIframe = window.self !== window.top;
      const msg = inIframe
        ? "Mikrofonen er blokeret i preview. Åbn appen i et nyt faneblad for at bruge mikrofonen."
        : "Din browser understøtter ikke mikrofon-optagelse.";
      setError(msg);
      return false;
    }
    if (typeof MediaRecorder === "undefined") {
      setError("Din mobilbrowser understøtter ikke lydoptagelse her. Prøv Safari/Chrome direkte på freerider.nu.");
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error("Ingen mikrofon fundet");
      if (track.muted) console.warn("Audio track is muted by system");
      console.log("[mic] active input:", track.label || "Ukendt mikrofon", track.getSettings?.());

      const mime = pickMime();
      let mr: MediaRecorder;
      try {
        mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      } catch (mediaRecorderError) {
        console.warn("[mic] preferred mime failed; retrying without mime", mediaRecorderError);
        mr = new MediaRecorder(stream);
      }
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.start(250);
      mrRef.current = mr;
      setRecording(true);
      console.log("[mic] recording started, mime:", mr.mimeType || mime || "browser default");

      // Live level meter is helpful UI, but must never block recording.
      try {
        const browserWindow = window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
        const Ctx = browserWindow.AudioContext || browserWindow.webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          if (ctx.state === "suspended") ctx.resume().catch(() => undefined);
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);

          const tick = () => {
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            let instantPeak = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = Math.abs((buf[i] - 128) / 128);
              sum += v * v;
              if (v > instantPeak) instantPeak = v;
            }
            const rms = Math.sqrt(sum / buf.length);
            const rawLevel = Math.min(1, Math.max(rms * 6, instantPeak * 1.15));
            const calibrating = performance.now() - calibrationStartedAtRef.current < 900;

            // Laptop microphones often report a steady noise floor even in silence.
            // Calibrate that away so the UI/silence detector only reacts to speech.
            if (calibrating && rawLevel < 0.16) {
              noiseFloorRef.current = Math.max(noiseFloorRef.current, rawLevel);
            } else if (rawLevel < noiseFloorRef.current * 1.35) {
              noiseFloorRef.current = noiseFloorRef.current * 0.96 + rawLevel * 0.04;
            }

            const threshold = Math.max(0.026, noiseFloorRef.current * 1.75);
            const lvl = rawLevel <= threshold ? 0 : Math.min(1, (rawLevel - threshold) * 8);
            setLevel(lvl);
            if (lvl > peakRef.current) peakRef.current = lvl;
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        }
      } catch (levelError) {
        console.warn("[mic] level meter unavailable; recording continues", levelError);
      }
      return true;
    } catch (e: unknown) {
      const err = e instanceof Error ? e : new Error("Kunne ikke tilgå mikrofonen");
      const name = err.name;
      console.error("[mic] error:", name, err.message, err);
      const inIframe = window.self !== window.top;
      if (name === "NotAllowedError") {
        setError(inIframe
          ? "Mikrofon blokeret i preview. Åbn appen i et nyt faneblad — eller tillad mikrofon i browseren."
          : "Mikrofon blokeret. Tillad mikrofonen i browseren.");
      }
      else if (name === "NotFoundError") setError("Ingen mikrofon fundet.");
      else if (name === "NotReadableError") setError("Mikrofonen er optaget af et andet program.");
      else setError(err.message ?? "Kunne ikke tilgå mikrofonen");
      cleanup();
      setRecording(false);
      return false;
    }
  }, []);

  const stop = useCallback(async (): Promise<{ base64: string; mime: string; peak: number } | null> => {
    const mr = mrRef.current;
    if (!mr) return null;
    return await new Promise((resolve) => {
      mr.onstop = async () => {
        const mime = mr.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const peak = peakRef.current;
        cleanup();
        setRecording(false);
        if (blob.size === 0) { resolve(null); return; }
        const arrBuf = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrBuf);
        let bin = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        resolve({ base64: btoa(bin), mime, peak });
      };
      try { if (mr.state === "recording") mr.requestData(); } catch (requestDataError) { console.warn("[mic] requestData failed", requestDataError); }
      try { if (mr.state !== "inactive") mr.stop(); } catch (stopError) { console.warn("[mic] stop failed", stopError); resolve(null); }
    });
  }, []);

  const getPartialBase64 = useCallback(async (): Promise<{ base64: string; mime: string } | null> => {
    const mr = mrRef.current;
    if (!mr) return null;
    try { if (mr.state === "recording") mr.requestData(); } catch { /* noop */ }
    // small delay so the requestData chunk lands in chunksRef
    await new Promise((r) => setTimeout(r, 60));
    if (chunksRef.current.length === 0) return null;
    const mime = mr.mimeType || "audio/webm";
    const blob = new Blob(chunksRef.current, { type: mime });
    if (blob.size < 1000) return null;
    const arrBuf = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrBuf);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return { base64: btoa(bin), mime };
  }, []);

  const cancel = useCallback(() => {
    try { mrRef.current?.stop(); } catch (stopError) { console.warn("[mic] stop failed", stopError); }
    cleanup();
    chunksRef.current = [];
    setRecording(false);
  }, []);

  useEffect(() => () => cleanup(), []);

  return { recording, level, error, start, stop, cancel, getPartialBase64 };
}
