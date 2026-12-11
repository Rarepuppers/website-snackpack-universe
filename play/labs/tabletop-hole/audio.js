import { assets, assetURL } from "./assets.js";

const swallows = ["tiny","small","medium","big","huge"];
const swallowVariations = ["", "_a", "_b"];
export class GameAudio {
  constructor(enabled) {
    this.enabled = enabled;
    this.track = "menu";
    this.buffers = new Map();
    this.loading = new Map();
    this.lastPop = -Infinity;
    this.swallowCount = 0;
    this.musicPosition = 0;
    this.suspended = document.hidden;
    this.layers = new Map();
    this.frenzy = false;
  }

  unlock() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (!this.enabled) return;
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.context = new Context();
      this.master = this.context.createGain();
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 0;
      limiter.ratio.value = 16;
      limiter.attack.value = .002;
      this.master.connect(limiter).connect(this.context.destination);
      void assets.then(({audio}) => {
        for (const name of Object.keys(audio?.sfx || {})) void this.buffer("sfx",name);
      }).catch(() => {});
    }
    void this.context.resume().then(() => this.updateMusic()).catch(() => {});
  }

  setEnabled(value) {
    this.enabled = value;
    if (this.master) this.master.gain.value = value ? 1 : 0;
    if (value) this.unlock();
    else { this.stopMusic(); this.stopLayers(); }
  }

  setSuspended(value) {
    this.suspended = value;
    if (value) { this.stopMusic(); this.stopLayers(); }
    else if (this.enabled && this.context) {
      void this.context.resume().then(() => this.updateMusic()).catch(() => {});
    }
  }

  select(name) {
    if (this.track !== name) {
      this.stopMusic();
      this.stopLayers();
      this.frenzy = false;
      this.track = name;
      this.musicPosition = 0;
    }
    void this.updateMusic();
  }

  stopMusic() {
    if (!this.music) return;
    const { node, start, offset } = this.music;
    this.musicPosition = (offset + this.context.currentTime - start) % node.buffer.duration;
    node.stop();
    this.music = null;
  }

  async buffer(group, name) {
    const id = group + "/" + name;
    if (this.buffers.has(id)) return this.buffers.get(id);
    if (!this.loading.has(id)) {
      this.loading.set(id, assets.then(async ({audio}) => {
        const path = audio?.[group]?.[name];
        if (!path) return null;
        const res = await fetch(assetURL(path));
        if (!res.ok) throw new Error("Audio: " + res.status);
        const decoded = await this.context.decodeAudioData(await res.arrayBuffer());
        this.buffers.set(id,decoded);
        return decoded;
      }).catch(() => null));
    }
    return this.loading.get(id);
  }

  setFrenzy(active) {
    if (this.frenzy === active) return;
    this.frenzy = active;
    if (!active) this.stopLayer("frenzy");
    else void this.updateLayers();
  }

  stopLayer(name) {
    const node = this.layers.get(name);
    if (!node) return;
    this.layers.delete(name);
    const now = this.context.currentTime;
    node.mixGain.gain.setTargetAtTime(0,now,.04);
    node.stop(now+.16);
  }

  stopLayers() {
    for (const name of this.layers.keys()) this.stopLayer(name);
  }

  async updateLayers() {
    if (!this.active() || this.track === "menu") return;
    const track = this.track;
    const ambient = {bakery_hills:"bakery",honey_harbour:"harbour",chilli_ridge:"ridge",christmas:"bakery"}[track];
    const wanted = [...(ambient ? [ambient] : []),...(this.frenzy ? ["frenzy"] : [])];
    await Promise.all(wanted.map(async name => {
      if (this.layers.has(name)) return;
      const buffer = await this.buffer("ambient",name);
      if (!buffer || !this.active() || this.track !== track || this.layers.has(name) ||
          (name === "frenzy" && !this.frenzy)) return;
      this.layers.set(name,this.start(buffer,name === "frenzy" ? .28 : .42,1,true));
    }));
  }

  duck() {
    if (!this.active() || !this.music) return;
    const gain = this.music.node.mixGain.gain, now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(.22,now,.027);
    gain.setTargetAtTime(.41,now+.32,.17);
  }

  async updateMusic() {
    if (!this.active()) return;
    void this.updateLayers();
    if (this.music) return;
    const track = this.track;
    const decoded = await this.buffer("music",track);
    if (!decoded || !this.active() || this.track !== track || this.music) return;
    const node = this.start(decoded,.41,1,true,this.musicPosition);
    this.music = { node, start:this.context.currentTime, offset:this.musicPosition };
  }

  active() {
    return this.enabled && !this.suspended && this.context?.state === "running";
  }

  start(buffer, volume, speed = 1, loop = false, offset = 0) {
    const node = this.context.createBufferSource();
    const gain = this.context.createGain();
    gain.gain.value = volume;
    node.mixGain = gain;
    node.buffer = buffer;
    node.playbackRate.value = speed;
    node.loop = loop;
    node.connect(gain).connect(this.master);
    node.onended = () => { node.disconnect(); gain.disconnect(); };
    node.start(0,offset);
    return node;
  }

  play(name, speed = 1, delay = 0) {
    if (!this.active()) return;
    const decoded = this.buffers.get("sfx/"+name);
    if (!decoded) return;
    const quiet = {tap:.28,bump:.22,tick:.25,toy_wind:.44,toy_bonk:.46};
    const volume = quiet[name] ?? (name.startsWith("star_") ? .62 : .79);
    if (delay) {
      setTimeout(() => { if (this.active()) this.start(decoded,volume,speed); },delay);
    } else this.start(decoded,volume,speed);
  }

  swallow(type, size, mass) {
    const now = this.context?.currentTime ?? -Infinity;
    if (now - this.lastPop < .035 || !this.active()) return;
    this.lastPop = now;
    const tier = ({ tuktuk:4, windmill:4, cottage:3, oak:3 })[type] ??
      (mass > 3 ? 3 : mass > .7 ? 2 : mass > .07 ? 1 : 0);
    const base = "swallow_" + swallows[tier];
    const suffix = swallowVariations[this.swallowCount++ % swallowVariations.length];
    const sample = this.buffers.get("sfx/" + base + suffix) || this.buffers.get("sfx/" + base);
    if (sample) this.start(sample,[.45,.55,.65,.75,.79][tier],1.18 - Math.min(1,size)*.36);
  }
}
