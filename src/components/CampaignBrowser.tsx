"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UnlimitedBadge } from "@/components/UnlimitedBadge";
import { rulesLabel } from "@/lib/campaign-style";

export type TaleCard = {
  id: string;
  title: string;
  premise: string;
  tone: string;
  setting: string;
  eyebrow: string;
  accent: "midgard" | "doom" | "asgard" | "custom";
  continueId: string | null;
  campaignType: string;
  universe: string;
  rulesStyle: string;
  rulesCustom: string;
};

export type OwnCard = {
  id: string;
  title: string;
  premise: string;
  tone: string;
  visibility: string;
  updatedAt: string;
  accent: "midgard" | "doom" | "asgard" | "custom";
  sourceTitle: string | null;
  campaignType: string;
  universe: string;
  rulesStyle: string;
  rulesCustom: string;
};

export function CampaignBrowser({
  official,
  openPremises,
  mine,
}: {
  official: TaleCard[];
  openPremises: TaleCard[];
  mine: OwnCard[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState("all");
  const matches = (tale: { campaignType: string; rulesStyle: string }) =>
    (typeFilter === "all" || tale.campaignType === typeFilter) && (styleFilter === "all" || tale.rulesStyle === styleFilter);
  const shownOfficial = official.filter(matches);
  const shownOpen = openPremises.filter(matches);
  const shownMine = mine.filter(matches);

  async function begin(id: string) {
    setBusy(id);
    setError("");
    const response = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: id }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.campaign?.id) {
      setBusy(null);
      setError(typeof data.error === "string" ? data.error : "The tale did not open.");
      return;
    }
    router.push(`/campaigns/${data.campaign.id}`);
    router.refresh();
  }

  return (
    <div data-testid="campaigns-page">
      <header className="page-head">
        <p className="eyebrow">The Tree of the Granted</p>
        <h1>Campaigns</h1>
        <p className="lede">
          Begin an official tale, or open a chronicle of your own. You can attempt anything inside it. A wrong move changes the story. It does not end you.
        </p>
        <Link className="btn btn-primary" href="/campaigns/new">
          Open your own chronicle
        </Link>
        <div className="choice-row">
          <label className="field">
            <span>Type</span>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">All types</option>
              <option value="dote">Dragons of the Elements</option>
              <option value="unlimited">Unlimited</option>
            </select>
          </label>
          <label className="field">
            <span>Rules</span>
            <select value={styleFilter} onChange={(event) => setStyleFilter(event.target.value)}>
              <option value="all">All styles</option>
              <option value="dnd">DoTE D&amp;D homebrew</option>
              <option value="narrative">Narrative story engine</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        </div>
      </header>
      {error ? <p className="form-error">{error}</p> : null}

      <section>
        <h2>Official tales</h2>
        <div className="rule" />
        {shownOfficial.length ? null : <p className="empty">No official tales match these filters.</p>}
        <div className="card-grid official">
          {shownOfficial.map((tale) => (
            <article key={tale.id} className="tale-card">
              <span className={`stripe ${tale.accent}`} />
              <div className={`tale-art art-${tale.accent}`} aria-hidden="true" />
              <p className="eyebrow">{tale.eyebrow}</p>
              <UnlimitedBadge campaignType={tale.campaignType} universe={tale.universe} />
              <h3>{tale.title}</h3>
              <p className="clamp">{tale.premise}</p>
              <p className="fine">Tone · {tale.tone}</p>
              <p className="fine">{rulesLabel(tale)}</p>
              <div className="card-actions">
                {tale.continueId ? (
                  <Link className="btn btn-primary" href={`/campaigns/${tale.continueId}`}>
                    Continue
                  </Link>
                ) : null}
                <button className="btn btn-ghost" type="button" disabled={busy === tale.id} onClick={() => begin(tale.id)}>
                  {busy === tale.id ? "Opening…" : tale.continueId ? "Begin a fresh telling" : "Begin this tale"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {shownOpen.length ? (
        <section>
          <h2>Open premises</h2>
          <div className="rule" />
          <div className="card-grid">
          {shownOpen.map((tale) => (
            <article key={tale.id} className="tale-card">
              <span className={`stripe ${tale.accent}`} />
              <div className={`tale-art art-${tale.accent}`} aria-hidden="true" />
              <p className="eyebrow">{tale.eyebrow}</p>
              <UnlimitedBadge campaignType={tale.campaignType} universe={tale.universe} />
              <h3>{tale.title}</h3>
                <p className="clamp">{tale.premise}</p>
                <p className="fine">{rulesLabel(tale)}</p>
                <button className="btn btn-ghost" type="button" disabled={busy === tale.id} onClick={() => begin(tale.id)}>
                  {busy === tale.id ? "Opening…" : "Begin from this premise"}
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2>Your chronicles</h2>
        <div className="rule" />
        {shownMine.length ? (
          <div className="card-grid">
          {shownMine.map((tale) => (
            <article key={tale.id} className="tale-card">
              <span className={`stripe ${tale.accent}`} />
              <div className={`tale-art art-${tale.accent}`} aria-hidden="true" />
              <p className="eyebrow">{tale.visibility === "public" ? "Public premise" : "Your chronicle"}</p>
              <UnlimitedBadge campaignType={tale.campaignType} universe={tale.universe} />
              <h3>{tale.title}</h3>
                <p className="clamp">{tale.premise}</p>
                <p className="fine">
                  {tale.sourceTitle ? `From ${tale.sourceTitle} · ` : ""}
                  {tale.updatedAt}
                  {" · "}
                  {rulesLabel(tale)}
                </p>
                <Link className="btn btn-primary" href={`/campaigns/${tale.id}`}>
                  Return
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">
            {mine.length
              ? "Nothing in your chronicles matches these filters."
              : "You have not opened a chronicle yet. The official tales are ready, or you can write a premise of your own."}
          </p>
        )}
      </section>
    </div>
  );
}
