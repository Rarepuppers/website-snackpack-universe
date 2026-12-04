import { Renderer } from "../render3d.js";
import { loadAssets } from "../assets.js";
import { createSurvival } from "./rush-survival.mjs";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const variant = params.get("prototype") || "survival";
const allowed = params.get("dev") === "1" && params.get("rush") === "1" &&
  ["survival", "basket", "cyclone"].includes(variant);
const names = { survival: "Standard playtest", basket: "Gift Basket playtest", cyclone: "Cyclone playtest" };
const key = "sp_rush_survival_" + variant;
const read = name => {
  try { return JSON.parse(localStorage.getItem(key + name)); } catch { return null; }
};
const write = (name, value) => {
  try { localStorage.setItem(key + name, JSON.stringify(value)); } catch { /* Continue offline in memory. */ }
};

if (!allowed) {
  $("controls").textContent = "Rush Survival playtests are closed.";
} else {
  const SD = window.SnackDrop;
  const view = new Renderer($("view"), { strongerGuides: true });
  loadAssets(() => view.refreshAssets());
  $("variant").textContent = names[variant] + " · Pantry Box";
  let saved = read("_resume"), run, time = 0, last = 0, aim = 0, input = {}, active = false;
  let lastCue = "", lastInterval = 0;
  $("continue").hidden = !saved;

  function checkpoint() {
    if (run?.game.status === "playing") write("_resume", run.snapshot());
  }
  function start(stash) {
    const length = stash?.start ?? Number($("start").value);
    run = createSurvival(SD, { seed: stash?.seed ?? Math.floor(Math.random() * 0x7fffffff), start: length, variant, stash });
    view.reset(run.game);
    view.setContainer("pantry");
    aim = run.state.aim;
    active = true;
    lastCue = "";
    lastInterval = run.state.interval;
    $("start-label").hidden = $("new").hidden = $("continue").hidden = true;
    $("pause").hidden = $("swap").hidden = false;
    $("basket-controls").hidden = variant !== "basket";
    $("cyclone").hidden = variant !== "cyclone";
    $("result").textContent = "";
    checkpoint();
  }
  function togglePause(paused) {
    if (!run || run.game.status !== "playing") return;
    active = !paused;
    input = {};
    time = 0;
    run.setPaused(paused);
    $("pause").textContent = paused ? "Resume" : "Pause";
    if (paused) checkpoint();
  }
  function finish() {
    active = false;
    write("_resume", null);
    const state = run.state;
    const score = { ticks: state.elapsed, points: run.game.score, completed: Date.now() };
    const lastBest = read("_best");
    if (run.snapshot().start === 5 && (!lastBest || score.ticks > lastBest.ticks ||
        (score.ticks === lastBest.ticks && score.points > lastBest.points))) write("_best", score);
    const best = read("_best");
    $("result").textContent = `${(state.elapsed / 60).toFixed(1)} s · ${score.points} points · ${state.manual} manual · ${state.auto} auto · fastest ${state.fastest / 60} s${best ? ` · standard best ${(best.ticks / 60).toFixed(1)} s` : ""}`;
    $("start-label").hidden = $("new").hidden = false;
    $("pause").hidden = $("swap").hidden = $("basket-controls").hidden = $("cyclone").hidden = true;
  }
  function render() {
    const state = run.state;
    $("timer").style.setProperty("--remaining", `${100 * state.left / state.interval}%`);
    $("timer").dataset.final = String(state.left <= 60);
    $("timer").firstElementChild.textContent = (state.left / 60).toFixed(1);
    const cue = state.interval < lastInterval ? `Pace increased to ${state.interval / 60} seconds.` :
      state.left <= 60 ? "Final second before the snack drops." : "";
    if (cue !== lastCue) $("cue").textContent = lastCue = cue;
    lastInterval = state.interval;
    $("swap").disabled = !state.swap || !!state.action;
    $("basket").disabled = $("cyclone").disabled = !state.charge || !!state.action;
    $("confirm").hidden = $("cancel").hidden = !run.pendingBasket;
    $("preview").textContent = run.pendingBasket?.map(slot => SD.TIERS[slot.tier].name + " · lane " + (slot.lane + 1)).join(" / ") || "";
    view.draw(run.game, SD.STEP, active);
  }
  function frame(now) {
    const elapsed = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (run) {
      if (active) {
        time += elapsed;
        while (time >= SD.STEP && active) {
          view.beforeStep(run.game);
          const spent = run.state.manual + run.state.auto;
          run.step({ aim, ...input });
          input = {};
          for (const event of run.game.events) view.onEvent(event);
          run.game.events.length = 0;
          if (run.game.status === "over") finish();
          else if (spent !== run.state.manual + run.state.auto || run.state.elapsed % 60 === 0) checkpoint();
          time -= SD.STEP;
        }
      }
      render();
    }
    requestAnimationFrame(frame);
  }
  $("new").onclick = () => start(null);
  $("continue").onclick = () => { try { start(saved); } catch { start(null); } };
  $("pause").onclick = () => togglePause(active);
  $("swap").onclick = () => { if (active) input.swap = true; };
  $("basket").onclick = () => { if (active) { run.armBasket(Number($("lanes").value)); checkpoint(); } };
  $("confirm").onclick = () => { if (active) { run.confirmBasket(); checkpoint(); } };
  $("cancel").onclick = () => { run.cancelBasket(); checkpoint(); };
  $("cyclone").onclick = () => { if (active && run.cyclone()) checkpoint(); };
  $("view").addEventListener("pointermove", event => { if (active) aim = view.worldX(event.clientX, event.clientY); });
  $("view").addEventListener("pointerup", event => {
    if (!active || !event.isPrimary) return;
    aim = view.worldX(event.clientX, event.clientY);
    input.manual = true;
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) togglePause(true); });
  window.addEventListener("pagehide", checkpoint);
  requestAnimationFrame(frame);
}
