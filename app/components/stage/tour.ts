/** Guided tour (CR-2 Part 4; CR-3 starts by itself; CR-4 once per browser session, so every new visit to the demo opens with it). driver.js loads only when the tour runs. */
const KEY = "jaldi-tour-seen";
export const tourSeen = () => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } };
const markSeen = () => { try { sessionStorage.setItem(KEY, "1"); } catch { /* private mode: just show it again next time */ } };

export async function runTour(onDone?: () => void) {
  const { driver } = await import("driver.js");
  await import("driver.js/dist/driver.css");
  const d = driver({
    showProgress: true, allowClose: true, popoverClass: "jaldi-tour", nextBtnText: "Next", prevBtnText: "Back", doneBtnText: "Show me the night",
    onDestroyed: () => { markSeen(); onDone?.(); },
    steps: [
      { element: "#tour-tv", popover: { title: "Your TV", description: "You're watching Japan v Spain. Costa Rica v Germany is live on CH 2, and both games decide the same table." } },
      { element: "#tour-phone", popover: { title: "Your phone", description: "You're in the group chat, half watching. Jaldi Aa lives here and stays silent unless a moment is worth your attention." } },
      { element: "#tour-timeline", popover: { title: "Its calls, before the moment", description: "Each dot is a call it made. Press play, or let the story drive." } },
      { element: "#tour-brief", popover: { title: "Brief your agent", description: "Below the timeline: tell it who you support and how often to call you, in plain words. It re-plans the whole night." } },
      { element: "#tour-guide", popover: { title: "Two games live", description: "The heat bar shows the other channel warming up." } },
      { element: "#tour-xray", popover: { title: "X-ray", description: "See its brain: every game's bid against your price, and why it called or stayed quiet." } },
    ],
  });
  d.drive();
}
