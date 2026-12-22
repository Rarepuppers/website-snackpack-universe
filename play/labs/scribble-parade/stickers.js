// Ten stand-in stickers drawn in code. Finished art replaces them (see the art brief).
const S = 256, C = 128;
const star = (g, n, r, q, turn = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = turn + i * Math.PI / n, k = i % 2 ? q : r; g.lineTo(C + k * Math.cos(a), C + k * Math.sin(a)); } g.closePath(); };
const dot = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); };
const DRAW = {
  star: ["#ffd23f", g => star(g, 5, 96, 46)],
  heart: ["#ff5c7c", g => { g.beginPath(); g.moveTo(128, 216); g.bezierCurveTo(-10, 118, 62, 18, 128, 82); g.bezierCurveTo(194, 18, 266, 118, 128, 216); g.closePath(); }],
  flower: ["#ff9fd0", g => { g.beginPath(); for (let i = 0; i < 6; i++) dot(g, C + 56 * Math.cos(i * 1.0472), C + 56 * Math.sin(i * 1.0472), 38); }, g => { g.fillStyle = "#ffd23f"; g.beginPath(); dot(g, C, C, 34); g.fill(); }],
  sun: ["#ffb02e", g => star(g, 12, 98, 72)],
  moon: ["#a9b8ff", g => { g.beginPath(); g.arc(116, 128, 90, .75, 5.53); g.arc(168, 128, 70, 4.75, 1.53, true); g.closePath(); }],
  cloud: ["#8fd3ff", g => { g.beginPath(); dot(g, 82, 146, 44); dot(g, 128, 112, 56); dot(g, 178, 142, 46); g.rect(82, 140, 98, 48); }],
  drop: ["#4ab8f0", g => { g.beginPath(); g.moveTo(128, 30); g.bezierCurveTo(230, 160, 180, 222, 128, 222); g.bezierCurveTo(76, 222, 26, 160, 128, 30); g.closePath(); }],
  leaf: ["#7cc84a", g => { g.beginPath(); g.moveTo(52, 204); g.bezierCurveTo(30, 80, 110, 36, 212, 44); g.bezierCurveTo(220, 146, 170, 222, 52, 204); g.closePath(); }, g => { g.beginPath(); g.moveTo(64, 194); g.lineTo(172, 88); g.strokeStyle = "#fff"; g.lineWidth = 9; g.stroke(); }],
  cookie: ["#dba35c", g => { g.beginPath(); dot(g, C, C, 90); }, g => { g.fillStyle = "#5b3420"; g.beginPath(); for (const [x, y] of [[100, 92], [156, 104], [112, 150], [168, 160], [132, 122]]) dot(g, x, y, 13); g.fill(); }],
  bubble: ["#c7a4ff", g => { g.beginPath(); dot(g, C, C, 86); }, g => { g.fillStyle = "#ffffffcc"; g.beginPath(); g.ellipse(98, 92, 24, 14, -.7, 0, 7); g.fill(); }],
};
export const STICKERS = Object.entries(DRAW).map(([id, [colour, path, extra]]) => {
  const c = Object.assign(document.createElement("canvas"), { width: S, height: S }), g = c.getContext("2d"); g.lineJoin = "round";
  path(g); g.lineWidth = 34; g.strokeStyle = "#fff"; g.stroke(); path(g); g.lineWidth = 12; g.strokeStyle = "#4a2c20"; g.stroke(); path(g); g.fillStyle = colour; g.fill(); extra?.(g);
  return { id, art: c, src: c.toDataURL() };
});
