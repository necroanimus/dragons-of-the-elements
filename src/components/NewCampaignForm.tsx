"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampaignStyleFields } from "@/components/CampaignStyleForm";
import type { CampaignType, RulesStyle } from "@/lib/campaign-style";

const TONES = [
  "Earnest wonder",
  "Quiet and uncanny",
  "Operatic and sincere",
  "Playful, still dangerous",
  "Severe, but merciful",
];

export function NewCampaignForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [campaignType, setCampaignType] = useState<CampaignType>("dote");
  const [universe, setUniverse] = useState("");
  const [rulesStyle, setRulesStyle] = useState<RulesStyle>("dnd");
  const [rulesCustom, setRulesCustom] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: String(form.get("title") || ""),
        setting: String(form.get("setting") || ""),
        premise: String(form.get("premise") || ""),
        tone: String(form.get("tone") || ""),
        gmInstruction: String(form.get("gmInstruction") || ""),
        visibility,
        campaignType,
        universe,
        rulesStyle,
        rulesCustom,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.campaign?.id) {
      setPending(false);
      setError(typeof data.error === "string" ? data.error : "The chronicle did not open.");
      return;
    }
    router.push(`/campaigns/${data.campaign.id}`);
    router.refresh();
  }

  return (
    <form className="panel stack" onSubmit={onSubmit}>
      <p className="eyebrow">A chronicle of your own</p>
      <h1>Open a campaign</h1>
      <p className="lede">
        Title, setting, premise, and tone become the Game Master’s persona for this tale. An optional instruction can steer the voice. It cannot make your character permanently die, and it cannot turn the scene into a menu of choices.
      </p>
      <CampaignStyleFields
        campaignType={campaignType}
        setCampaignType={setCampaignType}
        universe={universe}
        setUniverse={setUniverse}
        rulesStyle={rulesStyle}
        setRulesStyle={setRulesStyle}
        rulesCustom={rulesCustom}
        setRulesCustom={setRulesCustom}
      />
      <label className="field">
        <span>Title</span>
        <input name="title" required maxLength={80} placeholder="The Lantern Market" />
      </label>
      <label className="field">
        <span>Setting</span>
        <textarea name="setting" required maxLength={2000} placeholder="Where is this, on the Tree of the Granted? A realm, a town, a room, a war." />
      </label>
      <label className="field">
        <span>Premise</span>
        <textarea name="premise" required maxLength={4000} placeholder="What has already begun, and what is the player walking into?" />
      </label>
      <label className="field">
        <span>Tone</span>
        <input name="tone" required maxLength={300} list="tones" placeholder="Earnest wonder" />
        <datalist id="tones">
          {TONES.map((tone) => (
            <option key={tone} value={tone} />
          ))}
        </datalist>
      </label>
      <label className="field">
        <span>GM instruction, optional</span>
        <textarea
          name="gmInstruction"
          maxLength={2000}
          placeholder="A lesson to embody, a character to keep in play, a boundary for the tone."
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={visibility === "public"}
          onChange={(event) => setVisibility(event.target.checked ? "public" : "private")}
        />
        <span>Let other players begin their own telling from this premise. Your messages stay private.</span>
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "The Gift is listening…" : "Open the chronicle"}
      </button>
    </form>
  );
}
