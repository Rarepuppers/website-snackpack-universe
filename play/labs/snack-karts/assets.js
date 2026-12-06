export function assetURL(path) {
  return globalThis.snackKartsAssets?.[path] ?? new URL(path, document.baseURI).href;
}

export async function loadAsset(path, kind = 'arrayBuffer') {
  const response = await fetch(assetURL(path));
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response[kind]();
}
