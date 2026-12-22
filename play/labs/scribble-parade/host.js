// The phone app defines window.ScribbleHost before the game runs. On the web there is none.
const native = globalThis.ScribbleHost || null;
let asked = 0;
const waiting = new Map();
if (native) native.reply = (id, value) => { waiting.get(id)?.(value); waiting.delete(id); };

export const isApp = !!native;
export const send = (type, data) => native?.send(type, data);
export const ask = (type, data) => new Promise(done => { const id = ++asked; waiting.set(id, done); native.send(type, { ...data, id }); });
export const buzz = kind => send("haptic", kind);
export const owned = () => native?.fullGame === true;
export const on = (name, run) => { if (native) native[name] = run; };
