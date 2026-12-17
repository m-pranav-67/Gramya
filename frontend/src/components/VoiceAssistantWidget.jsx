import { useEffect, useRef, useState } from "react";
import { Check, Mic, MicOff, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { v1Api } from "../api/v1Client";
import { useToast } from "./Toast";

const LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "ta-IN", label: "தமிழ் (Tamil)" },
  { code: "ml-IN", label: "മലയാളം (Malayalam)" },
  { code: "te-IN", label: "తెలుగు (Telugu)" },
  { code: "kn-IN", label: "ಕನ್ನಡ (Kannada)" },
];

export default function VoiceAssistantWidget({ onActionComplete }) {
  const toast = useToast();
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem("gramya.voiceLang") || "ta-IN";
    } catch {
      return "ta-IN";
    }
  });
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [inputText, setInputText] = useState("");
  const [history, setHistory] = useState([]);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const audioRef = useRef(null);
  const ttsCacheRef = useRef(new Map());

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => () => stopSpeaking(), []);

  const speak = async (text, lang, force = false) => {
    if (!text || (muted && !force)) return;
    stopSpeaking();
    setSpeaking(true);
    const cacheKey = `${lang}:${text}`;
    try {
      let tts = ttsCacheRef.current.get(cacheKey);
      if (!tts) {
        tts = await v1Api.synthesizeVoiceTts({ text, language: lang });
        if (tts?.audioBase64) {
          ttsCacheRef.current.set(cacheKey, tts);
        }
      }
      if (tts?.audioBase64) {
        const audio = new Audio(`data:${tts.mimeType || "audio/wav"};base64,${tts.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          setSpeaking(false);
        };
        audio.onerror = () => {
          audioRef.current = null;
          setSpeaking(false);
        };
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser speechSynthesis
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeaking(false);
    }
  };

  const sendQuery = async (transcript, confirmationToken) => {
    if (!transcript && !confirmationToken) return;
    if (transcript) {
      setHistory((prev) => [...prev, { role: "user", text: transcript }]);
    }
    setProcessing(true);
    try {
      const res = await v1Api.queryVoiceAgent({
        transcript,
        language,
        confirmationToken,
      });
      if (res?.status === "CONFIRMATION_REQUIRED") {
        setPendingConfirm({ token: res.confirmationToken, summary: res.reply });
      } else {
        setPendingConfirm(null);
      }
      const replyText = res?.reply || "Done.";
      setHistory((prev) => [...prev, { role: "assistant", text: replyText, status: res?.status }]);
      speak(replyText, language);
      if (res?.status === "EXECUTED" && onActionComplete) {
        onActionComplete();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Voice assistant error.";
      setHistory((prev) => [...prev, { role: "assistant", text: msg, status: "ERROR" }]);
      toast(msg, "error");
    } finally {
      setProcessing(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const startListening = async () => {
    if (listening) {
      stopRecording();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast("Microphone recording is unavailable in this browser — use the text box below.", "error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        setListening(false);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size === 0) return;
        setProcessing(true);
        try {
          const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || "").split(",")[1] || "");
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await v1Api.queryVoiceAudio({
            audioBase64: base64,
            mimeType: blob.type || "audio/webm",
            language,
          });
          if (res?.transcript) {
            setHistory((prev) => [...prev, { role: "user", text: res.transcript }]);
          }
          const replyText = res?.reply || "Done.";
          setHistory((prev) => [...prev, { role: "assistant", text: replyText, status: res?.status }]);
          speak(replyText, res?.detectedLanguage || language);
          if (res?.status === "EXECUTED" && onActionComplete) {
            onActionComplete();
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Voice transcription failed.";
          setHistory((prev) => [...prev, { role: "assistant", text: msg, status: "ERROR" }]);
          toast(msg, "error");
        } finally {
          setProcessing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);
    } catch {
      toast("Microphone permission denied — use the text box below.", "error");
    }
  };

  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div>
          <span className="artisan-overline">SARVAM MULTILINGUAL VOICE ASSISTANT</span>
          <h3 style={{ margin: "2px 0 0" }}>Speak or type in your language</h3>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => {
              if (!muted) stopSpeaking();
              setMuted((m) => !m);
            }}
            aria-label={muted ? "Unmute voice responses" : "Mute voice responses"}
            title={muted ? "Unmute voice responses" : "Mute voice responses"}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {muted ? "Muted" : "Audio On"}
          </button>
          <select
            aria-label="Preferred voice language"
          value={language}
            onChange={(e) => {
              const next = e.target.value;
              setLanguage(next);
              try { localStorage.setItem("gramya.voiceLang", next); } catch {}
              v1Api.updateVoiceLanguage(next).catch(() => {});
            }}
          style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #d5ddd2" }}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className="button button-primary"
          onClick={startListening}
          disabled={processing}
          style={{ minHeight: 44, padding: "0 18px", fontSize: 14 }}
        >
          {listening ? <MicOff size={18} /> : <Mic size={18} />}
          {listening ? "Stop & Send" : processing ? "Processing..." : "Tap to Speak"}
        </button>
        {speaking && (
          <button
            type="button"
            className="button button-secondary"
            onClick={stopSpeaking}
            style={{ minHeight: 44, padding: "0 14px", fontSize: 13 }}
          >
            <Square size={14} /> Stop Speaking
          </button>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!inputText.trim() || processing) return;
            const q = inputText.trim();
            setInputText("");
            sendQuery(q);
          }}
          style={{ display: "flex", flex: 1, minWidth: 220, gap: 8 }}
        >
          <input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Or type: 'Mark my attendance', 'Show my tasks', 'My earnings'..."
            aria-label="Voice assistant text fallback"
            style={{ flex: 1, padding: "8px 12px", borderRadius: 6, border: "1px solid #d5ddd2" }}
          />
          <button type="submit" className="button button-secondary" disabled={!inputText.trim() || processing}>
            <Send size={15} /> Send
          </button>
        </form>
      </div>

      {pendingConfirm && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: "#fef8ec", border: "1px solid #f0d7a7", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span>{pendingConfirm.summary}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="button button-primary button-small" onClick={() => sendQuery(null, pendingConfirm.token)}>
              <Check size={14} /> Confirm
            </button>
            <button type="button" className="button button-secondary button-small" onClick={() => setPendingConfirm(null)}>
              <X size={14} /> Cancel
            </button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6, maxHeight: 180, overflowY: "auto" }}>
          {history.slice(-6).map((item, idx) => (
            <div key={idx} style={{ fontSize: 13, padding: "6px 10px", borderRadius: 6, background: item.role === "user" ? "#eef3ec" : "#f7f7f4", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {item.role === "assistant" && <Volume2 size={14} />}
                <strong>{item.role === "user" ? "You:" : "Gramya:"}</strong>
                <span>{item.text}</span>
              </span>
              {item.role === "assistant" && (
                <button
                  type="button"
                  className="icon-button"
                  title="Replay"
                  aria-label="Replay response"
                  onClick={() => speak(item.text, language, true)}
                >
                  <RotateCcw size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
