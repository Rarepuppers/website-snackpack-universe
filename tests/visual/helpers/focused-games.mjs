// Full and mixed site runs still visit every applicable game.
export const focusedGames = process.env.SP_FOCUSED_GAMES?.split(',');
export const gameTags = slugs => slugs.map(slug => '@game-' + slug);
