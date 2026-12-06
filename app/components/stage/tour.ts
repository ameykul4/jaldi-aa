/** First-visit tour (CR-2 Part 4). driver.js is loaded only when the tour runs. "Tour seen" is stored in localStorage. */
const KEY = "jaldi-tour-seen";
export const tourSeen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private mode: just show it again next time */ } };

export async function runTour() {
  const { driver } = await import("driver.js");
  await import("driver.js/dist/driver.css");
  const d = driver({
    showProgress: true, allowClose: true, popoverClass: "jaldi-tour", nextBtnText: "Next", prevBtnText: "Back", doneBtnText: "Got it",
    onDestroyed: markSeen,
    steps: [
      { element: "#tour-tv", popover: { title: "Your TV", description: "This is the match you're watching." } },
      { element: "#tour-phone", popover: { title: "Your phone", description: "Jaldi Aa lives here." } },
      { element: "#tour-play", popover: { title: "Press play", description: "Watch the phone: alerts arrive before big moments." } },
      { element: "#tour-guide", popover: { title: "Two games live", description: "Watch the other channel heat up." } },
      { element: "#tour-xray", popover: { title: "X-ray", description: "See why the AI called you, or stayed quiet." } },
      { element: "#tour-prefs", popover: { title: "Personalise", description: "Tell the AI what you care about. It re-decides instantly." } },
    ],
  });
  d.drive();
}
