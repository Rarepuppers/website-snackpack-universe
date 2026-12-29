import { LocalSaveStore, SAVE_STORAGE_KEY, previewSaveImport, type SaveData } from "./LocalSaveStore";

type Portable = Omit<SaveData, "settings" | "controls">;
interface Remote {
  revision: string | null;
  snapshot?: Portable;
  previous?: Portable;
  updated?: number;
}
interface Arcade {
  session(): string | null;
  cached(): { profile?: { nickname?: string } } | null;
  finish?(fields: {wins:number;losses:number;wave:number}): unknown;
  report(game: string, action: string): Promise<unknown>;
  bastion(input: object): Promise<Remote>;
}
declare global {
  interface Window {
    SPAccount?: Arcade;
  }
}

let slot = "";
let session: string | null = null;
let active = false;
let notice = "";
let syncing: Promise<void> | undefined;
export const arcadeSaveKey = () => (active ? slot : SAVE_STORAGE_KEY);

function portable({ settings, controls, ...progress }: SaveData): Portable {
  return progress;
}

export function recordBattle(won:boolean, wave:number) {
  if (typeof window === "undefined" || !window.SPAccount || window.SPAccount.session() !== session ||
      new URLSearchParams(location.search).has("debug")) return;
  window.SPAccount.finish?.({wins:Number(won),losses:Number(!won),wave});
}

export function reportArcade(action: "start" | "win") {
  if (
    session &&
    window.SPAccount?.session() === session &&
    !new URLSearchParams(location.search).has("debug")
  )
    void window.SPAccount.report("last-bastion", action);
}

export async function prepareArcade() {
  const api = window.SPAccount;
  if (!api || !location.pathname.startsWith("/play/last-bastion/")) return;
  session = api.session();
  window.addEventListener("storage", (event) => {
    if (api.session() !== session || (slot && event.key === slot + ".enabled")) location.reload();
  });
  if (!session || !api.bastion) return;
  try {
    // Never persist a copy of the credential. Guest and other sessions keep independent saves.
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bastion:" + session));
    slot = "lb-profile-" + Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
    active = localStorage.getItem(slot + ".enabled") === "1" && !!localStorage.getItem(slot);
    if (active) queueSync();
  } catch {
    slot = "";
  }
}

function store() {
  return new LocalSaveStore(localStorage, arcadeSaveKey());
}
function request(input: object) {
  if (!session || session !== window.SPAccount?.session()) throw Error("Sign in again from the Arcade.");
  return window.SPAccount.bastion(input);
}
function status(message: string) {
  notice = message;
  const button = document.querySelector('[data-shell-key="account"]');
  if (button) button.textContent = accountLabel();
}
export function accountLabel() {
  if (!session) return "Arcade sign in";
  return notice || (active ? "Cloud saves" : "Link progress");
}

// A changed revision always stops sync. Never combine inventories, currency or active runs.
export function queueSync() {
  if (!active || syncing) return;
  syncing = (async () => {
    const source = store();
    if (source.persistence().kind !== "saved") throw Error("Local save unreadable");
    const snapshot = portable(source.load());
    const payload = JSON.stringify(snapshot);
    if (payload === localStorage.getItem(slot + ".base")) {
      if (document.querySelector("#game-root") && !new URLSearchParams(location.search).has("screen")) {
        const remote = await request({ action: "read" });
        if (remote.revision !== localStorage.getItem(slot + ".revision")) status("Compare saves");
      }
      return;
    }
    const revision = localStorage.getItem(slot + ".revision");
    if (!revision) return;
    status("Saving…");
    const result = await request({ action: "write", revision, snapshot });
    if (!result.revision) throw Error("Missing revision");
    localStorage.setItem(slot + ".base", payload);
    localStorage.setItem(slot + ".revision", result.revision);
    status("Cloud saves");
  })()
    .catch((e) => status(e.status === 409 ? "Compare saves" : "Sync pending"))
    .finally(() => {
      syncing = undefined;
    });
}

function describe(s: Portable) {
  return (
    s.progress.runsFinished +
    " runs · " +
    s.progress.victories +
    " wins · best wave " +
    s.progress.bestWaveReached +
    (s.expedition
      ? " · expedition at " + s.expedition.clearedNodeIds.length + " cleared nodes"
      : " · no expedition")
  );
}

