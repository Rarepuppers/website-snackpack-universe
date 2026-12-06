// The offline shell adds this marker to the exact exported HTML. The web
// review preview has no native payment or progress bridge.
export async function nativeSession(storage, onMessage) {
  if (!document.querySelector('meta[name="neat-pack-native"]')) return null;
  const send = (type, data) => window.ReactNativeWebView?.postMessage(JSON.stringify({type,data}));
  let finish;
  const initialized = new Promise((resolve) => { finish = resolve; });
  let access = false;
  window.NeatPackBridge = {
    start({ save, fullGame, active = true } = {}) {
      if (typeof save==='string') {
        try {
          const device = JSON.parse(save);
          const page = JSON.parse(storage?.getItem('neatpack_save_v1') ?? 'null');
          if (device?.v===1 && Number.isFinite(device.savedAt) &&
              (!page || (page.savedAt ?? 0)<device.savedAt)) storage?.setItem('neatpack_save_v1',save);
        } catch { /* The browser can still keep an in-memory save. */ }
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
  let timeout;
  try {
    await Promise.race([initialized,new Promise((resolve) => { timeout=setTimeout(resolve,3500); })]);
  } finally {
    clearTimeout(timeout);
    clearInterval(retry);
  }
  return { send, get fullGame() { return access; } };
}
