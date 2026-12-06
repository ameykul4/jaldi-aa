import type { StickerKind } from "../lib/tiers";

// Original line-and-fill glyphs, drawn for this project. 48x48, currentColor strokes.
const P: Record<StickerKind, React.ReactNode> = {
  whistle: (<><circle cx="18" cy="30" r="10" /><path d="M26 22 L42 14 L42 24 L30 28" /><circle cx="18" cy="30" r="3" fill="currentColor" /></>),
  flame: (<path d="M24 5 C26 14 36 18 36 30 A12 12 0 0 1 12 30 C12 24 16 22 17 17 C20 20 21 22 22 24 C24 18 22 11 24 5 Z" fill="currentColor" fillOpacity=".18" />),
  lightning: (<path d="M28 4 L10 27 H22 L18 44 L38 19 H26 Z" fill="currentColor" fillOpacity=".18" />),
  stopwatch: (<><circle cx="24" cy="28" r="14" /><path d="M20 6 H28 M24 6 V14 M24 28 V19 M24 28 L30 32" /><path d="M36 12 L39 9" /></>),
  tableflip: (<><path d="M6 36 H42" /><path d="M10 30 H38 M10 24 H38" /><path d="M18 14 L24 8 L30 14 M24 8 V22" /></>),
  siren: (<><path d="M12 38 V26 A12 12 0 0 1 36 26 V38 Z" fill="currentColor" fillOpacity=".18" /><path d="M8 42 H40 M24 5 V9 M7 14 L10 17 M41 14 L38 17" /></>),
  eyes: (<><path d="M3 24 C9 14 17 12 24 24 C17 36 9 34 3 24 Z" /><path d="M24 24 C31 12 39 14 45 24 C39 34 31 36 24 24 Z" /><circle cx="14" cy="24" r="3" fill="currentColor" /><circle cx="35" cy="24" r="3" fill="currentColor" /></>),
};

export function Sticker({ kind, size = 48, title }: { kind: StickerKind; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {P[kind]}
    </svg>
  );
}
export const STICKERS = Object.keys(P) as StickerKind[];
