"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button, x } from "@/features/admin/x/components/ui";
interface SpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechEvent {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function VoiceBrief({
  onTranscript,
  disabled = false,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const [language, setLanguage] = useState("hi-IN"),
    [listening, setListening] = useState(false),
    [error, setError] = useState(""),
    [interim, setInterim] = useState("");
  const recognition = useRef<Recognition | null>(null),
    callback = useRef(onTranscript);
  useEffect(() => {
    callback.current = onTranscript;
  }, [onTranscript]);
  useEffect(
    () => () => {
      const current = recognition.current;
      if (current) {
        current.onresult = null;
        current.onerror = null;
        current.onend = null;
        current.abort();
      }
    },
    [],
  );
  const start = () => {
    const browser = window as SpeechWindow,
      Constructor =
        browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    setError("");
    if (!Constructor) {
      setError(
        "Voice input is unavailable in this browser. Type your brief below.",
      );
      return;
    }
    const instance = new Constructor();
    recognition.current = instance;
    instance.lang = language;
    instance.continuous = true;
    instance.interimResults = true;
    instance.onresult = (event) => {
      let final = "",
        partial = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        if (result.isFinal) final += result[0].transcript + " ";
        else partial += result[0].transcript;
      }
      if (final.trim()) callback.current(final.trim());
      setInterim(partial);
    };
    instance.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "Microphone permission is needed for voice input."
          : `Voice input stopped: ${event.error}. You can keep typing.`,
      );
      setListening(false);
    };
    instance.onend = () => {
      setListening(false);
      setInterim("");
    };
    try {
      instance.start();
      setListening(true);
    } catch {
      setError("Voice input could not start. Try again or type the brief.");
    }
  };
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Voice language"
          className={`${x.input} !w-auto`}
          disabled={listening || disabled}
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
        >
          <option value="hi-IN">Hindi / Hinglish</option>
          <option value="en-IN">English (India)</option>
        </select>
        <Button
          size="sm"
          icon={listening ? Square : Mic}
          disabled={disabled}
          onClick={() => {
            if (listening) recognition.current?.stop();
            else start();
          }}
        >
          {listening ? "Stop recording" : "Voice brief"}
        </Button>
        <span className="text-[11px] text-[#6B7890]">
          Uses your browser’s speech service. Review the transcript.
        </span>
      </div>
      {listening && (
        <p role="status" className="text-xs text-blue-700">
          Listening… {interim}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
