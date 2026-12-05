// Paths shared by the website and the offline app build.
const embeddedAssets = null;

export const crumbModels = ["roll", "arrow", "sprinkle", "biscuit", "mini", "jelly", "flap"];
export const trayModels = ["chili", "soda", "vortex", "freeze", "popcorn", "shock"];
export const tableArt = {
  bistro: { card: "art/bistro-menu.webp", board: "art/table_bistro_counter_board.webp" },
  picnic: { card: "art/picnic-menu.webp", board: "art/table_picnic_blanket_board.webp" },
  freezer: { card: "art/freezer-menu.webp", board: "art/table_frosty_freezer_board.webp" }
};
export const heroPortraits = {
  corgi: "art/portraits/corgi.webp",
  ted: "art/portraits/ted.webp",
  waffle: "art/portraits/waffle.webp",
  panda: "art/portraits/panda.webp",
  pork: "art/portraits/pork.webp",
  fox: "art/portraits/fox.webp"
};

export const homeArt = tableArt.bistro;
export const proArt = "art/upgrades/pro.webp";
export const portraitFallback = (id) => `art/portraits/fallback/${id}.webp`;
export const upgradeArt = {
  coin: "art/upgrades/coin.webp",
  reroll: "art/upgrades/reroll.webp",
  speed: "art/upgrades/speed.webp",
  trays: Object.fromEntries(trayModels.map((id) => [id, `art/upgrades/tray-${id}.webp`]))
};

export function assetURL(file) {
  return embeddedAssets?.[file] || new URL("assets/" + file, document.baseURI).href;
}

export async function assetBytes(file) {
  const response = await fetch(assetURL(file));
  if (!response.ok) throw new Error("Asset unavailable: " + file);
  return response.arrayBuffer();
}
