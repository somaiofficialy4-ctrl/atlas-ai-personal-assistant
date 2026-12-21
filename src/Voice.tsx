import { useEffect, useRef, useState } from "react";
import type { State, Value } from "./bridge";
import type { Command } from "./contracts";
export type Call = (cmd: Command) => Promise<Value>;
export function Voice({
  state,
  call,
  draft,
  chat,
}: {
  state: State;
  call: Call;
  draft: string;
  chat: (s: string) => void;
}) {
  const { voice: v, prefs } = state;
  const [text, setText] = useState(draft),
    [audio, setAudio] = useState(""),
    [recording, setRecording] = useState(false),
    [pcm, setPcm] = useState<Uint8Array>(),
    [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const expiry = useRef<number | undefined>(undefined);
  const generation = useRef(0),
    released = useRef(true);
  const recorder = useRef<MediaRecorder | null>(null),
    player = useRef<HTMLAudioElement>(null),
    live = useRef(true);
  useEffect(
    () => () => {
      window.clearTimeout(expiry.current);
      live.current = false;
      generation.current++;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => () => URL.revokeObjectURL(audio), [audio]);
  useEffect(() => {
    const cancel = () => {
      window.clearTimeout(expiry.current);
      generation.current++;
      released.current = true;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      player.current?.pause();
      setAudio("");
      setPcm(undefined);
      setReady(false);
      setRecording(false);
      setOpening(false);
    };
    window.addEventListener("atlas-stop", cancel);
    return () => window.removeEventListener("atlas-stop", cancel);
  }, []);
  async function prepare() {
    if (opening || ready) return;
    const token = ++generation.current;
    recorder.current = null;
    setOpening(true);
    setPcm(undefined);
    setAudio("");
    setError("");
    try {
      if (!(await permission()) || generation.current !== token) return;
      let stream: MediaStream | undefined;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!live.current || token !== generation.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const r = (recorder.current = new MediaRecorder(stream));
        const parts: Blob[] = [];
        r.ondataavailable = (e) => parts.push(e.data);
        r.onstop = async () => {
          r.stream.getTracks().forEach((t) => t.stop());
          if (!live.current || recorder.current !== r) return;
          setReady(false);
          setRecording(false);
          setPcm(undefined);
          setAudio("");
          const blob = new Blob(parts, { type: r.mimeType });
          setAudio(URL.createObjectURL(blob));
          try {
            const context = new OfflineAudioContext(1, 1, 16000);
            const data = await context.decodeAudioData(
              await blob.arrayBuffer(),
            );
            const samples = Int16Array.from(
              data.getChannelData(0).subarray(0, 960000),
              (n) => Math.max(-1, Math.min(1, n)) * 32767,
            );
            if (live.current && recorder.current === r)
              setPcm(new Uint8Array(samples.buffer));
          } catch {
            if (live.current && recorder.current === r)
              setError("Recording too short or unsupported. Try again.");
          }
        };
        r.stream.getAudioTracks().forEach((t) => (t.enabled = false));
        released.current = false;
        setReady(true);
        window.clearTimeout(expiry.current);
        expiry.current = window.setTimeout(() => {
          if (recorder.current === r) {
            released.current = true;
            if (r.state === "recording") r.stop();
            else {
              r.stream.getTracks().forEach((t) => t.stop());
              setReady(false);
            }
          }
        }, 60000);
      } catch {
        stream?.getTracks().forEach((t) => t.stop());
        setError("Microphone unavailable or denied.");
      }
    } finally {
      if (token === generation.current) setOpening(false);
    }
  }
  async function permission() {
    const reply = await window.assistant.call({ op: "microphone" });
    setError(reply.ok ? "" : reply.error);
    return reply.ok && live.current;
  }
  function begin() {
    const r = recorder.current;
    if (
      ready &&
      !released.current &&
      r?.state === "inactive" &&
      r.stream.active
    ) {
      setPcm(undefined);
      setAudio("");
      setError("");
      r.stream.getAudioTracks().forEach((t) => (t.enabled = true));
      try {
        r.start();
      } catch {
        released.current = true;
        r.stream.getTracks().forEach((t) => t.stop());
        setReady(false);
        setError("Recording failed");
        return;
      }
      setRecording(true);
    }
  }
  function stop() {
    if (recorder.current?.state === "recording") {
      released.current = true;
      recorder.current.stop();
    }
  }
  return (
    <>
      <section>
        <h2>Local voice</h2>
        <label>
          Language shared with chat
          <select
            disabled={ready}
            value={prefs.language}
            onChange={(e) =>
              call({
                op: "profile",
                value: {
                  ...prefs,
                  language: e.target.value as typeof prefs.language,
                },
              })
            }
          >
            <option>English</option>
            <option>Somali</option>
          </select>
        </label>
        <p>
          Speech output ·{" "}
          {v.synthesis ? "eSpeak NG detected" : "No matching eSpeak NG voice"}
        </p>
        <p>
          Transcription ·{" "}
          {v.recognition
            ? "Vosk files detected"
            : !v.vosk
              ? "Python Vosk missing"
              : "Model missing"}
          <br />
          <small>Expected model at {v.model}</small>
        </p>
        {!ready ? (
          <button disabled={opening} onClick={prepare}>
            Enable microphone once
          </button>
        ) : (
          <button
            className="accent"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              begin();
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
            onKeyDown={(e) => {
              if (e.key === " ") begin();
            }}
            onKeyUp={stop}
            onBlur={stop}
          >
            {recording
              ? "● Recording · release to stop"
              : "Hold to talk · microphone ready"}
          </button>
        )}
        {ready && !recording && (
          <button
            onClick={() => {
              recorder.current?.stream.getTracks().forEach((t) => t.stop());
              released.current = true;
              recorder.current = null;
              setReady(false);
            }}
          >
            Release microphone
          </button>
        )}
        <button
          disabled={!v.recognition || !pcm || recording || opening || ready}
          onClick={async () => {
            if (pcm) {
              const token = ++generation.current;
              const t = await call({
                op: "listen",
                audio: new Uint8Array(pcm),
              });
              if (
                live.current &&
                generation.current === token &&
                typeof t === "string"
              )
                setText(t);
            }
          }}
        >
          Transcribe
        </button>
        <p>{error}</p>
        <textarea
          placeholder="Enter text to hear it, or review a transcript"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          disabled={
            opening ||
            ready ||
            recording ||
            !text.trim() ||
            !v.synthesis ||
            text.length > 1500
          }
          onClick={async () => {
            const token = ++generation.current;
            const wav = await call({ op: "speak", text });
            if (
              token === generation.current &&
              live.current &&
              wav instanceof Uint8Array
            )
              setAudio(
                URL.createObjectURL(
                  new Blob([new Uint8Array(wav)], { type: "audio/wav" }),
                ),
              );
          }}
        >
          Synthesize · max 1500
        </button>
        <button disabled={!text.trim()} onClick={() => chat(text)}>
          Use as draft
        </button>
        {audio && (
          <div className="row">
            <audio ref={player} controls src={audio} />
            <button
              onClick={() => {
                player.current?.pause();
                if (player.current) player.current.currentTime = 0;
              }}
            >
              Stop
            </button>
            <button
              onClick={() => {
                generation.current++;
                window.clearTimeout(expiry.current);
                released.current = true;
                recorder.current?.stream.getTracks().forEach(
                  (t) => t.stop(),
                );
                recorder.current = null;
                player.current?.pause();
                setReady(false);
                setRecording(false);
                setOpening(false);
                setAudio("");
                setPcm(undefined);
              }}
            >
              Discard
            </button>
          </div>
        )}
      </section>
    </>
  );
}
