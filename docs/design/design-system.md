# Jaldi Aa design system

Mood: a living room at night, lit by the TV. Dark live-broadcast graphics. The phone is the hero, the TV is context, the brain is hidden until X-ray. Tier colour acts as room light.

## Tokens
Source of truth: `app/styles/tokens.css`. Live reference: `/styleguide`.

| Group | Values |
|---|---|
| Base | night #06080c, surface #0d1218, raised #151c26, line #243040, chalk #eaf0f6, dim #8d9aab |
| Tiers | T0 #5b6778, T1 #4fc3f7 (cool), T2 #ffb224 (amber), T3 #ff4438 (hot) |
| Team ambient | `--amb-a`, `--amb-b`, set per scene |
| Type | Big Shoulders (display, condensed signage), Hanken Grotesk (UI); tabular digits |
| Space | 4 px base: 4, 8, 12, 16, 24, 32, 48, 72 |
| Radii | chip 4 px (broadcast graphics), card 10 px, phone 38 px |
| Motion | 120 / 240 / 600 ms; ease-out and ease-snap |

## Tier spec
Defined in `app/lib/tiers.ts` (rendered on the styleguide). Colour is never the only signal: each tier has a glyph (eyes, arrow, siren) and a text label.

| Tier | Look | Motion | Haptic (ms) | Sound (opt-in) | Copy |
|---|---|---|---|---|---|
| T0 Quiet | no alert, ticker heat bar | bar eases 600 ms | none | none | none |
| T1 Nazar rakh | slim top banner, cool edge | slide 240 ms, 6 s | [40] | soft two-note chime | Nazar rakh: {match}, {situation}. |
| T2 Switch kar | rich card, one action, amber | rise 240 ms, ripple | [60,60,60] | three-note chime + channel sting | Switch kar: {match}. {why}. |
| T3 JALDI AA | room dims, siren wash, huge action | dim 600 ms, pulse to 12 s | [120,80,120,80,240] | siren swell + "Jaldi aa!" voice, captioned | JALDI AA. {match}. Now. |

## Stickers
Seven original SVG glyphs in `app/components/stickers.tsx` (whistle, flame, lightning, stopwatch, tableflip, siren, eyes), mapped to moment types in `STICKER_FOR_MOMENT`. Static SVG, not Rive or Lottie: lighter and no licence question. Motion is applied by CSS.

## Sound
No audio files are shipped. Chimes, stingers and the siren are synthesised with the Web Audio API at runtime (Slice 11), so there is nothing to license. The "Jaldi aa!" voice line is TBD: needs a human recording or a licensed TTS; until then T3 shows the caption only. Sound is off until the user opts in, with a mute toggle.

## Components (built in Slices 9–14)
TV frame, scorebug, channel OSD, ticker chip (heat levels 0–3, shown on the styleguide), PiP, table rows, phone frame, status pill, alert cards T1–T3, X-ray overlay, timeline scrubber, toggle, results cards. States: default, active, disabled, suppressed (with reason).

## Accessibility
- Contrast (computed, `docs/design/contrast.txt`): chalk on night 17.5:1, dim on night 7.0:1, T1/T2/T3 on raised 8.6 / 9.5 / 5.0:1, tier ink on tier fill 8.9 / 9.7 / 5.5:1. T0 on night is 3.5:1, so it is used only for non-text bars.
- `prefers-reduced-motion`: all durations 0 and animations collapse; state still reads from colour, glyph and label.
- Visible focus ring on every interactive element.
- Any voice line gets a caption.
