// Genuine end-to-end check of Slice 9 against the built app (real data, real worker, real browser).
import { chromium } from "playwright";
const base = process.env.BASE ?? "http://localhost:3111";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(base); await p.getByRole("slider").waitFor();
const seek = async (w) => { await p.getByRole("slider").fill(String(w)); await p.waitForTimeout(700); };
const read = async () => ({
  ticker: (await p.getByLabel("Channels").innerText()).replace(/\s+/g, " "),
  table: (await p.getByRole("table").innerText()).replace(/\s+/g, " "),
  phone: (await p.getByLabel("Phone and table").locator("ul").allInnerTexts()).join(" | ").replace(/\s+/g, " "),
});
for (const w of [0, 700, 3400, 6700]) { await seek(w); console.log(`w=${w}`, JSON.stringify(await read())); }
await seek(6700); const late = (await read()).phone;
await seek(100); const early = (await read()).phone;
console.log("backward seek resets alerts:", early !== late, "| early:", early || "(none)");
await p.screenshot({ path: process.env.SHOT ?? "/tmp/claude-501/s/948842409434/scratchpad/scene.png" });
console.log("page errors:", errs.length ? errs : "none");
await b.close();
