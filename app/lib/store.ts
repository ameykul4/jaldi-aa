import { create } from "zustand";
import { DEFAULT_CONFIG, updateMultiplier, type Appetite, type Decision, type Feedback, type FanProfile } from "@jaldi/engine";
import { DEMO_PERSONA, DEMO_PERSONA_NOTE } from "./profile";

export type ChannelId = "ch1" | "ch2";
export type Speed = 1 | 4 | 16 | 60;
export type FanMode = "watching" | "busy" | "asleep" | "meeting";
export type PersonaId = "watching" | "busy" | "meeting" | "asleep";
export interface WatchEntry { w: number; ch: ChannelId }

/** "You are" chips (CR-2): each sets the engine's real context (and, for asleep, the wake list), nothing else. */
export const PERSONAS: { id: PersonaId; label: string; short: string; mode: FanMode }[] = [
  { id: "watching", label: "Watching Japan, texting friends", short: "Watching + texting", mode: "watching" },
  { id: "busy", label: "Busy at work", short: "At work", mode: "busy" },
  { id: "meeting", label: "In a meeting", short: "Meeting", mode: "meeting" },
  { id: "asleep", label: "Asleep (wake me)", short: "Asleep", mode: "asleep" },
];

interface SceneState {
  w: number; endW: number; playing: boolean; speed: Speed; channel: ChannelId; withJaldi: boolean; xray: boolean;
  mode: FanMode; persona: PersonaId; watchLog: WatchEntry[]; sound: boolean; dismissed: string[];
  alerts: Decision[]; log: Decision[]; profile: FanProfile; profileNote: string; feedbackLog: { momentId: string; fb: Feedback }[];
  story: number | null; prefsOpen: boolean; pauseAt: number | null; baseMultiplier: number;
  seek: (w: number) => void; advance: (dt: number) => void; setPlaying: (p: boolean) => void; setSpeed: (s: Speed) => void;
  setChannel: (c: ChannelId) => void; setWithJaldi: (b: boolean) => void; setXray: (b: boolean) => void;
  setMode: (m: FanMode) => void; setPersona: (p: PersonaId) => void; setSound: (b: boolean) => void; dismiss: (id: string) => void;
  setDecisions: (alerts: Decision[], log: Decision[]) => void; setEnd: (w: number) => void;
  setProfile: (p: FanProfile, note: string) => void; giveFeedback: (momentId: string, fb: Feedback) => void; resetLearning: () => void;
  resetDemo: () => void; setAppetite: (a: Appetite) => void;
  plan: { byMatch: Record<string, number>; total: number } | null; setPlan: (p: { byMatch: Record<string, number>; total: number }) => void;
  setStory: (s: number | null) => void; setPrefsOpen: (b: boolean) => void; resetWatch: (ch: ChannelId) => void; setPauseAt: (w: number | null) => void;
}

const trim = (log: WatchEntry[], w: number) => log.filter((e) => e.w <= w);

export const useScene = create<SceneState>((set, get) => ({
  w: 0, endW: 6800, playing: false, speed: 16, channel: "ch1", withJaldi: true, xray: false,
  mode: "watching", persona: "watching", profile: DEMO_PERSONA, profileNote: DEMO_PERSONA_NOTE, feedbackLog: [],
  watchLog: [{ w: 0, ch: "ch1" }], sound: false, dismissed: [], alerts: [], log: [], story: null, prefsOpen: false, pauseAt: null, baseMultiplier: DEMO_PERSONA.priceMultiplier,
  seek: (w) => {
    const n = Math.max(0, Math.min(get().endW, w));
    if (n < get().w) { const wl = trim(get().watchLog, n); set({ w: n, watchLog: wl.length ? wl : [{ w: 0, ch: "ch1" }], channel: wl.at(-1)?.ch ?? "ch1", dismissed: [] }); } else set({ w: n });
  },
  advance: (dt) => {
    const { w, endW, speed, pauseAt } = get();
    let n = Math.min(endW, w + dt * speed);
    // the story auto-pauses exactly on a spotlighted decision
    if (pauseAt !== null && w < pauseAt && n >= pauseAt) { n = pauseAt; set({ w: n, playing: false, pauseAt: null }); return; }
    set({ w: n, playing: n < endW && get().playing });
  },
  setPlaying: (playing) => set({ playing }), setSpeed: (speed) => set({ speed }),
  setChannel: (channel) => {
    const { watchLog, w } = get();
    if (watchLog.at(-1)?.ch === channel) { set({ channel }); return; }
    set({ channel, watchLog: [...trim(watchLog, w), { w: Math.floor(w), ch: channel }] });
  },
  resetWatch: (ch) => set({ channel: ch, watchLog: [{ w: 0, ch }] }),
  setWithJaldi: (withJaldi) => set({ withJaldi }), setXray: (xray) => set({ xray }), setMode: (mode) => set({ mode }), setSound: (sound) => set({ sound }),
  setPersona: (persona) => {
    const p = PERSONAS.find((x) => x.id === persona)!;
    const profile = get().profile;
    const wakeList = persona === "asleep" ? ["Japan"] : [];
    set({ persona, mode: p.mode, profile: { ...profile, prefs: { ...profile.prefs, wakeList } }, dismissed: [] });
  },
  dismiss: (id) => set({ dismissed: [...get().dismissed, id] }),
  setDecisions: (alerts, log) => set({ alerts, log }), setEnd: (endW) => set({ endW }),
  setProfile: (profile, profileNote) => set({ profile, profileNote, ...(get().feedbackLog.length ? {} : { baseMultiplier: profile.priceMultiplier }) }),
  // the learning loop: one tap nudges the price multiplier (bounded); the worker replays the night with it
  giveFeedback: (momentId, fb) => {
    const { profile, feedbackLog } = get();
    if (feedbackLog.some((f) => f.momentId === momentId)) return;
    set({ profile: { ...profile, priceMultiplier: updateMultiplier(profile.priceMultiplier, fb, DEFAULT_CONFIG) }, feedbackLog: [...feedbackLog, { momentId, fb }] });
  },
  resetLearning: () => set({ profile: { ...get().profile, priceMultiplier: get().baseMultiplier }, feedbackLog: [] }),
  // the story always plays the canonical demo persona, whatever the visitor changed before
  plan: null, setPlan: (plan) => set({ plan }),
  resetDemo: () => set({ profile: DEMO_PERSONA, profileNote: DEMO_PERSONA_NOTE, feedbackLog: [], baseMultiplier: DEMO_PERSONA.priceMultiplier }),
  // CR-3: alert appetite sets the preference and the preset's budget on the profile
  setAppetite: (a) => { const p = get().profile; set({ profile: { ...p, prefs: { ...p.prefs, appetite: a }, budget: { ...DEFAULT_CONFIG.appetite[a].budget } } }); },
  setStory: (story) => set({ story }), setPrefsOpen: (prefsOpen) => set({ prefsOpen }), setPauseAt: (pauseAt) => set({ pauseAt }),
}));

/** Illustrative phone clock for the demo night (not a claim about kick-off time): 20:30 + elapsed wall time. */
export const phoneClock = (w: number) => { const m = 20 * 60 + 30 + Math.floor(w / 60); return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`; };
