import { image } from "./assets.js";
export const STICKERS = [];
export async function loadStickers() {
  const names = ["star","heart","flower","sun","moon","cloud","drop","leaf","cookie","bubble"];
  const loaded = await Promise.all(names.map(async id => {
    const art = await image("stickers", id + ".webp");
    return { id, art, src: art.src };
  }));
  STICKERS.push(...loaded);
}
