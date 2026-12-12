"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChronicleTools } from "@/components/ChronicleTools";
import { BrushIcon, CheckIcon, CopyIcon, MicIcon, PasteIcon, SpeakerIcon, StopIcon } from "@/components/Icons";
import { formatWhen } from "@/lib/format";
import { narratePersonally, personalAiEnabled } from "@/lib/personal-ai";
import { getRecognition, startNarration, stopNarration, ttsSupported, type RecognitionLike } from "@/lib/speech";
import type { CharacterState, ClientMessage, DieRoll } from "@/lib/types";

type Scene = {
  file: string;
  source: "pollinations" | "openverse";
  prompt: string;
  attribution?: string;
  license?: string;
  licenseUrl?: string;
  landingUrl?: string;
};

function asScene(meta: Record<string, unknown>): Scene | null {
  const scene = meta.scene as Partial<Scene> | undefined;
  if (!scene || typeof scene !== "object" || typeof scene.file !== "string") return null;
  return scene as Scene;
}

function safeHref(url: string | undefined) {
  return url && /^https?:\/\//.test(url) ? url : undefined;
}

type Tools = {
  campaignId: string;
  ttsOk: boolean;
  speakingId: string | null;
  copiedId: string | null;
  drawing: string | null;
  drawError: { id: string; text: string } | null;
  onSpeak: (message: ClientMessage) => void;
  onCopy: (message: ClientMessage) => void;
  onDraw: (message: ClientMessage) => void;
};

type Voice = { id: string; label: string };
type CharacterChip = { name: string; focus: string; hp: number; maxHp: number; level: number } | null;

function asRolls(meta: Record<string, unknown>): DieRoll[] {
  if (!Array.isArray(meta.rolls)) return [];
  return meta.rolls.filter((roll): roll is DieRoll => Boolean(roll) && typeof roll === "object");
}

