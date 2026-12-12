"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FANFICTION_NOTICE, type CampaignType, type RulesStyle } from "@/lib/campaign-style";

export function CampaignStyleFields({
  campaignType,
  setCampaignType,
  universe,
  setUniverse,
  rulesStyle,
  setRulesStyle,
  rulesCustom,
  setRulesCustom,
}: {
  campaignType: CampaignType;
  setCampaignType: (value: CampaignType) => void;
  universe: string;
  setUniverse: (value: string) => void;
  rulesStyle: RulesStyle;
  setRulesStyle: (value: RulesStyle) => void;
  rulesCustom: string;
  setRulesCustom: (value: string) => void;
}) {
  return (
    <>
      <label className="field">
        <span>Campaign type</span>
        <select value={campaignType} onChange={(event) => setCampaignType(event.target.value as CampaignType)}>
          <option value="dote">Dragons of the Elements</option>
          <option value="unlimited">Dragons of the Elements Unlimited</option>
        </select>
      </label>
      {campaignType === "dote" ? (
        <p className="fine">The canon Tree of the Granted, using the handbook&apos;s chakra and essence magic only.</p>
      ) : (
        <>
          <label className="field">
            <span>Universe / franchise</span>
            <input value={universe} onChange={(event) => setUniverse(event.target.value)} maxLength={80} required placeholder="DC: The Flash, Green Lantern, Marvel, Star Wars" />
          </label>
          <p className="notice">{FANFICTION_NOTICE}</p>
        </>
      )}
      <label className="field">
        <span>Rules style</span>
        <select value={rulesStyle} onChange={(event) => setRulesStyle(event.target.value as RulesStyle)}>
          <option value="dnd">DoTE D&amp;D homebrew</option>
          <option value="narrative">Narrative story engine</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {rulesStyle === "dnd" ? (
        <p className="fine">D&amp;D 5e plus chakra and essence magic: classes, levels, dice, and a character sheet.</p>
      ) : null}
      {rulesStyle === "narrative" ? (
        <p className="fine">Story first. The Game Master may steer your character until you redirect. Dice stay light, and new abilities stay few.</p>
      ) : null}
      {rulesStyle === "custom" ? (
        <label className="field">
          <span>Describe the style</span>
          <input value={rulesCustom} onChange={(event) => setRulesCustom(event.target.value)} maxLength={200} required placeholder="DC homebrew, comic-book tone" />
        </label>
      ) : null}
    </>
  );
}

export function CampaignStyleEditor({
  campaignId,
  initial,
}: {
  campaignId: string;
  initial: { campaignType: CampaignType; universe: string; rulesStyle: RulesStyle; rulesCustom: string };
}) {
  const router = useRouter();
  const [campaignType, setCampaignType] = useState<CampaignType>(initial.campaignType);
  const [universe, setUniverse] = useState(initial.universe);
  const [rulesStyle, setRulesStyle] = useState<RulesStyle>(initial.rulesStyle);
  const [rulesCustom, setRulesCustom] = useState(initial.rulesCustom);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError("");
    const response = await fetch(`/api/campaigns/${campaignId}/style`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignType, universe, rulesStyle, rulesCustom }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The style did not save.");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form className="panel stack" onSubmit={onSubmit}>
      <p className="eyebrow">Type and rules</p>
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
      {error ? <p className="form-error">{error}</p> : null}
      {saved ? <p className="fine">Saved. The Game Master will use this on the next turn.</p> : null}
      <button className="btn btn-ghost" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save type and rules"}
      </button>
    </form>
  );
}
