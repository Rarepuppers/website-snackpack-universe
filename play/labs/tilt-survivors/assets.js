// Paths shared by the website and the offline app build.
const embeddedAssets = null;

export const crumbModels = ["roll", "arrow", "sprinkle", "biscuit", "mini", "jelly", "flap"];
export const trayModels = ["chili", "soda", "vortex", "freeze", "popcorn", "shock"];

export function assetURL(file) {
  return embeddedAssets?.[file] || new URL("assets/" + file, document.baseURI).href;
}

export async function assetBytes(file) {
  const response = await fetch(assetURL(file));
  if (!response.ok) throw new Error("Asset unavailable: " + file);
  return response.arrayBuffer();
}
