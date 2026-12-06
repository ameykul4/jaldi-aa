// CR-2 Part 7: screenshots of every required state at 1440 / 1024 / 390. Run against a running server: node scripts/shots.mjs [baseUrl] [outDir]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3111", out = process.argv[3] ?? "shots";
mkdirSync(out, { recursive: true });
const widths = [[1440, 900], [1024, 768], [390, 844]];
const browser = await chromium.launch();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [W, H] of widths) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("jaldi-tour-seen", "1"); } catch {} });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  const shot = async (name, sel) => {
    if (sel) { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await wait(300); await el.screenshot({ path: `${out}/${W}-${name}.png` }); }
    else await page.screenshot({ path: `${out}/${W}-${name}.png` });
  };
  await shot("01-hero");
  await page.addStyleTag({ content: "header.sticky{position:static!important}" });
  await shot("02-problem", "section[aria-labelledby=problem-title]");
  await shot("03-how", "#how");
  await page.locator("#demo").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !!window.__jaldi, null, { timeout: 20000 });
  await page.waitForSelector("#tour-phone", { timeout: 20000 });
  const S = (fn, arg) => page.evaluate(([f, a]) => { const s = window.__jaldi.getState(); return new Function("s", "a", f)(s, a); }, [fn, arg]);
  const stage = "#demo";
  // without, after Japan's two goals
  await S("s.setPersona('watching'); s.resetWatch('ch1'); s.setWithJaldi(false); s.seek(0); s.seek(4060);"); await wait(1500);
  await shot("04-stage-without", stage);
  // with: the T2 for the Costa Rica free kick (engine decision at 5071 s)
  await S("s.setWithJaldi(true); s.seek(0); s.seek(5075);"); await wait(1800);
  await shot("05-stage-with-T2", stage);
  // X-ray on the same moment
  await S("s.setXray(true);"); await wait(800);
  await shot("07-xray", stage);
  await S("s.setXray(false);");
  // T3: busy persona, the 11' moment (engine decision at 662 s)
  await S("s.setPersona('busy'); s.seek(0); s.seek(664);"); await wait(1800);
  await shot("06-T3-takeover");
  await S("s.setPersona('watching'); s.seek(0); s.seek(100);"); await wait(600);
  // drawer
  await S("s.setPrefsOpen(true);"); await wait(700);
  await shot("08-drawer");
  await S("s.setPrefsOpen(false);"); await wait(400);
  // story on the free-kick spotlight (auto-pauses on the engine's 5071 s decision)
  await page.getByRole("button", { name: "Play the story" }).click(); await wait(400);
  // CR-3 steps: night, without, 508, 4627, 5071 (index 4), 5112, 6378, results
  for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowRight"); await wait(300); }
  await wait(2500); await shot("13-story-travel", stage); // fast-forwarding with live engine commentary
  await page.waitForFunction(() => !window.__jaldi.getState().playing && window.__jaldi.getState().w > 5000, null, { timeout: 30000 }); await wait(900);
  await shot("12-story-spotlight", stage);
  await S("s.setStory(null);");
  await shot("10-results", "#results");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(400);
  await shot("11-footer", "footer");
  // tour step 1 on a fresh visit
  const ctx2 = await browser.newContext({ viewport: { width: W, height: H } });
  const p2 = await ctx2.newPage(); p2.on("pageerror", (e) => errors.push(e.message));
  await p2.goto(`${base}/#demo`, { waitUntil: "networkidle" });
  await p2.waitForSelector(".driver-popover", { timeout: 20000 }); await wait(700);
  await p2.screenshot({ path: `${out}/${W}-09-tour.png` });
  const hs = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(W, "page errors:", errors.length ? errors : 0, "horizontal overflow px:", hs);
  await ctx.close(); await ctx2.close();
}
await browser.close();
