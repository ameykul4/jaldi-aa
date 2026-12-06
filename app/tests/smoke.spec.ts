import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const seek = async (p: Page, w: number) => { await p.getByRole("slider").first().fill(String(w)); await p.waitForTimeout(900); };
const open = async (p: Page) => { await p.goto("/"); await p.getByRole("slider").first().waitFor(); await p.waitForTimeout(1000); };

test("story acts are reachable by keyboard and Act 3 reads the backtest", async ({ page }) => {
  await open(page);
  const story = page.getByLabel("Story");
  await expect(story).toContainText("Group E, final round");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(story).toContainText("held-out group-final nights");
  await expect(story).toContainText("We do not claim every moment is caught");
});

test("with Jaldi Aa the phone shows a T3 alert; without it, generic notifications arrive late", async ({ page }) => {
  await open(page);
  const phone = page.getByLabel("Phone", { exact: true });
  await seek(page, 665);
  await expect(phone).toContainText("JALDI AA");
  await expect(phone.getByRole("link", { name: "Watch the real moment" })).toHaveAttribute("href", /DtzlyXc56f4&t=\d+s/);
  await page.getByLabel("Playback").getByRole("button", { name: "Without Jaldi Aa" }).click();
  await seek(page, 720);
  await expect(phone).toContainText("Illustrative delays");
  await expect(phone).not.toContainText("JALDI AA");
});

test("switching channel and the X-ray", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^CH2/ }).click();
  await expect(page.getByRole("button", { name: /^CH2/ })).toHaveAttribute("aria-pressed", "true");
  await seek(page, 256);
  await page.getByRole("button", { name: "X-ray", exact: true }).first().click();
  const xr = page.getByLabel(/X-ray: why Jaldi Aa/);
  await expect(xr).toBeVisible();
  await xr.getByRole("button").first().click();
  await expect(xr).toContainText("bid = stake");
});

test("teaching it: 'Too much' raises the price", async ({ page }) => {
  await open(page);
  await seek(page, 665);
  await page.getByLabel("Phone", { exact: true }).getByRole("button", { name: "Too much" }).click();
  await expect(page.getByLabel("Tell Jaldi Aa what you care about")).toContainText("×1.15");
});

test("preferences box works on the rules fallback", async ({ page }) => {
  await open(page);
  await page.getByLabel(/Say it in your own words/).fill("Germany fan, hate Spain. No voice please.");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByLabel("Tell Jaldi Aa what you care about")).toContainText("follows Germany · against Spain");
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
  await open(page); await seek(page, 665);
  const dur = await page.getByRole("alert").first().evaluate((el) => getComputedStyle(el).animationDuration);
  expect(parseFloat(dur)).toBeLessThan(0.001);
  await ctx.close();
});

test("no serious or critical accessibility violations on home and sandbox", async ({ page }) => {
  await open(page); await seek(page, 665);
  const home = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
  await page.goto("/sandbox"); await page.getByText("Sandbox: a whole final day").waitFor(); await page.waitForTimeout(1500);
  const sb = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
  const bad = [...home.violations, ...sb.violations].filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});

test("visual snapshots @visual", async ({ page }) => {
  await open(page); await seek(page, 665);
  await expect(page.getByLabel("Phone", { exact: true })).toHaveScreenshot("phone-t3.png");
  await page.goto("/sandbox"); await page.getByText("Sandbox: a whole final day").waitFor(); await page.waitForTimeout(1500);
  await expect(page.getByLabel("Games")).toHaveScreenshot("sandbox-games.png");
});

test("footer credits the data sources", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toContainText("StatsBomb Open Data");
  await expect(page.getByRole("contentinfo")).toContainText("Cricsheet");
});