export function PlayClient({
  campaignId,
  title,
  eyebrow,
  voice,
  initialMessages,
  initialSummary,
  initialState,
  character,
  initialChoices,
  visibility,
}: {
  campaignId: string;
  title: string;
  eyebrow: string;
  voice: Voice;
  initialMessages: ClientMessage[];
  initialSummary: string;
  initialState: CharacterState;
  character: CharacterChip;
  initialChoices: string[];
  visibility: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [summary, setSummary] = useState(initialSummary);
  const [state, setState] = useState(initialState);
  const [sheet, setSheet] = useState(character);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [choices, setChoices] = useState(initialChoices);
  const [tokens, setTokens] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ttsOk, setTtsOk] = useState(false);
  const [micOk, setMicOk] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  const [autoNarrate, setAutoNarrate] = useState(false);
  const autoRef = useRef(false);
  const recRef = useRef<RecognitionLike | null>(null);
  const [drawing, setDrawing] = useState<string | null>(null);
  const [drawError, setDrawError] = useState<{ id: string; text: string } | null>(null);

  useEffect(() => {
    setTtsOk(ttsSupported());
    setMicOk(getRecognition() !== null);
    try {
      const saved = localStorage.getItem("dote.autoNarrate") === "1";
      setAutoNarrate(saved);
      autoRef.current = saved;
    } catch {
      // Storage can be blocked.
    }
    return () => {
      stopNarration();
      recRef.current?.abort();
    };
  }, []);

  function speakMessage(message: ClientMessage) {
    if (speakingId === message.id) {
      stopNarration();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(message.id);
    startNarration(message.content, () => setSpeakingId((current) => (current === message.id ? null : current)));
  }

  async function copyMessage(message: ClientMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch {
      const area = document.createElement("textarea");
      area.value = message.content;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId((current) => (current === message.id ? null : current)), 2000);
  }

  async function pasteText() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setDraft((current) => `${current}${current && !current.endsWith(" ") ? " " : ""}${text}`.slice(0, 2000));
      setMicNote("");
    } catch {
      setMicNote("Your browser did not allow pasting. Press and hold in the box, then choose Paste.");
    }
  }

  function toggleAutoNarrate() {
    const next = !autoNarrate;
    setAutoNarrate(next);
    autoRef.current = next;
    try {
      localStorage.setItem("dote.autoNarrate", next ? "1" : "0");
    } catch {
      // Storage can be blocked.
    }
    if (!next) {
      stopNarration();
      setSpeakingId(null);
    }
  }

  function toggleMic() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Recognition = getRecognition();
    if (!Recognition) return;
    stopNarration();
    setSpeakingId(null);
    const rec = new Recognition();
    rec.lang = navigator.language?.toLowerCase().startsWith("en") ? navigator.language : "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    const base = draft.trim();
    rec.onresult = (event) => {
      let heard = "";
      for (let index = 0; index < event.results.length; index += 1) heard += event.results[index][0].transcript;
      setDraft(`${base ? `${base} ` : ""}${heard.trim()}`.slice(0, 2000));
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicNote("The microphone is blocked. Allow it in your browser settings, then try again.");
      } else if (event.error === "no-speech") {
        setMicNote("I did not hear anything. Tap Talk and try again.");
      } else if (event.error !== "aborted") {
        setMicNote("Voice typing had a problem. You can still type your action.");
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    setMicNote("");
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setMicNote("Voice typing could not start. You can still type your action.");
    }
  }

  async function drawScene(message: ClientMessage) {
    if (drawing) return;
    setDrawing(message.id);
    setDrawError(null);
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/scene`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: message.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.scene) {
        setDrawError({ id: message.id, text: typeof data.error === "string" ? data.error : "No picture could be made right now." });
      } else {
        setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, meta: { ...item.meta, scene: data.scene } } : item)));
      }
    } catch {
      setDrawError({ id: message.id, text: "The connection dropped. Please try again." });
    } finally {
      setDrawing(null);
    }
  }

  const tools: Tools = {
    campaignId,
    ttsOk,
    speakingId,
    copiedId,
    drawing,
    drawError,
    onSpeak: speakMessage,
    onCopy: copyMessage,
    onDraw: drawScene,
  };

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages, pending]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || pending) return;
    setPending(true);
    setError("");
    let narration: string | undefined;
    let providerLabel: string | undefined;
    if (personalAiEnabled()) {
      try {
        narration = await narratePersonally({
          campaignId,
          scene: `${state.location} ${summary}`.slice(0, 500),
          action: content,
        });
        providerLabel = "Personal · Qwen2.5 0.5B";
      } catch {
        narration = undefined;
      }
    }
    const response = await fetch(`/api/campaigns/${campaignId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, narration, providerLabel }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The scene did not answer.");
      return;
    }
    applyTurn(data);
    setDraft("");
  }

  function applyTurn(data: {
    messages?: ClientMessage[];
    summary?: string;
    characterState?: CharacterState;
    hp?: { current: number; max: number } | null;
    choices?: string[];
    tokenEstimate?: number;
  }) {
    if (data.messages) {
      setMessages((current) => [...current, ...data.messages!]);
      const spoken = [...data.messages].reverse().find((message) => message.role === "assistant");
      if (spoken && autoRef.current && ttsSupported()) speakMessage(spoken);
    }
    if (typeof data.summary === "string") setSummary(data.summary);
    if (data.characterState) setState(data.characterState);
    if (data.hp && sheet) setSheet({ ...sheet, hp: data.hp.current, maxHp: data.hp.max });
    if (data.choices) setChoices(data.choices);
    if (typeof data.tokenEstimate === "number" && data.tokenEstimate > 0) setTokens(data.tokenEstimate);
  }

  return (
    <div className="play-layout" data-testid="play-view">
      <section className="chat">
        <header className="play-head">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <div className="play-meta">
            {sheet ? (
              <Link className="chip" href={`/campaigns/${campaignId}/character`}>
                <strong>{sheet.name}</strong>
                <span>
                  Lv {sheet.level} · HP {sheet.hp}/{sheet.maxHp}
                </span>
                <span>{sheet.focus}</span>
              </Link>
            ) : (
              <Link className="btn btn-ghost" href={`/campaigns/${campaignId}/character`}>
                Name your soul
              </Link>
            )}
          </div>
        </header>
        <p className={voice.id === "mock" ? "voice voice-mock" : "voice"}>
          {voice.id === "mock"
            ? `${voice.label}. Dice are still rolled on the server.`
            : `Answers in order: ${voice.label}. A rate limit or error moves to the next. Dice stay on the server.`}
          {tokens != null ? ` Last memory brief was about ${tokens} tokens.` : ""}
        </p>
        <div className="transcript" aria-live="polite">
          {messages.map((message) => (
            <MessageView key={message.id} message={message} tools={tools} />
          ))}
          {pending ? <p className="pending">The Game Master is listening…</p> : null}
          <div ref={bottom} />
        </div>
        <form className="composer" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="action">
            What you do
          </label>
          <textarea
            id="action"
            data-testid="action-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Attempt anything. Speak, sneak, cast, wait, invent a sutra…"
            maxLength={2000}
            rows={3}
            disabled={pending}
          />
          <div className="tool-row" role="group" aria-label="Voice and text tools">
            {micOk ? (
              <button
                type="button"
                className="tool-btn"
                aria-pressed={listening}
                data-active={listening}
                onClick={toggleMic}
                disabled={pending}
                data-testid="mic-button"
              >
                <MicIcon />
                <span>{listening ? "Listening… tap to stop" : "Talk"}</span>
                {listening ? <span className="rec-dot" aria-hidden="true" /> : null}
              </button>
            ) : null}
            <button type="button" className="tool-btn" onClick={pasteText} disabled={pending} data-testid="paste-button">
              <PasteIcon />
              <span>Paste</span>
            </button>
            {ttsOk ? (
              <button type="button" className="tool-btn" aria-pressed={autoNarrate} data-active={autoNarrate} onClick={toggleAutoNarrate} data-testid="auto-narrate">
                <SpeakerIcon />
                <span>Auto-narrate: {autoNarrate ? "On" : "Off"}</span>
              </button>
            ) : null}
          </div>
          {listening ? (
            <p className="rec-banner" role="status">
              <span className="rec-dot" aria-hidden="true" /> Recording. Speak your action now.
            </p>
          ) : null}
          {micOk === false ? (
            <p className="fine">Voice typing is not available in this browser (Chrome, Edge, and Safari have it). You can still type.</p>
          ) : null}
          {micNote ? (
            <p className="fine" role="status">
              {micNote}
            </p>
          ) : null}
          <div className="composer-row">
            {error ? <p className="form-error">{error}</p> : <p className="fine">No menu. No game over.</p>}
            <button className="btn btn-primary" type="submit" data-testid="send-action" disabled={pending || !draft.trim()}>
              {pending ? "Listening…" : "Act"}
            </button>
          </div>
        </form>
      </section>
      <aside className="memory">
        <p className="eyebrow">Chronicle memory</p>
        <p className="memory-place">{state.location || "The place is still forming"}</p>
        {state.time ? <p className="memory-time">{state.time}</p> : null}
        {state.beat ? <p className="memory-beat">{state.beat}</p> : null}
        <details>
          <summary>Threads, souls, and summary</summary>
          <h3>Threads</h3>
          {state.threads.length ? (
            <ul>
              {state.threads.map((thread) => (
                <li key={thread}>{thread}</li>
              ))}
            </ul>
          ) : (
            <p className="fine">None gathered yet.</p>
          )}
          <h3>Present</h3>
          <p className="fine">{state.npcs.length ? state.npcs.join(", ") : "No one named yet."}</p>
          <h3>Conditions</h3>
          <p className="fine">{state.conditions.length ? state.conditions.join(", ") : "None."}</p>
          {state.hp ? (
            <>
              <h3>Sheet note</h3>
              <p className="fine">{state.hp}</p>
            </>
          ) : null}
          <h3>Rolling summary</h3>
          <pre className="summary">{summary || "The first beat has not been folded in yet."}</pre>
        </details>
        <ChronicleTools
          campaignId={campaignId}
          visibility={visibility}
          choices={choices}
          onResolved={(data) => applyTurn(data)}
        />
      </aside>
    </div>
  );
}

