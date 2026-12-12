"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChronicleTools } from "@/components/ChronicleTools";
import { formatWhen } from "@/lib/format";
import { narratePersonally, personalAiEnabled } from "@/lib/personal-ai";
import type { CharacterState, ClientMessage, DieRoll } from "@/lib/types";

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
    if (data.messages) setMessages((current) => [...current, ...data.messages!]);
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
            <MessageView key={message.id} message={message} />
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

function MessageView({ message }: { message: ClientMessage }) {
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
    </article>
  );
}
