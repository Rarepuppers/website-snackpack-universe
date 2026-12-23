import { waitForPaint } from "./helpers/paint.mjs";
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * QA-04b — the screenshot matrix.
 *
 * Several presentation defects cannot be judged from source at all. LB-05 (the
 * menu title sitting outside its plate) and LB-06 (character-select perk tiles
 * overflowing their container) are both "does this text fit that box", and the
 * only honest answer is a picture at the resolutions players actually use.
 *
 * This captures them automatically so the human review is *looking*, not
 * *producing*. It deliberately does not assert anything about appearance:
 * a screenshot diff would encode today's defects as the expected result. The
 * output is evidence for a person; the review verdict stays theirs.
 *
 * Sizes match the display plan's targets: the 960x540 authoring space, exact 2x
 * and 4x, and the Steam Deck panel, which is the one that is not an integer
 * multiple and so exercises the fill path.
 */
const VIEWPORTS = [
  { name: "960x540", width: 960, height: 540 },
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "3840x2160", width: 3840, height: 2160 },
  { name: "1280x800-deck", width: 1280, height: 800 },
];

/**
 * Each entry is a screen a defect has been filed against, or one a reviewer has
 * to sign off before release. Routes are URL-addressable by design — every
 * screen here boots from a single URL, which is what makes this cheap.
 */
const SCREENS = [
  { id: "floor-kit-affinity", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&floorpilot=kit&transformation=gravity-adept", note: "Expanded floor kit and real affinity HUD" },
  { id: "affinity-details", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&transformation=gravity-adept&pausepreview=build", keys: ["ArrowLeft"], note: "Catalogue cost details" },
  { id: "floor-pilot-a", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&floorpilot=a", note: "Quiet floor pilot A; candidate only" },
  { id: "floor-pilot-b", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&floorpilot=b", note: "Quiet floor pilot B; candidate only" },
  { id: "settings", route: "/play/last-bastion/?flow=settings", note: "Grouped settings fit above footer" },
  { id: "build", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&pausepreview=build", note: "Paged build inspection" },
  { id: "affinity", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061&pausepreview=build", keys: ["ArrowLeft"], note: "Affinity thresholds and consequences" },
  { id: "title", route: "/play/last-bastion/?screen=title", note: "LB-05 menu title inside its plate" },
  { id: "menu", route: "/play/last-bastion/?flow=menu", note: "three ways to play, player-facing card copy" },
  { id: "map", route: "/play/last-bastion/?screen=map&mapseed=2026", note: "LB-07 map quality, LB-08 armed route; fixed seed for comparable captures" },
  { id: "gallery-marine", route: "/play/last-bastion/?mode=gallery", note: "LB-04 Marine helmet registration across 12 poses" },
  { id: "combat", route: "/play/last-bastion/?screen=game&theme=bastion-standard&seed=61061", note: "LB-01 projectiles, HUD safe area" },
  // ?summarydemo=1 populates a representative summary. Without it the debrief
  // renders its empty state, which is worth capturing but is not the screen the
  // defects live on.
  { id: "debrief", route: "/play/last-bastion/?screen=summary&summarydemo=1", note: "QA-09 run identity, debrief focus" },
  { id: "debrief-daily", route: "/play/last-bastion/?screen=summary&summarydemo=daily", note: "Daily Drop result, streak, share action" },
  { id: "debrief-empty", route: "/play/last-bastion/?screen=summary", note: "empty-state debrief" },
  { id: "event", route: "/play/last-bastion/?screen=event-lab", note: "event copy layout" },
  // LB-06's screen. Character select is shell state rather than a URL, so it is
  // reached the way a player reaches it: Enter from the title, then Enter again
  // on the menu's first-visit focus (Quick Drop).
  {
    id: "character-select",
    route: "/play/last-bastion/?screen=title",
    keys: ["Enter", "Enter"],
    note: "LB-06 perk tiles inside their container",
  },
  // The locked Tactician: the longest dossier in the catalogue, and the case the
  // §5.4 overflow audit caught running 51px past the PERK heading.
  {
    id: "character-select-tactician",
    route: "/play/last-bastion/?screen=title",
    keys: ["Enter", "Enter", "ArrowRight", "ArrowRight", "ArrowRight"],
    note: "longest hero dossier, locked",
  },
];

// The local calendar day, not toISOString()'s UTC day: east of Greenwich a
// morning run was filed under yesterday's folder.
const NOW = new Date();
const LOCAL_DAY = `${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}-${String(NOW.getDate()).padStart(2, "0")}`;
const OUT_ROOT = join(
  "play", "last-bastion", "playtest-evidence",
  `${LOCAL_DAY}-screens-auto`,
);

test.describe("Last Bastion screenshot matrix", () => {
  test.describe.configure({ mode: "serial" });

  for (const viewport of VIEWPORTS) {
    for (const screen of SCREENS) {
      test(`${screen.id} at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(screen.route);
        await page.waitForSelector("#game-root canvas", { state: "visible", timeout: 60_000 });
        // Wait for the actual scene. The canvas exists while assets are still loading.
        if (screen.id.startsWith("character-select")) {
          await page.waitForFunction(() => window.__shellState?.screen === "title");
          await page.keyboard.press("Enter");
          await page.waitForFunction(() => window.__shellState?.screen === "menu" && window.__shellAssetsReady);
          await page.keyboard.press("Enter");
          await page.waitForFunction(() => window.__shellState?.screen === "character-select" && window.__shellAssetsReady);
          const hero = page.getByLabel("Hero", { exact: true });
          for (const key of screen.keys.slice(2)) {
            const before = await hero.inputValue();
            await page.keyboard.press(key);
            await expect(hero).not.toHaveValue(before);
          }
        } else if (["title", "menu", "settings"].includes(screen.id)) {
          await page.waitForFunction(id => window.__shellState?.screen === id && window.__shellAssetsReady, screen.id);
        } else if (screen.id === "map") {
          await page.waitForFunction(() => window.__expeditionState?.seed === 2026);
        } else if (screen.id === "gallery-marine") {
          await page.waitForFunction(() => window.__galleryReview?.pageCount > 0);
        } else if (screen.id === "debrief-empty") {
          // The empty scene returns before the summary navigation hook exists.
          await page.waitForLoadState("networkidle");
        } else if (screen.id.startsWith("debrief")) {
          await page.waitForFunction(() => Number.isInteger(window.__runSummaryNavigation?.selectedIndex));
        } else if (screen.id === "event") {
          await page.waitForFunction(() => window.__encounterEventLab);
        } else if (screen.id === "build" || screen.id.startsWith("affinity")) {
          await page.waitForFunction(() => window.__buildInspection?.page === 0);
          if (screen.keys) {
            await page.keyboard.press(screen.keys[0]);
            await page.waitForFunction(() => window.__buildInspection?.title.startsWith("TRANSFORMATION AFFINITY"));
          }
        } else {
          await page.waitForFunction(() => window.__combatAccessibilityAudit);
        }
        await waitForPaint(page);
        mkdirSync(OUT_ROOT, { recursive: true });
        await page.screenshot({
          path: join(OUT_ROOT, `${screen.id}-${viewport.name}.png`),
          // Full page would capture the letterbox as page background; the canvas
          // box is what a player sees and what a defect lives in.
          clip: await page.locator("#game-root canvas").boundingBox() ?? undefined,
        });
      });
    }
  }
});