function MessageView({ message, tools }: { message: ClientMessage; tools: Tools }) {
  if (message.role === "dice") {
    const rolls = asRolls(message.meta);
    return (
      <div className="dice-row">
        {rolls.map((roll, index) => (
          <article key={`${message.id}-${index}`} className={`die die-${roll.outcome}`}>
            <span className="die-face">{roll.kept}</span>
            <span className="die-label">{roll.label}</span>
            <span className="die-math">
              {roll.rolls.join(" / ")} {roll.modifier >= 0 ? `+${roll.modifier}` : roll.modifier} = {roll.total}
              {roll.dc != null ? ` vs DC ${roll.dc}` : ""}
            </span>
            <span className="die-outcome">
              {roll.outcome}
              {roll.mode !== "normal" ? ` · ${roll.mode}` : ""}
            </span>
          </article>
        ))}
      </div>
    );
  }
  if (message.role === "system") {
    return <p className="system-line">{message.content}</p>;
  }
  if (message.role === "user") {
    const name = typeof message.meta.characterName === "string" ? message.meta.characterName : "You";
    return (
      <article className="bubble bubble-player">
        <header>
          <span>{name}</span>
          <time>{formatWhen(message.createdAt)} UTC</time>
        </header>
        <p>{message.content}</p>
      </article>
    );
  }
  const mock = message.meta.providerId === "mock";
  const label = typeof message.meta.providerLabel === "string" ? message.meta.providerLabel : "Game Master";
  return (
    <article className={mock ? "bubble bubble-gm is-mock" : "bubble bubble-gm"}>
      <header>
        <span>{label}</span>
        <time>{formatWhen(message.createdAt)} UTC</time>
      </header>
      {mock ? <p className="mock-flag">Mock Game Master — local stand-in</p> : null}
      <div className="story">{message.content}</div>
      <GmTools message={message} tools={tools} />
    </article>
  );
}

