// The offline shell adds this marker to the exact exported HTML. The web
// review preview has no native payment or progress bridge.
export async function nativeSession(storage, onMessage) {
  if (!document.querySelector('meta[name="neat-pack-native"]')) return null;
  const send = (type, data) => window.ReactNativeWebView?.postMessage(JSON.stringify({type,data}));
  let finish;
  const initialized = new Promise((resolve) => { finish = resolve; });
  let access = false;
  let started = false;
  // The loopback port changes on cold launch. WebView storage may be
  // unavailable or empty. Always hydrate from the native snapshot first.
  const session = new Map();
  const progress = {
    getItem(key) { return session.get(key) ?? null; },
    setItem(key, value) {
      session.set(key, value);
      try { storage?.setItem(key,value); } catch { /* Native owns persistence. */ }
    },
  };
  window.NeatPackBridge = {
    start({ save, fullGame, active = true } = {}) {
      if (started) return;
      started = true;
      if (typeof save==='string') progress.setItem('neatpack_save_v1',save);
      else {
        try {
          const previous = storage?.getItem('neatpack_save_v1');
          if (previous) session.set('neatpack_save_v1',previous);
        } catch { /* Fresh install without WebView storage. */ }
      }
      access = fullGame===true;
      finish();
      onMessage?.('access',access);
      onMessage?.('active',active);
    },
    entitlement(fullGame) {
      access = fullGame===true;
      onMessage?.('access',access);
    },
    active(active) { onMessage?.('active',active); },
    back() { onMessage?.('back'); },
  };
  // Android and iOS can install the bridge at different points in the page load.
  send('ready');
  const retry = setInterval(() => send('ready'),180);
  // A backgrounded WebView can outlive any fixed deadline. Starting a
  // blank game here would immediately save it over the real snapshot.
  try {
    await initialized;
  } finally {
    clearInterval(retry);
  }
  return { send, progress, get fullGame() { return access; } };
}
