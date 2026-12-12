"use client";

import { useEffect, useState } from "react";
import { loadPersonalModel, personalAiEnabled, setPersonalAiEnabled, webGpuAvailable } from "@/lib/personal-ai";

export function PersonalAiSettings() {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("Off. The server Game Master answers, and nothing extra is downloaded.");

  useEffect(() => {
    setOn(personalAiEnabled());
    if (personalAiEnabled() && !webGpuAvailable()) {
      setNote("This browser has no WebGPU, so the personal narrator stays off and the server chain answers.");
    }
  }, []);

  async function toggle(next: boolean) {
    if (!next) {
      setPersonalAiEnabled(false);
      setOn(false);
      setNote("Off. The server Game Master answers.");
      return;
    }
    if (!webGpuAvailable()) {
      setPersonalAiEnabled(false);
      setOn(false);
      setNote("WebGPU is not available here, so the personal narrator cannot download. The server chain still answers.");
      return;
    }
    setOn(true);
    setPersonalAiEnabled(true);
    setNote("Starting the download…");
    try {
      await loadPersonalModel(setNote);
    } catch (error) {
      setPersonalAiEnabled(false);
      setOn(false);
      const message = error instanceof Error ? error.message : "The download stopped.";
      setNote(`${message} The server chain will answer instead.`);
    }
  }

  return (
    <section className="panel stack">
      <p className="eyebrow">Personal narrator</p>
      <h2>A small model on this device</h2>
      <p className="lede">
        Off by default. Turning it on downloads Qwen2.5 0.5B into this browser and keeps a private memory in IndexedDB that grows only for you. It needs WebGPU. If that is missing, or the download fails, play continues on the free server chain.
      </p>
      <label className="check">
        <input type="checkbox" checked={on} onChange={(event) => void toggle(event.target.checked)} />
        <span>Download and use the personal narrator</span>
      </label>
      <p className="fine">{note}</p>
    </section>
  );
}
