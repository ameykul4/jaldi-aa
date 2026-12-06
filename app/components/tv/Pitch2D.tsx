"use client";
import { useEffect, useRef } from "react";
import { useScene } from "../../lib/store";
import { PITCH, sample } from "../../lib/tvstate";
import type { ThreeSixty } from "../../lib/schemas";
import { drawPitch } from "./draw";

export function Pitch2D({ data, home, away, small = false, onFrame }: { data: ThreeSixty; home: string; away: string; small?: boolean; onFrame?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext("2d")!;
    const W = small ? 360 : 960, H = (W * PITCH.h) / PITCH.w;
    cv.width = W; cv.height = H;
    const bg = document.createElement("canvas"); bg.width = W; bg.height = H; drawPitch(bg.getContext("2d")!, W, H);
    const sx = W / PITCH.w, sy = H / PITCH.h;
    let raf = 0;
    const loop = () => {
      const w = useScene.getState().w, s = sample(data, w);
      ctx.drawImage(bg, 0, 0);
      for (const p of s.players) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.a));
        ctx.fillStyle = p.home ? home : away; ctx.strokeStyle = p.actor ? "#fff" : "rgba(0,0,0,.6)";
        ctx.lineWidth = p.actor ? 3 : 1.5;
        ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, (p.keeper ? 1.1 : 1.3) * sx * (small ? 1.4 : 1), 0, 7); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      s.trail.forEach((t, k) => { ctx.fillStyle = `rgba(255,255,255,${0.35 - k * 0.04})`; ctx.beginPath(); ctx.arc(t.x * sx, t.y * sy, 0.6 * sx, 0, 7); ctx.fill(); });
      if (s.shot) {
        ctx.strokeStyle = s.shot.goal ? "#ffb224" : "rgba(255,255,255,.7)"; ctx.lineWidth = s.shot.goal ? 4 : 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(s.shot.x0 * sx, s.shot.y0 * sy); ctx.lineTo(s.shot.x1 * sx, s.shot.y1 * sy); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.ball.x * sx, (s.ball.y - s.ball.z * 0.3) * sy, 0.9 * sx * (small ? 1.5 : 1), 0, 7); ctx.fill();
      onFrame?.();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [data, home, away, small, onFrame]);
  return <canvas ref={ref} className="h-full w-full object-contain" role="img" aria-label="Pitch view reconstructed from tracking snapshots" />;
}
