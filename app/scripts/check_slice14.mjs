// Genuine check of Slices 12-14 in a real browser: profile box, learning loop, X-ray, sandbox, cricket cross-sport.
import { chromium } from "playwright";
const base = process.env.BASE ?? "http://localhost:3111", out = process.env.OUT ?? "/tmp";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(base); await p.getByRole("slider").waitFor(); await p.waitForTimeout(1200);
const seek = async (w) => { await p.getByRole("slider").first().fill(String(w)); await p.waitForTimeout(1000); };
const phone = p.getByLabel("Phone", { exact: true });
// 1. preferences box (LLM key is expired/off in this run, so the rules path answers)
await p.getByLabel(/Say it in your own words/).fill("Germany fan, hate Spain. No voice please.");
await p.getByRole("button", { name: "Apply" }).click(); await p.waitForTimeout(1500);
console.log("profile note:", (await p.getByLabel("Tell Jaldi Aa what you care about").innerText()).replace(/\s+/g, " ").slice(-260));
await p.getByLabel(/Say it in your own words/).fill("I support Japan and care about the group table. Only the big moments, max 2 a match.");
await p.getByRole("button", { name: "Apply" }).click(); await p.waitForTimeout(1500);
console.log("profile note 2:", (await p.getByLabel("Tell Jaldi Aa what you care about").innerText()).replace(/\s+/g, " ").slice(-200));
// 2. X-ray
await seek(256); await p.getByRole("button", { name: "X-ray" }).click(); await p.waitForTimeout(600);
const xr = p.getByLabel(/X-ray: why Jaldi Aa/);
console.log("x-ray rows:", (await xr.getByRole("listitem").count()));
await xr.getByRole("button").first().click(); await p.waitForTimeout(1500);
console.log("x-ray first row:", (await xr.getByRole("listitem").first().innerText()).replace(/\s+/g, " ").slice(0, 400));
await xr.screenshot({ path: `${out}/xray.png` });
// 3. learning loop: tap "Too much" on a live alert
await seek(665); const before = await p.getByLabel("Tell Jaldi Aa what you care about").innerText();
console.log("price before:", before.match(/×[\d.]+/)?.[0]);
await phone.getByRole("button", { name: "Too much" }).click(); await p.waitForTimeout(800);
console.log("price after:", (await p.getByLabel("Tell Jaldi Aa what you care about").innerText()).match(/×[\d.]+/)?.[0], "|", (await phone.innerText()).replace(/\s+/g, " ").slice(0, 200));
// 4. sandbox
await p.goto(`${base}/sandbox`); await p.getByText("Sandbox: a whole final day").waitFor(); await p.waitForTimeout(2500);
await p.getByRole("slider", { name: "Time of the day" }).fill("6300"); await p.waitForTimeout(800);
const sbText = async () => (await p.getByLabel("Alerts so far").innerText()).replace(/\s+/g, " ");
console.log("sandbox, Arsenal + Gujarat fan:", (await sbText()).slice(0, 520));
await p.getByLabel(/Also follow Gujarat Titans/).uncheck(); await p.waitForTimeout(1500);
console.log("without following the cricket team:", (await sbText()).slice(0, 300));
await p.getByLabel("Do not disturb").check(); await p.waitForTimeout(1500);
console.log("DND on:", (await sbText()).slice(0, 220));
await p.getByLabel("Do not disturb").uncheck(); await p.getByLabel(/Also follow Gujarat Titans/).check(); await p.waitForTimeout(1500);
const first = p.getByLabel("Alerts so far").getByRole("button", { name: "Too much" }).first();
if (await first.count()) { await first.click(); await p.waitForTimeout(1500); }
console.log("after a 'Too much' tap:", (await sbText()).slice(0, 300));
await p.screenshot({ path: `${out}/sandbox.png`, fullPage: true });
console.log("page errors:", errs.length ? errs.slice(0, 4) : "none");
await b.close();
