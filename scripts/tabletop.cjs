// Opt in per edition so card tables sharing the same engines stay unchanged.
const ports = 'surakarta bagh-chal hnefatafl senet royal-game-of-ur chinese-checkers ludo mexican-train battleships sea-battle shut-the-box farkle go xiangqi oware hus pig bunco ship-captain-crew liars-dice fox-and-geese hex tock'.split(' ')
const classics = ['mancala','nine-mens-morris','dominoes']
const arcade = ['backgammon','snakes-and-ladders','five-dice','chess','checkers','reversi']
function assets(id){
  if(![...ports,...classics,...arcade].includes(id))return ''
  return '<link rel="stylesheet" href="/play/tabletop/table.css"><script defer src="/play/tabletop/table.js" data-edition="'+id+'"></script>\n'
}
module.exports={assets,ports,classics,arcade}
