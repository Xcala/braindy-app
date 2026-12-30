import { useCallback, useEffect, useRef, useState } from 'react';

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null };

/** Dictation with the browser's own speech recognition (Chrome, Edge, Safari). Nothing is sent to Braindy's server. */
export function useDictation(lang: string, onText: (t: string) => void) {
  const Ctor = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
  const [on, setOn] = useState(false);
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => () => rec.current?.stop(), []);
  const toggle = useCallback(() => {
    if (!Ctor) return;
    if (rec.current) { rec.current.stop(); return; }
    const r = new Ctor();
    r.lang = lang; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current(e.results[i][0].transcript.trim()); };
    r.onend = () => { rec.current = null; setOn(false); };
    rec.current = r; setOn(true); r.start();
  }, [Ctor, lang]);
  return { can: !!Ctor, on, toggle };
}
