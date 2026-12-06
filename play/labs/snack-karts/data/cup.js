export const TRACK_IDS = ['breakfast-dash', 'sink-spiral', 'toaster-alley', 'stovetop-circuit'];
export const CUP_POINTS = [10, 8, 6, 4, 2, 1];
export const TROPHIES = ['Gold', 'Silver', 'Bronze'];

export function cupStandings(results) {
  const entries = Array.from({ length: 6 }, (_, id) => ({ id, points: 0, wins: 0, last: 6 }));
  for (const order of results) {
    order.forEach((id, position) => {
      const entry = entries[id];
      entry.points += CUP_POINTS[position];
      entry.wins += Number(position === 0);
      entry.last = position;
    });
  }
  return entries.sort((left, right) =>
    right.points - left.points || right.wins - left.wins || left.last - right.last || left.id - right.id);
}
