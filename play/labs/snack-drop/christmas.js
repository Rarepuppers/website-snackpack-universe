export const CHRISTMAS_EVENT = Object.freeze({
  id: "christmas-2026",
  firstDay: "2026-12-15",
  lastDay: "2027-01-05",
  backdrop: "christmas_workshop",
});

export function christmasOpen(day) {
  return day >= CHRISTMAS_EVENT.firstDay && day <= CHRISTMAS_EVENT.lastDay;
}

const seasonalSnacks = {
  cracker: { id: "christmas_cracker", name: "Iced Gingerbread Square", color: "#b0683d" },
  cookie: { id: "christmas_cookie", name: "Jam Shortbread", color: "#cf963f" },
  donut: { id: "christmas_donut", name: "Wreath Donut", color: "#40866a" },
  hamper: { id: "christmas_hamper", name: "Christmas Hamper", color: "#347252" },
};

export function christmasSnack(tier) { return seasonalSnacks[tier.id]; }
