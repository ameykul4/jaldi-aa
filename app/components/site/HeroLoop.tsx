"use client";
import { useEffect, useRef } from "react";
import { Repeat2, Signal, Wifi, BatteryFull } from "lucide-react";

/**
 * A live mini-loop of the real 68' decision on the demo night (persona_decisions.json, t = 5071 s): the fan watches
 * Japan 2–1 Spain, the engine calls a Switch kar for a Costa Rica free kick in the other game (1–1), 33 s before the kick.
 * Pure illustration of an engine output; scores and minutes are read from the exported timelines.
 */
const HOME = Array.from({ length: 8 }, (_, i) => ({ x: 18 + (i % 4) * 22 + (i > 3 ? 8 : 0), y: 24 + Math.floor(i / 4) * 32 }));
const AWAY = Array.from({ length: 8 }, (_, i) => ({ x: 26 + (i % 4) * 20, y: 38 + Math.floor(i / 4) * 26 }));

export function HeroLoop() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let kill: (() => void) | undefined;
    let alive = true;
    void import("gsap").then(({ gsap }) => {
      if (!alive || !root.current) return;
      const q = gsap.utils.selector(root.current);
      const ctx = gsap.context(() => {
        gsap.to(q(".dot-h"), { x: "random(-10,10)", y: "random(-6,6)", duration: 1.6, ease: "sine.inOut", repeat: -1, yoyo: true, stagger: 0.1 });
        gsap.to(q(".dot-a"), { x: "random(-10,10)", y: "random(-6,6)", duration: 1.9, ease: "sine.inOut", repeat: -1, yoyo: true, stagger: 0.12 });
        gsap.to(q(".ball"), { x: 34, y: -10, duration: 1.4, ease: "power1.inOut", repeat: -1, yoyo: true });
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
        tl.set(q(".banner"), { yPercent: -130, opacity: 0 }).set(q(".ch2"), { opacity: 0 }).set(q(".osd"), { opacity: 0 }).set(q(".ring"), { scale: 0.6, opacity: 0 })
          .to(q(".banner"), { yPercent: 0, opacity: 1, duration: 0.45, ease: "back.out(1.6)" }, 1.2)
          .to(q(".phone"), { x: -3, rotate: -1.2, duration: 0.06, repeat: 7, yoyo: true, ease: "none" }, 1.2)
          .to(q(".ring"), { scale: 2.2, opacity: 0, duration: 1.2, stagger: 0.3, startAt: { opacity: 0.7, scale: 0.6 } }, 1.2)
          .to(q(".tap"), { scale: 0.92, duration: 0.12, yoyo: true, repeat: 1 }, 3.4)
          .to(q(".static"), { opacity: 0.9, duration: 0.05 }, 3.6).to(q(".static"), { opacity: 0, duration: 0.35 }, 3.65)
          .to(q(".ch2"), { opacity: 1, duration: 0.01 }, 3.65).to(q(".osd"), { opacity: 1, duration: 0.01 }, 3.65)
          .to(q(".banner"), { yPercent: -130, opacity: 0, duration: 0.3 }, 3.8)
          .to(q(".osd"), { opacity: 0, duration: 0.4 }, 5)
          .to(q(".ch2"), { opacity: 0, duration: 0.3 }, 6.4);
      }, root);
      kill = () => ctx.revert();
    });
    return () => { alive = false; kill?.(); };
  }, []);

  return (
    <div ref={root} className="relative mx-auto aspect-[16/10.5] w-full max-w-[620px] select-none" aria-label="Illustration: a phone tells a fan watching Japan v Spain to switch to Costa Rica v Germany for a free kick" role="img">
      {/* TV */}
      <div className="absolute left-0 top-[9%] w-[74%]">
      <div className="relative rounded-[14px] bg-[#16181d] p-[1.4%] shadow-[var(--e-object)]">
        <div className="relative aspect-video overflow-hidden rounded-[6px] bg-scr">
          <svg viewBox="0 0 160 90" className="absolute inset-0 h-full w-full" aria-hidden>
            <rect width="160" height="90" fill="#17462b" />
            {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 20} width="10" height="90" fill="#1a4d2f" />)}
            <g fill="none" stroke="#ffffff" strokeOpacity=".55" strokeWidth=".6"><rect x="6" y="6" width="148" height="78" /><line x1="80" y1="6" x2="80" y2="84" /><circle cx="80" cy="45" r="11" /><rect x="6" y="28" width="16" height="34" /><rect x="138" y="28" width="16" height="34" /></g>
            {HOME.map((p, i) => <circle key={`h${i}`} className="dot-h" cx={p.x + 20} cy={p.y + 4} r="2.4" fill="var(--team-jpn)" stroke="#fff" strokeWidth=".5" />)}
            {AWAY.map((p, i) => <circle key={`a${i}`} className="dot-a" cx={p.x + 30} cy={p.y} r="2.4" fill="var(--team-esp)" stroke="#fff" strokeWidth=".5" />)}
            <circle className="ball" cx="70" cy="50" r="1.4" fill="#fff" />
          </svg>
          {/* channel 2 frame after the switch */}
          <div className="ch2 absolute inset-0 opacity-0">
            <svg viewBox="0 0 160 90" className="h-full w-full" aria-hidden>
              <rect width="160" height="90" fill="#1c4a2e" />
              <g fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".6"><rect x="6" y="6" width="148" height="78" /><line x1="80" y1="6" x2="80" y2="84" /><rect x="138" y="28" width="16" height="34" /></g>
              {[[118, 40], [124, 52], [128, 34], [132, 46], [112, 58]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="var(--team-crc)" stroke="#fff" strokeWidth=".5" />)}
              {[[136, 44], [134, 38], [130, 56], [140, 50], [126, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#f4f4f4" stroke="#111" strokeWidth=".5" />)}
              <circle cx="104" cy="46" r="1.4" fill="#fff" />
            </svg>
          </div>
          <div className="pointer-events-none absolute left-[3%] top-[5%] flex items-stretch text-[clamp(8px,1.7vw,13px)] text-white">
            <span className="display bg-white px-1.5 py-0.5 text-[#111]">CH1</span>
            <span className="display bg-black/75 px-2 py-0.5">Japan 2–1 Spain</span>
            <span className="display bg-black/60 px-1.5 py-0.5 text-white/80">68&prime;</span>
          </div>
          <span className="pointer-events-none absolute right-[3%] top-[5%] rounded-sm bg-live px-1.5 py-0.5 text-[clamp(7px,1.3vw,10px)] font-bold text-white">LIVE REPLAY</span>
          <div className="osd display pointer-events-none absolute right-[5%] top-[18%] text-[clamp(18px,4vw,34px)] text-[#7CFC9A] opacity-0" style={{ textShadow: "0 0 8px #0f0" }}>CH 2</div>
          <div className="static pointer-events-none absolute inset-0 opacity-0" style={{ background: "repeating-linear-gradient(0deg,#fff3 0 2px,#0008 2px 4px)" }} />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,.10),transparent_38%)]" />
        </div>
        <span className="absolute bottom-[3px] right-[3%] h-1 w-1 rounded-full bg-[#ff5a3c]" />
      </div>
      <div className="mx-auto h-3 w-[26%] rounded-b-md bg-[#d8d4cb]" />
      </div>
      {/* phone */}
      <div className="phone absolute bottom-[2%] right-[1%] w-[26%]">
        <span className="ring pointer-events-none absolute inset-[10%] rounded-[30px] border-2 border-t2 opacity-0" />
        <span className="ring pointer-events-none absolute inset-[10%] rounded-[30px] border-2 border-t2 opacity-0" />
        <div className="relative aspect-[9/19] rounded-[26px] bg-[#16181d] p-[5%] shadow-[var(--e-object)]">
          <div className="screen relative h-full overflow-hidden rounded-[21px] bg-scr text-scr-ink">
            <div className="flex items-center justify-between px-3 pt-1.5 text-[8px] font-semibold"><span>21:54</span><span className="flex gap-0.5"><Signal size={9} /><Wifi size={9} /><BatteryFull size={9} /></span></div>
            <div className="mx-auto mt-0.5 h-3 w-[38%] rounded-full bg-black" />
            <div className="mt-2 space-y-1 px-2 text-[8px] leading-tight">
              <p className="w-fit rounded-lg bg-scr-raised px-2 py-1">Japan holding on 😬</p>
              <p className="ml-auto w-fit rounded-lg bg-t1 px-2 py-1 text-white">10 more mins</p>
            </div>
            <div className="banner absolute inset-x-1.5 top-6 rounded-xl bg-[#f4f2ee] p-2 text-ink shadow-lg">
              <div className="flex items-center gap-1 text-[7px] text-ink-2"><span className="grid h-3 w-3 place-items-center rounded bg-live text-[6px] text-white">⚡</span>Jaldi Aa · now</div>
              <p className="display mt-0.5 flex items-center gap-1 text-[13px] text-[var(--t2-text)]"><Repeat2 size={11} aria-hidden /> Switch kar</p>
              <p className="text-[8px] leading-tight">Free kick to Costa Rica · Costa Rica v Germany 1–1</p>
              <span className="tap mt-1 block rounded-full bg-t2 py-0.5 text-center text-[8px] font-bold text-ink">Switch to CH 2</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