export function openArcade() {
  if (!session || !slot) {
    location.href = "/play/profile/";
    return;
  }
  if (document.querySelector(".bastion-cloud")) return;
  const panel = document.createElement("dialog");
  panel.className = "bastion-cloud";
  panel.setAttribute("aria-label", "Last Bastion cloud saves");
  const line = (value: string, tag = "p") => {
    const el = document.createElement(tag);
    el.textContent = value;
    panel.append(el);
    return el;
  };
  const button = (name: string, run: () => void | Promise<void>) => {
    const el = line(name, "button") as HTMLButtonElement;
    el.onclick = async () => {
      try {
        el.disabled = true;
        await run();
      } catch (e) {
        feedback.textContent =
          e instanceof Error ? e.message : "Sync unavailable. Your device save remains available.";
      } finally {
        el.disabled = false;
      }
    };
  };
  line(window.SPAccount?.cached()?.profile?.nickname || "Arcade profile", "h2");
  const feedback = line("Checking cloud progress…");
  feedback.setAttribute("role", "status");
  button("Back", () => panel.close());
  button("Arcade profile", () => {
    location.href = "/play/profile/";
  });
  panel.onclose = () => panel.remove();
  document.body.append(panel);
  panel.showModal();
  if (active)
    button("Switch to guest", () => {
      localStorage.removeItem(slot + ".enabled");
      location.reload();
    });
  void (async () => {
    await syncing;
    const remote = await request({ action: "read" });
    if (!panel.open) return;
    const source = store();
    if (source.persistence().kind !== "saved") throw Error("Device save unavailable.");
    const local = source.load();
    const before = localStorage.getItem(arcadeSaveKey());
    const target = localStorage.getItem(slot);
    const check = () => {
      if (
        session !== window.SPAccount?.session() ||
        before !== localStorage.getItem(arcadeSaveKey()) ||
        target !== localStorage.getItem(slot)
      )
        throw Error("Progress changed. Reopen Cloud saves.");
    };
    feedback.textContent =
      "Linked progress backs up after game transitions. Controls and display settings stay here. Your guest save stays separate.";
    line((active ? "Linked device" : "Guest") + " · " + describe(local));
    line(
      remote.snapshot
        ? "Cloud · " + describe(remote.snapshot) + " · " + new Date(remote.updated!).toLocaleString()
        : "No cloud save yet.",
    );
    function activate(snapshot: Portable, revision: string) {
      check();
      const parsed = previewSaveImport(
        JSON.stringify({ ...snapshot, settings: local.settings, controls: local.controls }),
      );
      if (!parsed.ok) throw Error(parsed.error);
      if (target) localStorage.setItem(slot + ".backup", target);
      localStorage.setItem(slot, JSON.stringify(parsed.preview.save));
      localStorage.setItem(slot + ".base", JSON.stringify(portable(parsed.preview.save)));
      localStorage.setItem(slot + ".revision", revision);
      localStorage.setItem(slot + ".enabled", "1");
      location.reload();
    }
    const upload = async (snapshot: Portable) => {
      check();
      if (
        remote.snapshot &&
        !confirm("Replace cloud progress with this save? The current cloud copy becomes the previous backup.")
      )
        return;
      const result = await request({ action: "write", revision: remote.revision, snapshot });
      if (result.revision) activate(snapshot, result.revision);
    };
    button(remote.snapshot ? "Use this device" : "Enable cloud saves", () => upload(portable(local)));
    if (remote.snapshot && remote.revision)
      button("Use cloud save", () => {
        if (!target || confirm("Load the cloud save and keep the current linked save as a device backup?"))
          activate(remote.snapshot!, remote.revision!);
      });
    if (remote.previous) button("Restore previous cloud backup", () => upload(remote.previous!));
    const backup = active ? localStorage.getItem(slot + ".backup") : target;
    if (backup) {
      const parsed = previewSaveImport(backup);
      if (parsed.ok)
        button("Recover linked device copy · " + describe(parsed.preview.save), () =>
          upload(portable(parsed.preview.save)),
        );
    }
    if (remote.snapshot)
      button("Delete cloud saves", async () => {
        if (!confirm("Delete both Last Bastion cloud copies? Device copies stay here.")) return;
        check();
        await request({ action: "delete", revision: remote.revision });
        localStorage.removeItem(slot + ".enabled");
        location.reload();
      });
  })().catch((e) => {
    feedback.textContent = e.message || "Offline. Play locally and try again later.";
  });
}
