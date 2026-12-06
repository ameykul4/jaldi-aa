import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const seek = async (p: Page, w: number) => { await p.getByRole("slider", { name: "Match night timeline" }).fill(String(w)); await p.waitForTimeout(1200); };
const open = async (p: Page, tour = false) => {
  if (!tour) await p.addInitScript(() => { try { localStorage.setItem("jaldi-tour-seen", "1"); } catch { /* */ } });
  await p.goto("/#demo"); await p.locator("#tour-phone").waitFor({ timeout: 20_000 }); await p.waitForTimeout(800);
};
const phone = (p: Page) => p.locator("#tour-phone");
const persona = (p: Page, name: string) => p.getByRole("radiogroup", { name: "You are" }).getByRole("radio", { name }).click();

test("landing explains the problem, the product and the results from registered numbers", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Never miss the moment that matters to you.");
  await expect(page.getByText("of Dream11 users are on a second screen during live matches.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Inc42, March 2026" })).toHaveAttribute("href", /inc42\.com/);
  await expect(page.getByRole("link", { name: "Bango, June 2026" })).toHaveAttribute("href", /bango|stocktitan|globenewswire/i);
  await expect(page.getByRole("img", { name: /Goal danger across Japan v Spain/ })).toBeVisible();
  const ap = JSON.parse(readFileSync("public/data/appetite.json", "utf8"));
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  const results = page.locator("#results");
  await expect(results).toContainText(pc(ap.test.balanced.office.recall_before_screen));
  await expect(results).toContainText(`vs ${pc(ap.test.every_event.office.recall_before_screen)}`);
  await expect(results).toContainText(`vs ${pc(ap.test.every_event.office.outcome_revealing_share)}`);
  await expect(results).toContainText(ap.test.hooked.office.alerts_per_match.toFixed(1));
});

test("story: spotlights are the engine's real pre-moment calls, with auto-pause and captions", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Play the story" }).click();
  const story = page.getByRole("region", { name: "Story" });
  await expect(story).toContainText("The night");
  await page.keyboard.press("ArrowRight");
  await expect(story).toContainText("Without Jaldi Aa");
  await page.keyboard.press("ArrowRight");
  // on the way, live commentary from the engine (never a static "watching…" filler)
  await expect(story).toContainText(/Fast-forward to|Nazar rakh/);
  // spotlight 1: a look-up nudge in the game you are watching
  await expect(story).toContainText("Nazar rakh, in your own game", { timeout: 30_000 });
  await expect(phone(page)).toContainText("Nazar rakh");
  await page.getByRole("button", { name: "Next" }).click();
  // spotlight 2: the corner to Germany at 4627 s, called before the kick
  await expect(story).toContainText("Corner to Germany, other game", { timeout: 30_000 });
  await expect(story).toContainText(/called you \d+ s before the kick/);
  await expect(phone(page)).toContainText("Switch kar");
  await expect(phone(page)).toContainText("Corner to Germany");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(story).toContainText("Free kick to Costa Rica, other game", { timeout: 30_000 });
  await expect(story).toContainText("Spain's chance of going through");
});

test("T2 switch kar: countdown to the kick, and the tap changes channel", async ({ page }) => {
  await open(page);
  await seek(page, 5075);
  await expect(phone(page)).toContainText("Switch kar");
  await expect(phone(page).getByRole("img", { name: /Kick in about \d+ seconds/ })).toBeVisible();
  await phone(page).getByRole("button", { name: "Switch to CH 2" }).click();
  await expect(page.getByRole("tab", { name: /CH 2/ })).toHaveAttribute("aria-selected", "true");
});

test("T3 for a busy fan never shows the score; without Jaldi Aa the generic apps do", async ({ page }) => {
  await open(page);
  await persona(page, "Busy at work");
  await seek(page, 664);
  await expect(phone(page)).toContainText("JALDI AA");
  await expect(phone(page).getByRole("alert")).not.toContainText(/\d[–-]\d/);
  await page.getByRole("radio", { name: "Without Jaldi Aa" }).click();
  await seek(page, 720);
  await expect(phone(page)).toContainText("Goal. Japan 0–1 Spain");
});

test("X-ray: per-game gauges, grouped log and a plain-words Why", async ({ page }) => {
  await open(page);
  await seek(page, 5080);
  await page.getByRole("button", { name: "X-ray" }).click();
  const xr = page.getByRole("region", { name: /X-ray: why Jaldi Aa/ });
  await expect(xr).toContainText("Japan v Spain");
  await expect(xr.getByRole("img", { name: /bid .* against price/ }).first()).toBeVisible();
  await expect(xr).toContainText(/Held back ×\d+/);
  await xr.getByRole("button", { name: /Switch kar · Free kick to Costa Rica/ }).click();
  await expect(xr).toContainText("(your set-piece opt-in)");
  // LLM or template, the explanation must name the opt-in as the reason
  await expect(xr.locator("p[aria-live]").first()).toContainText(/asked|set.?piece/i, { timeout: 15_000 });
});