function GmTools({ message, tools }: { message: ClientMessage; tools: Tools }) {
  const speaking = tools.speakingId === message.id;
  const copied = tools.copiedId === message.id;
  const scene = asScene(message.meta);
  const busyHere = tools.drawing === message.id;
  const error = tools.drawError?.id === message.id ? tools.drawError.text : "";
  return (
    <>
      <div className="msg-tools" role="group" aria-label="Reply tools">
        {tools.ttsOk ? (
          <button type="button" className="tool-btn" aria-pressed={speaking} data-active={speaking} onClick={() => tools.onSpeak(message)} data-testid="speak-button">
            {speaking ? <StopIcon /> : <SpeakerIcon />}
            <span>{speaking ? "Stop" : "Listen"}</span>
          </button>
        ) : null}
        <button type="button" className="tool-btn" onClick={() => tools.onCopy(message)} data-testid="copy-button">
          {copied ? <CheckIcon /> : <CopyIcon />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
        {scene ? null : (
          <button type="button" className="tool-btn" disabled={tools.drawing !== null} onClick={() => tools.onDraw(message)} data-testid="draw-button">
            <BrushIcon />
            <span>{busyHere ? "Drawing…" : "Draw this scene"}</span>
          </button>
        )}
      </div>
      {busyHere ? (
        <p className="scene-wait" role="status">
          <span className="spinner" aria-hidden="true" /> Painting the scene. This can take up to a minute.
        </p>
      ) : null}
      {error ? <p className="form-error">{error}</p> : null}
      {scene ? (
        <figure className="scene" data-testid="scene-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/campaigns/${tools.campaignId}/scene/${message.id}`} alt={`Scene art: ${scene.prompt}`} width={768} height={512} loading="lazy" />
          <figcaption>
            {scene.source === "pollinations" ? (
              <>AI picture made with Pollinations from: {scene.prompt}</>
            ) : (
              <>
                Free-licensed picture. {scene.attribution}
                {scene.license ? ` · License: ${scene.license}` : ""}{" "}
                {safeHref(scene.landingUrl) ? (
                  <a href={safeHref(scene.landingUrl)} target="_blank" rel="noopener noreferrer">
                    Source
                  </a>
                ) : null}{" "}
                {safeHref(scene.licenseUrl) ? (
                  <a href={safeHref(scene.licenseUrl)} target="_blank" rel="noopener noreferrer">
                    License
                  </a>
                ) : null}
              </>
            )}
          </figcaption>
        </figure>
      ) : null}
    </>
  );
}
