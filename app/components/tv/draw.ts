import { PITCH } from "../../lib/tvstate";

/** Pitch markings in pitch metres, scaled to the canvas. Shared by the 2D renderer and the 3D pitch texture. */
export function drawPitch(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const sx = W / PITCH.w, sy = H / PITCH.h;
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? "#0f3b27" : "#115a3a"; ctx.fillRect(i * 10 * sx, 0, 10 * sx, H); }
  ctx.strokeStyle = "rgba(234,240,246,0.75)"; ctx.lineWidth = Math.max(1.5, W / 700);
  const line = (x0: number, y0: number, x1: number, y1: number) => { ctx.beginPath(); ctx.moveTo(x0 * sx, y0 * sy); ctx.lineTo(x1 * sx, y1 * sy); ctx.stroke(); };
  ctx.strokeRect(0, 0, W, H); line(60, 0, 60, 80);
  ctx.beginPath(); ctx.ellipse(60 * sx, 40 * sy, 10 * sx, 10 * sy, 0, 0, Math.PI * 2); ctx.stroke();
  for (const s of [0, 1]) {
    const x = (a: number) => (s ? PITCH.w - a : a);
    const rect = (x0: number, y0: number, x1: number, y1: number) => { const a = x(x0) * sx, b = x(x1) * sx; ctx.strokeRect(Math.min(a, b), y0 * sy, Math.abs(b - a), (y1 - y0) * sy); };
    rect(0, 18, 18, 62); rect(0, 30, 6, 50); rect(-2, 36, 0, 44);
    ctx.beginPath(); ctx.arc(x(12) * sx, 40 * sy, 0.4 * sx, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x(12) * sx, 40 * sy, 10 * sx, 10 * sy, 0, s ? Math.PI - 0.93 : -0.93, s ? Math.PI + 0.93 : 0.93); ctx.stroke();
  }
}
