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
  }

  unlock() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (!this.enabled) return;
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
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
    else this.stopMusic();
  }

  setSuspended(value) {
    this.suspended = value;
    if (value) this.stopMusic();
    else if (this.enabled && this.context) {
      void this.context.resume().then(() => this.updateMusic()).catch(() => {});
    }
  }

  select(name) {
    if (this.track !== name) {
      this.stopMusic();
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

  async updateMusic() {
    if (!this.active() || this.music) return;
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
    const volume = name === "tap" ? .28 : name.startsWith("star_") ? .62 : .79;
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
    const suffix = tier > 0 && tier < 4 ? swallowVariations[this.swallowCount++ % swallowVariations.length] : "";
    const sample = this.buffers.get("sfx/" + base + suffix) || this.buffers.get("sfx/" + base);
    if (sample) this.start(sample,[.45,.55,.65,.75,.79][tier],1.18 - Math.min(1,size)*.36);
  }
}
