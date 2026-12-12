"use client";

import { useEffect, useRef, useState } from "react";
import { MusicIcon, NextIcon } from "@/components/Icons";

const TRACKS = [
  { src: "/audio/tree-of-the-granted.mp3", name: "Tree of the Granted" },
  { src: "/audio/wind-over-midgard.mp3", name: "Wind over Midgard" },
  { src: "/audio/ember-hearth.mp3", name: "Ember Hearth" },
];
const KEY = "dote.music";

/** Lives in the root layout, so the music keeps playing while pages change. Off until the player turns it on. */
export function MusicPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState(0.35);
  const [track, setTrack] = useState(0);
  const [ducked, setDucked] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}") as { on?: boolean; volume?: number; track?: number };
      if (typeof saved.volume === "number") setVolume(Math.min(1, Math.max(0, saved.volume)));
      if (typeof saved.track === "number") setTrack(Math.abs(Math.floor(saved.track)) % TRACKS.length);
      if (saved.on === true) setOn(true);
    } catch {
      // Ignore unreadable settings.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ on, volume, track }));
    } catch {
      // Private mode can refuse storage.
    }
  }, [on, volume, track, ready]);

  useEffect(() => {
    const element = audio.current;
    if (element) element.volume = Math.min(1, Math.max(0, volume * (ducked ? 0.25 : 1)));
  }, [volume, ducked]);

  useEffect(() => {
    const element = audio.current;
    if (!element || !ready) return;
    if (on) {
      if (element.getAttribute("src") !== TRACKS[track].src) element.setAttribute("src", TRACKS[track].src);
      element.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
    } else {
      element.pause();
      setBlocked(false);
    }
  }, [on, track, ready]);

  useEffect(() => {
    if (!blocked) return;
    const resume = () => {
      audio.current?.play().then(() => setBlocked(false)).catch(() => undefined);
    };
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, [blocked]);

  useEffect(() => {
    const onNarration = (event: Event) => setDucked(Boolean((event as CustomEvent<{ speaking?: boolean }>).detail?.speaking));
    window.addEventListener("dote:narration", onNarration);
    return () => window.removeEventListener("dote:narration", onNarration);
  }, []);

  return (
    <div className="music-dock" role="region" aria-label="Background music">
      <audio ref={audio} preload="none" onEnded={() => setTrack((current) => (current + 1) % TRACKS.length)} />
      <button type="button" className="tool-btn music-toggle" aria-pressed={on} onClick={() => setOn((value) => !value)} data-testid="music-toggle">
        <MusicIcon off={!on} />
        <span>Music: {on ? "On" : "Off"}</span>
      </button>
      {on ? (
        <>
          <label className="music-vol">
            <span className="sr-only">Music volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Music volume"
            />
          </label>
          <button type="button" className="tool-btn" onClick={() => setTrack((current) => (current + 1) % TRACKS.length)} title={`Next song (now playing: ${TRACKS[track].name})`}>
            <NextIcon />
            <span>Next</span>
          </button>
          {blocked ? (
            <p className="music-now" role="status">
              Tap anywhere to start the music.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
