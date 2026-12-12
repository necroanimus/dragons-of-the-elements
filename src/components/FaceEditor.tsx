"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function FaceEditor({ displayName, bio }: { displayName: string; bio: string }) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [oath, setOath] = useState(bio);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError("");
    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name, bio: oath }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The face did not change.");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={40} />
      </label>
      <label className="field">
        <span>Oath, or a line about you</span>
        <textarea value={oath} onChange={(event) => setOath(event.target.value)} maxLength={280} placeholder="A sentence the Tree can keep." />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      {saved ? <p className="fine">Saved.</p> : null}
      <button className="btn btn-ghost" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Update face"}
      </button>
    </form>
  );
}
