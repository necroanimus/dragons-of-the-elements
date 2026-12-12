"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FOCUS_GROUPS, FOCUS_OPTIONS, STAT_FIELDS, suggestedArmor, suggestedHp, type SheetInput } from "@/lib/sheet";

function rollDie() {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return (buffer[0] % 6) + 1;
}

export function CharacterForm({ campaignId, initial }: { campaignId: string; initial: SheetInput }) {
  const router = useRouter();
  const known = FOCUS_OPTIONS.includes(initial.focus);
  const [sheet, setSheet] = useState(initial);
  const [customFocus, setCustomFocus] = useState(known ? "" : initial.focus);
  const [useCustom, setUseCustom] = useState(!known && initial.focus.length > 0);
  const [rolls, setRolls] = useState<string>("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const focus = useCustom ? customFocus : sheet.focus;
  const armorHint = useMemo(() => suggestedArmor(Number(sheet.dexterity) || 10), [sheet.dexterity]);
  const hpHint = useMemo(() => suggestedHp(Number(sheet.constitution) || 10), [sheet.constitution]);

  function setStat(key: (typeof STAT_FIELDS)[number]["key"], value: number) {
    setSheet((current) => ({ ...current, [key]: value }));
  }

  function rollNine() {
    const lines: string[] = [];
    const next = { ...sheet };
    for (const field of STAT_FIELDS) {
      const dice = [rollDie(), rollDie(), rollDie(), rollDie()];
      const total = dice.reduce((sum, die) => sum + die, 0);
      next[field.key] = total;
      lines.push(`${field.label}: ${dice.join("+")} = ${total}`);
    }
    const dex = Number(next.dexterity);
    const con = Number(next.constitution);
    next.ac = suggestedArmor(dex);
    next.maxHp = suggestedHp(con);
    next.hp = next.maxHp;
    setSheet(next);
    setRolls(lines.join("\n"));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const numbers = Object.fromEntries(STAT_FIELDS.map((field) => [field.key, Number(sheet[field.key])]));
    const response = await fetch(`/api/campaigns/${campaignId}/characters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...numbers,
        name: sheet.name,
        concept: sheet.concept,
        focus,
        level: Number(sheet.level),
        hp: Number(sheet.hp),
        maxHp: Number(sheet.maxHp),
        ac: Number(sheet.ac),
        notes: sheet.notes,
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The sheet did not take.");
      return;
    }
    router.push(`/campaigns/${campaignId}`);
    router.refresh();
  }

  return (
    <form className="panel stack" onSubmit={onSubmit}>
      <p className="eyebrow">Nine chakrah stats</p>
      <h1>Shape a soul</h1>
      <p className="lede">
        Name, concept, and an essence or chakrah focus. Scores are the nine from the handbook: roll four dice and keep them all, or set them by hand. Scores may pass 20.
      </p>
      <label className="field">
        <span>Name</span>
        <input value={sheet.name} onChange={(event) => setSheet({ ...sheet, name: event.target.value })} required maxLength={60} placeholder="Mira Voss" />
      </label>
      <label className="field">
        <span>Concept</span>
        <textarea
          value={sheet.concept}
          onChange={(event) => setSheet({ ...sheet, concept: event.target.value })}
          required
          maxLength={500}
          placeholder="A harbor cartographer who dreams in wind"
        />
      </label>
      <label className="field">
        <span>Essence or chakrah focus</span>
        <select
          value={useCustom ? "custom" : sheet.focus}
          onChange={(event) => {
            if (event.target.value === "custom") {
              setUseCustom(true);
              return;
            }
            setUseCustom(false);
            setSheet({ ...sheet, focus: event.target.value });
          }}
        >
          {FOCUS_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="custom">Something I associate myself</option>
        </select>
      </label>
      {useCustom ? (
        <label className="field">
          <span>Your association</span>
          <input value={customFocus} onChange={(event) => setCustomFocus(event.target.value)} required maxLength={80} placeholder="Essence · Memory" />
        </label>
      ) : null}
      <div className="stat-head">
        <button className="btn btn-ghost" type="button" onClick={rollNine}>
          Roll the nine (4d6, keep all)
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => setSheet({ ...sheet, ac: armorHint, maxHp: hpHint, hp: hpHint })}
        >
          Suggest AC {armorHint} and HP {hpHint}
        </button>
      </div>
      {rolls ? <pre className="summary">{rolls}</pre> : null}
      <div className="stat-grid">
        {STAT_FIELDS.map((field) => (
          <label key={field.key} className="field">
            <span>{field.label}</span>
            <input
              type="number"
              min={1}
              max={40}
              value={sheet[field.key] as number}
              onChange={(event) => setStat(field.key, Number(event.target.value))}
              required
            />
          </label>
        ))}
      </div>
      <div className="stat-grid stat-grid-small">
        <label className="field">
          <span>Level</span>
          <input type="number" min={1} max={999} value={sheet.level} onChange={(event) => setSheet({ ...sheet, level: Number(event.target.value) })} required />
        </label>
        <label className="field">
          <span>HP</span>
          <input type="number" min={0} max={9999} value={sheet.hp} onChange={(event) => setSheet({ ...sheet, hp: Number(event.target.value) })} required />
        </label>
        <label className="field">
          <span>Max HP</span>
          <input type="number" min={1} max={9999} value={sheet.maxHp} onChange={(event) => setSheet({ ...sheet, maxHp: Number(event.target.value) })} required />
        </label>
        <label className="field">
          <span>AC</span>
          <input type="number" min={1} max={40} value={sheet.ac} onChange={(event) => setSheet({ ...sheet, ac: Number(event.target.value) })} required />
        </label>
      </div>
      <label className="field">
        <span>Notes</span>
        <textarea value={sheet.notes} onChange={(event) => setSheet({ ...sheet, notes: event.target.value })} maxLength={2000} placeholder="A mantra, a scar, a sutra you want." />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Inscribing…" : "Carry this soul into the tale"}
      </button>
    </form>
  );
}
