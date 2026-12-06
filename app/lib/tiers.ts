export type TierId = 0 | 1 | 2 | 3;

export interface TierSpec {
  id: TierId;
  name: string;
  label: string; // product voice
  colorVar: string;
  glyph: "none" | "eyes" | "arrow" | "siren";
  visual: string;
  motion: string;
  haptic: { pattern: number[]; note: string }; // ms on/off, navigator.vibrate style
  sound: string;
  copy: string;
  interrupts: boolean;
}

export const TIERS: TierSpec[] = [
  { id: 0, name: "T0 Quiet", label: "Quiet", colorVar: "--t0", glyph: "none", interrupts: false,
    visual: "No alert. Ticker chip only, heat shown as a thin bar.", motion: "Heat bar eases in 600 ms.",
    haptic: { pattern: [], note: "none" }, sound: "none", copy: "No copy. The phone stays dark." },
  { id: 1, name: "T1 Nazar rakh", label: "Nazar rakh", colorVar: "--t1", glyph: "eyes", interrupts: true,
    visual: "Slim banner at the top of the lock screen, cool edge light.", motion: "Slides down 240 ms, one soft pulse, auto-hides after 6 s.",
    haptic: { pattern: [40], note: "one light tap" }, sound: "soft two-note chime (opt-in)", copy: "Nazar rakh: {match}, {situation}." },
  { id: 2, name: "T2 Switch kar", label: "Switch kar", colorVar: "--t2", glyph: "arrow", interrupts: true,
    visual: "Rich card with match, score and reason, amber edge light, one primary action.", motion: "Card rises 240 ms, amber ripple behind the action.",
    haptic: { pattern: [60, 60, 60], note: "two firm taps" }, sound: "rising three-note chime + channel sting on tap (opt-in)", copy: "Switch kar: {match}. {why in one line}." },
  { id: 3, name: "T3 JALDI AA", label: "JALDI AA", colorVar: "--t3", glyph: "siren", interrupts: true,
    visual: "Full-screen flare, room dims, red siren wash, one huge action.", motion: "Room dims 600 ms, siren wash pulses until acted on or 12 s.",
    haptic: { pattern: [120, 80, 120, 80, 240], note: "long triple" }, sound: "siren swell + voice line \"Jaldi aa!\" (opt-in, captioned)", copy: "JALDI AA. {match}. Now." },
];

export type StickerKind = "whistle" | "flame" | "lightning" | "stopwatch" | "tableflip" | "siren" | "eyes";

export const STICKER_FOR_MOMENT: Record<string, StickerKind> = {
  penalty_awarded: "whistle",
  sustained_pressure: "flame",
  fast_transition: "lightning",
  stoppage_close_game: "stopwatch",
  table_move: "tableflip",
  red_card: "siren",
  corner_awarded: "eyes",
  free_kick_danger: "eyes",
};
