// Paths shared by the website and the offline app build.
const embeddedAssets = null;

export const crumbModels = ["roll", "arrow", "sprinkle", "biscuit", "mini", "jelly", "flap", "kernel", "spitter", "blob", "shot"];
export const trayModels = ["chili", "soda", "vortex", "freeze", "popcorn", "shock"];
export const heroModels = {
  corgi: "corgi-on-the-cob", ted: "ted-e-bear", waffle: "belgian-waffle",
  panda: "panda-cake", pork: "pork-ulele", fox: "foxy-lox"
};
export const tableArt = {
  bistro: { card: "art/bistro-menu.webp", board: "art/table_bistro_counter_board.webp", model: "models/tables/table_bistro_counter.glb", scenery: "models/tables/finish_bistro.glb" },
  picnic: { card: "art/picnic-menu.webp", board: "art/table_picnic_blanket_board.webp", model: "models/tables/table_picnic_blanket.glb", scenery: "models/tables/finish_picnic.glb" },
  freezer: { card: "art/freezer-menu.webp", board: "art/table_frosty_freezer_board.webp", model: "models/tables/table_frosty_freezer.glb", scenery: "models/tables/finish_freezer.glb" }
};

export const banquetArt = {
  board: "art/table_banquet_bistro_board.webp",
  grain: "art/banquet_weave.webp",
  models: Object.fromEntries(["pot", "stand", "jar", "bell", "cherry", "rim"]
    .map((kind) => [kind, `models/banquet/${kind}.glb`]))
};

export const cardIllustration = (id) => `ui/cards/card_${id}.webp`;
export const menuIcon = (id) => `ui/${id}.webp`;
export const tabletopPortrait = (id) => `art/portraits/tabletop/${id}.webp`;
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
