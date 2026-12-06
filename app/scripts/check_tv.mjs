// Genuine check of Slice 10: real 360 data in a real browser. Reports fps (software GL in headless: NOT a device benchmark).
import { chromium } from "playwright";
const base = process.env.BASE ?? "http://localhost:3111", out = process.env.OUT ?? "/tmp";
const run = async (args, label) => {
  const b = await chromium.launch({ args }); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto(base); await p.getByRole("slider").waitFor(); await p.waitForTimeout(1500);
  const seek = async (w) => { await p.getByRole("slider").fill(String(w)); await p.waitForTimeout(900); };
  const tv = p.getByLabel(/^TV, channel/);
  const btn3 = p.getByRole("button", { name: "3D", exact: true });
  console.log(`[${label}] 3D button enabled:`, await btn3.isEnabled(), "| 3D pressed:", await btn3.getAttribute("aria-pressed"));
  await seek(664); console.log(`[${label}] goal banner at w=664:`, (await tv.getByRole("status").allInnerTexts()).join("|") || "(none)");
  await tv.screenshot({ path: `${out}/tv_${label}_goal.png` });
  await seek(2000); await tv.screenshot({ path: `${out}/tv_${label}_mid.png` });
  await p.getByRole("button", { name: /CH2/ }).first().click(); await seek(6700);
  console.log(`[${label}] CH2 end:`, (await tv.innerText()).replace(/\s+/g, " ").slice(0, 80));
  await p.getByRole("button", { name: /CH1/ }).first().click(); await seek(6790); await tv.screenshot({ path: `${out}/tv_${label}_end.png` });
  await seek(300); await p.getByRole("button", { name: "4×" }).click(); await p.getByRole("button", { name: "Play" }).click(); await p.waitForTimeout(6000);
  console.log(`[${label}] fps (rolling 60 frames, 4x play):`, await p.evaluate(() => window.__fps));
  console.log(`[${label}] page errors:`, errs.length ? errs.slice(0, 3) : "none");
  await b.close();
};
await run([], "default");
await run(["--disable-webgl", "--disable-3d-apis", "--disable-gpu"], "nogl");
