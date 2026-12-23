// Only set by the isolated card runner. Shared and weekly sweeps visit every game.
export const cardGames = process.env.SP_CARD_GAMES?.split(',');
