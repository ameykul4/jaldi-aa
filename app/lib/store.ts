import { create } from "zustand";
import { DEFAULT_CONFIG, updateMultiplier, type Decision, type Feedback, type FanProfile } from "@jaldi/engine";
import { PROFILE } from "./profile";

export type ChannelId = "ch1" | "ch2";
export type Speed = 1 | 4 | 16 | 60;
export type FanMode = "watching" | "busy" | "asleep" | "meeting";
export interface WatchEntry { w: number; ch: ChannelId }

interface SceneState {
  w: number; endW: number; playing: boolean; speed: Speed; channel: ChannelId; withJaldi: boolean; xray: boolean;
  mode: FanMode; watchLog: WatchEntry[]; sound: boolean; dismissed: string[];
  alerts: Decision[]; log: Decision[]; profile: FanProfile; profileNote: string; feedbackLog: { momentId: string; fb: Feedback }[];
  seek: (w: number) => void; advance: (dt: number) => void; setPlaying: (p: boolean) => void; setSpeed: (s: Speed) => void;
  setChannel: (c: ChannelId) => void; setWithJaldi: (b: boolean) => void; setXray: (b: boolean) => void;
  setMode: (m: FanMode) => void; setSound: (b: boolean) => void; dismiss: (id: string) => void;
  setDecisions: (alerts: Decision[], log: Decision[]) => void; setEnd: (w: number) => void;
  setProfile: (p: FanProfile, note: string) => void; giveFeedback: (momentId: string, fb: Feedback) => void; resetLearning: () => void;
}

const trim = (log: WatchEntry[], w: number) => log.filter((e) => e.w <= w);

export const useScene = create<SceneState>((set, get) => ({
  w: 0, endW: 6800, playing: false, speed: 16, channel: "ch1", withJaldi: true, xray: false,
  mode: "busy", profile: PROFILE, profileNote: "Demo fan: follows Japan", feedbackLog: [], watchLog: [{ w: 0, ch: "ch1" }], sound: false, dismissed: [], alerts: [], log: [],
  seek: (w) => {
    const n = Math.max(0, Math.min(get().endW, w));
    if (n < get().w) { const wl = trim(get().watchLog, n); set({ w: n, watchLog: wl, channel: wl.at(-1)?.ch ?? "ch1", dismissed: [] }); } else set({ w: n });
  },
  advance: (dt) => { const { w, endW, speed } = get(); const n = Math.min(endW, w + dt * speed); set({ w: n, playing: n < endW && get().playing }); },
  setPlaying: (playing) => set({ playing }), setSpeed: (speed) => set({ speed }),
  setChannel: (channel) => {
    const { watchLog, w } = get();
    if (watchLog.at(-1)?.ch === channel) { set({ channel }); return; }
    set({ channel, watchLog: [...trim(watchLog, w), { w: Math.floor(w), ch: channel }] });
  },
  setWithJaldi: (withJaldi) => set({ withJaldi }), setXray: (xray) => set({ xray }), setMode: (mode) => set({ mode }), setSound: (sound) => set({ sound }),
  dismiss: (id) => set({ dismissed: [...get().dismissed, id] }),
  setDecisions: (alerts, log) => set({ alerts, log }), setEnd: (endW) => set({ endW }),
  setProfile: (profile, profileNote) => set({ profile, profileNote }),
  // the learning loop: one tap nudges the price multiplier (bounded); the worker replays the night with it
  giveFeedback: (momentId, fb) => {
    const { profile, feedbackLog } = get();
    if (feedbackLog.some((f) => f.momentId === momentId)) return;
    set({ profile: { ...profile, priceMultiplier: updateMultiplier(profile.priceMultiplier, fb, DEFAULT_CONFIG) }, feedbackLog: [...feedbackLog, { momentId, fb }] });
  },
  resetLearning: () => set({ profile: { ...get().profile, priceMultiplier: 1 }, feedbackLog: [] }),
}));
