import { prepareArcade } from "./game/save/ArcadeSave";
import Phaser from "phaser";
import "./style.css";
import "./siege.css";
import { createGameConfig } from "./game/config";
import { limitCombatResolution, planDisplayPresentation } from "./game/rendering/DisplayPresentation";
import { publishDisplayPresentation } from "./game/rendering/DisplayPresentationRuntime";
import { applyDirectDisplayPresentation } from "./game/rendering/DirectDisplayPresentation";
import { applyDisplayCalibration } from "./game/rendering/DisplayCalibrationRuntime";
import { initializePlatformAdapter } from "./game/platform/PlatformRuntime";
import { initializeCloudSaveRuntime } from "./game/platform/CloudSaveRuntime";
import { initializeAchievementRuntime } from "./game/platform/AchievementRuntime";
import { initializeSteamInputRuntime } from "./game/platform/SteamInputRuntime";
import { initializeDesktopDisplayRuntime, type DesktopDisplayWindow } from "./game/rendering/DesktopDisplayRuntime";
import type { SteamworksWindow } from "./game/platform/HostPlatform";
import { registerDisplayScaleReapply, setUiDeviceScale } from "./game/rendering/DisplayScaling";
import { createLocalSaveStore } from "./game/save/SaveStorage";
import { resolveSceneRoute } from "./game/SceneRoute";
import { loadInitialScene } from "./game/loadInitialScene";
import { startPlayerFunnel } from "./game/telemetry/FunnelTransport";
import { publishPlayerFunnel } from "./game/telemetry/PlayerFunnelRuntime";
import { awaitTouchNotice } from "./game/platform/TouchNotice";

// A direct Last Bastion visit must install the root arcade worker itself. The
// desktop host uses a custom protocol, so registration is limited to HTTP(S).
if ((location.protocol === "https:" || location.protocol === "http:") && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

/**
 * Snaps the canvas to whole physical pixels. `?size=` previews the planned
 * game-size setting (100–300); it is a review hook until the settings screen
 * owns the preference.
 */
function applyDisplayScale(target: Phaser.Game, useWorldPresentation: boolean): void {
  const requested = Number(new URLSearchParams(window.location.search).get("size"));
  const savedSettings = createLocalSaveStore(window).load().settings;
  applyDisplayCalibration(document, target.canvas, savedSettings);
  const savedSize = savedSettings.displaySizePercent;
  const sizePercent = Number.isFinite(requested) && requested >= 50 && requested <= 300 ? requested : savedSize;
  const sizeMultiplier = Number.isFinite(sizePercent) && sizePercent >= 50 && sizePercent <= 300
    ? sizePercent / 100
    : 1;
  if (useWorldPresentation) {
    const presentation = limitCombatResolution(planDisplayPresentation({
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      sizeMultiplier,
      requestedMode: savedSettings.presentationMode,
    }),savedSettings.combatResolution);
    setUiDeviceScale(presentation.renderDeviceScale);
    publishDisplayPresentation(presentation);
    // Before PrototypeScene registers its RenderTexture adapter, retain the
    // logical backing store and merely size its CSS box. The adapter receives
    // this same plan immediately after Scene.create() and installs the real
    // physical backing store without changing construction coordinates.
    if (target.scale.width === 960 && target.scale.height === 540) {
      target.scale.setZoom(presentation.worldRect.width / 960);
    }
    return;
  }
  const presentation = planDisplayPresentation({
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    sizeMultiplier,
    requestedMode: savedSettings.presentationMode,
  });
  setUiDeviceScale(presentation.renderDeviceScale);
  applyDirectDisplayPresentation(target, presentation);
}

/**
 * devicePixelRatio is not stable: it can settle after boot and it changes when
 * the window moves to a monitor with different scaling. Without this the
 * canvas keeps a zoom computed for the wrong ratio and lands on fractional
 * physical pixels, which is exactly what softens the picture.
 */
function trackDevicePixelRatio(onChange: () => void): void {
  window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
    "change",
    () => {
      onChange();
      trackDevicePixelRatio(onChange);
    },
    { once: true },
  );
}

async function boot(): Promise<Phaser.Game> {
  const params = new URLSearchParams(window.location.search);
  const route = resolveSceneRoute(params);
  // T2.2 is the default combat presentation. Keep an explicit rollback hook
  // while the wider T2.3/T3 display work lands; non-combat scenes retain the
  // existing direct-canvas path.
  const useWorldPresentation = route === "combat" && params.get("rendertexture") !== "0";
  const initialScene = await loadInitialScene(route);
  const frameCap = createLocalSaveStore(window).load().settings.frameCap;
  return new Phaser.Game({
    ...createGameConfig(initialScene, frameCap),
    callbacks: {
      // postBoot runs after Phaser's own scale setup, so our zoom survives.
      postBoot: (booted) => {
        window.dispatchEvent(new Event("last-bastion-ready"));
        const apply = () => applyDisplayScale(booted, useWorldPresentation);
        apply();
        requestAnimationFrame(apply);
        window.setTimeout(apply, 250);
        trackDevicePixelRatio(apply);
        window.addEventListener("resize", apply);
        // Settings screens change displaySizePercent; without this the canvas
        // would not resize until the next window resize or reload.
        registerDisplayScaleReapply(apply);
      },
    },
  });
}

async function start(): Promise<Phaser.Game|null> {
  // Reported before any scene loads (and before the touch notice), so the
  // denominator counts arrivals rather than arrivals that got far enough to
  // render. Session-scoped internally, so the title -> map -> combat -> debrief
  // page loads of one visit count once. Analytics never block boot.
  try {
    publishPlayerFunnel(startPlayerFunnel(window));
  } catch {
    // A storage or script failure must cost us a counter, never the game.
  }
  await awaitTouchNotice(window);
  const adapter = initializePlatformAdapter(window as unknown as SteamworksWindow);
  if (adapter.kind === "browser") await prepareArcade().catch(() => undefined);
  await initializeSteamInputRuntime(window as unknown as SteamworksWindow);
  await initializeDesktopDisplayRuntime(window as unknown as DesktopDisplayWindow);
  // Steam reconciliation completes before scenes read LocalSaveStore. Browser
  // builds skip immediately, and offline Steam failures preserve the local save.
  await initializeCloudSaveRuntime(window, adapter);
  await initializeAchievementRuntime(window, adapter, createLocalSaveStore(window).load());
  if(new URLSearchParams(location.search).get("exodus")==="1"){
    const {openBridge}=await import("./game/exodus/Bridge");
    openBridge(createLocalSaveStore(window));
    window.dispatchEvent(new Event("last-bastion-ready"));
    return null;
  }
  return boot();
}

const game = start().catch(() => {
  window.dispatchEvent(new Event("last-bastion-boot-failed"));
  return null;
});
export default game;
