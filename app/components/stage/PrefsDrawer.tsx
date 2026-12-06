"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { profileChips } from "../../lib/brief";
import { useScene } from "../../lib/store";

/** Fine-tune (CR-3): the detailed knobs behind the brief panel: set-piece opt-in, tiers, and the learned interruption price. */
export function PrefsDrawer() {
  const open = useScene((s) => s.prefsOpen), setOpen = useScene((s) => s.setPrefsOpen);
  const profile = useScene((s) => s.profile), setProfile = useScene((s) => s.setProfile), note = useScene((s) => s.profileNote), resetLearning = useScene((s) => s.resetLearning);
  const setPieces = profile.prefs.callFor?.setPieces === true;
  const tiers = profile.prefs.tiersEnabled;
  const toggle = (k: "t1" | "t2" | "t3") => setProfile({ ...profile, prefs: { ...profile.prefs, tiersEnabled: { ...tiers, [k]: !tiers[k] } } }, note);
  const row = "flex items-center justify-between gap-3 rounded-[var(--r-s)] border border-hair p-3";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/30" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[71] max-h-[88vh] overflow-y-auto rounded-t-[var(--r-l)] bg-card p-6 shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[420px] md:rounded-none md:rounded-l-[var(--r-l)]"
          style={{ animation: "rise .3s var(--ease-out)" }}>
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="display text-4xl">Fine-tune</Dialog.Title>
            <Dialog.Close aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-wash"><X size={18} /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-ink-2">Everything the agent knows about you. Each change re-plans the night.</Dialog.Description>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Current profile">{profileChips(profile).map((c) => <li key={c} className="rounded-full bg-wash px-3 py-1 text-sm">{c}</li>)}</ul>
          <label className={`mt-6 ${row}`}>
            <span><span className="block text-sm font-semibold">Call me for set pieces</span><span className="text-xs text-ink-2">Only the top quarter by stakes, still within your budget</span></span>
            <input type="checkbox" className="h-5 w-5 accent-[var(--live)]" checked={setPieces}
              onChange={(e) => setProfile({ ...profile, prefs: { ...profile.prefs, callFor: { setPieces: e.target.checked } } }, note)} />
          </label>
          {([["t1", "Nazar rakh nudges"], ["t2", "Switch kar cards"], ["t3", "JALDI AA takeovers"]] as const).map(([k, l]) => (
            <label key={k} className={`mt-2 ${row}`}><span className="text-sm font-semibold">{l}</span>
              <input type="checkbox" className="h-5 w-5 accent-[var(--live)]" checked={tiers[k]} onChange={() => toggle(k)} /></label>))}
          <div className="mt-4 flex items-center justify-between rounded-[var(--r-s)] bg-wash p-3 text-sm">
            <span>Interruption price <b>×{profile.priceMultiplier.toFixed(2)}</b><span className="block text-xs text-ink-2">Learned from your &ldquo;Too much&rdquo; / &ldquo;Call me more&rdquo; taps</span></span>
            <button onClick={resetLearning} className="rounded-full border border-hair bg-card px-3 py-1 text-xs">Reset</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
