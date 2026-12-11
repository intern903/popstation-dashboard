"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Voice enabler. Uses the browser's Web Speech API (no deps). Speaks a greeting
 * and listens for a command; hands the transcript back. Degrades gracefully:
 * if speech recognition isn't available it still speaks and shows a note.
 */
export function VoiceButton({
  greeting,
  onTranscript,
  className,
}: {
  greeting: string;
  onTranscript: (text: string) => void;
  className?: string;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [note, setNote] = useState("");
  const recRef = useRef<any>(null);

  useEffect(() => {
    const SR =
      typeof window !== "undefined" &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    setSupported(!!SR);
    return () => {
      try {
        recRef.current?.abort?.();
        window.speechSynthesis?.cancel?.();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const speak = (text: string) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.02;
      u.pitch = 1;
      synth.speak(u);
    } catch {
      /* ignore */
    }
  };

  const start = () => {
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    speak(greeting);
    if (!SR) {
      setSupported(false);
      setNote("Voice replies work here; live mic input isn't supported in this browser.");
      return;
    }
    try {
      const rec = new SR();
      recRef.current = rec;
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = (e: any) => {
        setListening(false);
        if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
          setNote("Microphone permission is blocked — allow it to talk.");
        }
      };
      rec.onresult = (e: any) => {
        const text = e?.results?.[0]?.[0]?.transcript?.trim() || "";
        if (text) onTranscript(text);
      };
      // small delay so the greeting isn't captured
      setTimeout(() => {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }, 650);
    } catch {
      setSupported(false);
    }
  };

  const toggle = () => {
    if (listening) {
      try {
        recRef.current?.stop?.();
      } catch {
        /* ignore */
      }
      setListening(false);
    } else {
      setNote("");
      start();
    }
  };

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Talk to Pop Station"}
        className={cn(
          "group relative inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold",
          listening
            ? "bg-marigold text-ink"
            : "bg-marigold text-ink hover:brightness-105"
        )}
      >
        {listening && (
          <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-marigold/50" />
        )}
        {listening ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : supported ? (
          <Mic className="h-4 w-4" />
        ) : (
          <MicOff className="h-4 w-4" />
        )}
        {listening ? "Listening…" : "Talk to Pop Station"}
      </button>
      {note && <span className="max-w-[220px] text-[11px] text-cream/60">{note}</span>}
    </div>
  );
}
