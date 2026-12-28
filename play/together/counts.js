import { ids, newGame } from './catalog.js'

// Count changes in confirmed room snapshots, never a button press or a restored screen.
// A shared device is its own host. Other seats and TV screens never report the round.
export function countRound(previous, current, preview, emit) {
  const { game, g, host, i } = current
  if (preview || !host || i < 0 || !game?.humanPlayed || !ids[g] || !newGame(g)) return
  if (!previous?.game || previous.id !== current.id || previous.round !== current.round ||
      previous.g !== g || previous.game.result) return
  if (!previous.game.humanPlayed) emit(ids[g], 'start')
  if (game.result) emit(ids[g], 'complete')
}
