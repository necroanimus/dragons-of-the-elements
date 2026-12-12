"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ChronicleTools({
  campaignId,
  visibility,
  choices,
  onResolved,
}: {
  campaignId: string;
  visibility: string;
  choices: string[];
  onResolved: (data: {
    messages: { id: string; role: string; content: string; meta: Record<string, unknown>; createdAt: string }[];
    summary: string;
    characterState: { location: string; time: string; hp: string; conditions: string[]; npcs: string[]; threads: string[]; beat: string };
    choices?: string[];
  }) => void;
}) {
  const router = useRouter();
  const [shared, setShared] = useState(visibility !== "private");
  const [guideText, setGuideText] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [error, setError] = useState("");

  async function resolveGuide(content: string) {
    const trimmed = content.trim();
    if (!trimmed || pending) return;
    setPending(true);
    setError("");
    const response = await fetch(`/api/campaigns/${campaignId}/guide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: trimmed }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The guide did not answer.");
      return;
    }
    setGuideText("");
    onResolved(data);
  }

  async function share(next: boolean) {
    setShared(next);
    const response = await fetch(`/api/campaigns/${campaignId}/visibility`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: next ? "public" : "private" }),
    });
    if (!response.ok) setShared(!next);
    else router.refresh();
  }

  async function upload(file: File) {
    setUploadNote("Indexing…");
    const body = new FormData();
    body.set("file", file);
    const response = await fetch(`/api/campaigns/${campaignId}/documents`, { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    setUploadNote(response.ok ? `Indexed ${data.chunks} parts of ${data.name}.` : data.error || "The file was not indexed.");
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <p className="eyebrow">No model required</p>
        <h2>A small guide</h2>
        <p className="fine">
          Three or four ways forward, drawn from this scene and from choices other tales remembered. You can also type your own. The result is generous. You do not lose.
        </p>
        <div className="choice-row">
          {choices.map((choice) => (
            <button key={choice} className="btn btn-ghost" type="button" disabled={pending} onClick={() => void resolveGuide(choice)}>
              {choice}
            </button>
          ))}
        </div>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void resolveGuide(guideText);
          }}
        >
          <label className="field">
            <span>Or type anything</span>
            <input value={guideText} onChange={(event) => setGuideText(event.target.value)} maxLength={2000} placeholder="Build a raft, ask the well, wait" />
          </label>
          <button className="btn btn-primary" type="submit" disabled={pending || !guideText.trim()}>
            {pending ? "Answering…" : "Resolve without a model"}
          </button>
        </form>
        {error ? <p className="form-error">{error}</p> : null}
      </section>
      <section className="panel stack">
        <p className="eyebrow">Library</p>
        <label className="check">
          <input type="checkbox" checked={shared} onChange={(event) => void share(event.target.checked)} />
          <span>Let other chronicles retrieve this tale. The Face shows only public library items.</span>
        </label>
        <label className="field">
          <span>Upload rules or world notes (.txt, .md, .pdf)</span>
          <input
            type="file"
            accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </label>
        {uploadNote ? <p className="fine">{uploadNote}</p> : null}
      </section>
    </div>
  );
}