test("teaching it: 'Too much' raises the price; preferences parse on the rules fallback", async ({ page }) => {
  await open(page);
  await seek(page, 5075);
  await phone(page).getByRole("button", { name: "Too much" }).click();
  await expect(phone(page)).toContainText("×0.98");
  const brief = page.getByRole("region", { name: "Brief your agent" });
  await brief.getByLabel("Your preferences").fill("Germany fan, hate Spain. No voice please.");
  await brief.getByRole("button", { name: "Brief it" }).click();
  await expect(brief.getByRole("list", { name: "Parsed profile" })).toContainText("Follows Germany");
  await expect(brief.getByRole("list", { name: "Parsed profile" })).toContainText("Against Spain");
  await expect(brief).toContainText("Read by rules");
  await expect(brief).toContainText("in Costa Rica v Germany"); // the whole-night plan, split per match
  // the call appetite re-plans the night: fewer calls on "Big moments only" than on "Keep me hooked"
  const planned = async () => Number(await brief.locator("b.display").first().textContent());
  await brief.getByRole("radio", { name: "Keep me hooked" }).click(); await page.waitForTimeout(1500); const hooked = await planned();
  await brief.getByRole("radio", { name: "Big moments only" }).click(); await page.waitForTimeout(1500); const big = await planned();
  expect(hooked).toBeGreaterThan(big);
});

test("first-visit tour shows once and can be reopened", async ({ page }) => {
  await open(page, true);
  await expect(page.locator(".driver-popover")).toContainText("You're watching Japan v Spain", { timeout: 15_000 });
  await page.keyboard.press("Escape");
  await page.reload(); await page.locator("#tour-phone").waitFor(); await page.waitForTimeout(1200);
  await expect(page.locator(".driver-popover")).toHaveCount(0);
  await page.getByRole("button", { name: "Guide" }).click();
  await expect(page.locator(".driver-popover")).toBeVisible();
});

test("sandbox recomputes: DND silences the night, following the cricket team adds cross-sport alerts", async ({ page }) => {
  await page.goto("/sandbox");
  await page.getByText("Sandbox: a whole final day").waitFor();
  await page.getByRole("slider", { name: "Time of the day" }).fill("6400");
  const alerts = page.getByLabel("Alerts so far");
  await expect(alerts).toContainText("Royal Challengers Bangalore v Gujarat Titans");
  await page.getByLabel("Do not disturb").check();
  await expect(alerts).toContainText("0 of 0 tonight");
});

test("API fallbacks answer with the LLM off and validate input", async ({ request }) => {
  const why = await request.post("/api/why", { data: { tier: 2, trigger: "corner_awarded", stake: 0.8, imminence: 0.9, catchability: 1, bid: 0.9, price: 0.3, now: false } });
  expect((await why.json()).source).toBe("template");
  const pp = await request.post("/api/profile-parse", { data: { text: "I support Japan, only the big moments" } });
  expect((await pp.json()).source).toBe("rules");
  expect((await request.post("/api/profile-parse", { data: { text: "x".repeat(500) } })).status()).toBe(400);
});

test("no API key reaches the client bundle", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => { if (/\.(js|html)(\?|$)/.test(r.url()) || r.url().endsWith("/")) bodies.push(await r.text().catch(() => "")); });
  await open(page);
  await page.goto("/sandbox"); await page.waitForTimeout(1000);
  expect(bodies.length).toBeGreaterThan(3);
  expect(bodies.some((b) => /gsk_[A-Za-z0-9]{10,}|GROQ_API_KEY/.test(b))).toBe(false);
});

test("reduced motion removes alert animation", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1300, height: 1000 } });
  const page = await ctx.newPage();
  await open(page); await seek(page, 5075);
  const dur = await phone(page).getByRole("alert").first().evaluate((el) => getComputedStyle(el).animationDuration);
  expect(parseFloat(dur)).toBeLessThan(0.001);
  await ctx.close();
});

test("no horizontal scroll at 390 px and the stage stacks", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const tv = await page.locator("#tour-tv").boundingBox(), ph = await page.locator("#tour-phone").boundingBox();
  expect(ph!.y).toBeGreaterThan(tv!.y + tv!.height);
  await ctx.close();
});

test("no serious or critical accessibility violations on home and sandbox", async ({ page }) => {
  await open(page); await seek(page, 5075);
  const home = await new AxeBuilder({ page }).exclude(".driver-popover").analyze();
  await page.goto("/sandbox"); await page.getByText("Sandbox: a whole final day").waitFor(); await page.waitForTimeout(1500);
  const sb = await new AxeBuilder({ page }).analyze();
  const bad = [...home.violations, ...sb.violations].filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});

test("visual snapshots @visual", async ({ page }) => {
  await open(page); await seek(page, 5075);
  await expect(phone(page)).toHaveScreenshot("phone-t2.png");
});

test("footer credits the data sources", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toContainText("StatsBomb Open Data");
  await expect(page.getByRole("contentinfo")).toContainText("Cricsheet");
  await expect(page.getByRole("contentinfo")).toContainText("No footage hosted");
});
