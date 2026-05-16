// Web Speech API hook (Danish). Returns transcript + control.
import { useEffect, useRef, useState, useCallback } from "react";

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    SpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function useSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");
  const stopResolverRef = useRef<((text: string) => void) | null>(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(!!SR);
  }, []);

  const start = useCallback((): boolean => {
    setError(null);
    setTranscript("");
    transcriptRef.current = "";
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setError("Stemmegenkendelse understøttes ikke i denne browser."); return false; }
    const rec = new SR();
    rec.lang = "da-DK";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      const text = (finalText + interim).trim();
      transcriptRef.current = text;
      setTranscript(text);
    };
    rec.onerror = (e) => {
      const permissionErrors = ["not-allowed", "service-not-allowed", "audio-capture"];
      setError(
        e.error === "no-speech"
          ? "Jeg hørte ikke noget. Prøv igen."
          : permissionErrors.includes(e.error)
          ? "Mikrofonen kunne ikke startes. Tjek at mikrofon er tilladt i browseren."
          : "Mikrofonfejl: " + e.error,
      );
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      const text = (finalText.trim() || transcriptRef.current).trim();
      transcriptRef.current = text;
      if (text) setTranscript(text);
      stopResolverRef.current?.(text);
      stopResolverRef.current = null;
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
      return true;
    } catch {
      setListening(false);
      setError("Kunne ikke starte mikrofonen. Prøv igen.");
      return false;
    }
  }, []);

  const stop = useCallback((): Promise<string> => {
    const rec = recRef.current;
    if (!rec) return Promise.resolve(transcriptRef.current.trim());
    return new Promise((resolve) => {
      stopResolverRef.current = resolve;
      window.setTimeout(() => {
        if (stopResolverRef.current) {
          stopResolverRef.current(transcriptRef.current.trim());
          stopResolverRef.current = null;
        }
      }, 900);
      try { rec.stop(); } catch { resolve(transcriptRef.current.trim()); }
      setListening(false);
    });
  }, []);

  const reset = useCallback(() => {
    setTranscript("");
    transcriptRef.current = "";
    setError(null);
  }, []);

  return { supported, listening, transcript, error, start, stop, reset };
}
