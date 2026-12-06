import { create } from "zustand";
import type { Decision } from "@jaldi/engine";

export type ChannelId = "ch1" | "ch2";
export type Speed = 1 | 4 | 16 | 60;

interface SceneState {
  w: number; endW: number; playing: boolean; speed: Speed; channel: ChannelId; withJaldi: boolean; xray: boolean;
  alerts: Decision[]; log: Decision[];
  seek: (w: number) => void; advance: (dt: number) => void; setPlaying: (p: boolean) => void; setSpeed: (s: Speed) => void;
  setChannel: (c: ChannelId) => void; setWithJaldi: (b: boolean) => void; setXray: (b: boolean) => void;
  setDecisions: (alerts: Decision[], log: Decision[]) => void; setEnd: (w: number) => void;
}

export const useScene = create<SceneState>((set, get) => ({
  w: 0, endW: 6800, playing: false, speed: 16, channel: "ch1", withJaldi: true, xray: false, alerts: [], log: [],
  seek: (w) => set({ w: Math.max(0, Math.min(get().endW, w)) }),
  advance: (dt) => { const { w, endW, speed } = get(); const n = Math.min(endW, w + dt * speed); set({ w: n, playing: n < endW && get().playing }); },
  setPlaying: (playing) => set({ playing }), setSpeed: (speed) => set({ speed }), setChannel: (channel) => set({ channel }),
  setWithJaldi: (withJaldi) => set({ withJaldi }), setXray: (xray) => set({ xray }),
  setDecisions: (alerts, log) => set({ alerts, log }), setEnd: (endW) => set({ endW }),
}));
