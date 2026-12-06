// Genuine check of Slice 13: story acts driven by the real engine and backtest.json, keyboard navigation, no page errors.
import { chromium } from "playwright";
const base = process.env.BASE ?? "http://localhost:3111", out = process.env.OUT ?? "/tmp";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(base); await p.getByLabel("Story").waitFor(); await p.waitForTimeout(1500);
const story = p.getByLabel("Story");
for (let a = 0; a < 4; a++) {
  console.log(`--- Act ${a}:`, (await story.innerText()).replace(/\s+/g, " ").slice(0, 900));
  await story.screenshot({ path: `${out}/story_act${a}.png` });
  await p.keyboard.press("ArrowRight"); await p.waitForTimeout(900);
}
console.log("page errors:", errs.length ? errs : "none");
await b.close();
