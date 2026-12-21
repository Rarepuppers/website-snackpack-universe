// Shared by the web and Vol 1. Each engine retains its own card representation.
(function () {
  function targets(cards, source, tableau, foundations, canStack, canHome) {
    const columns = [], homes = [];
    if (cards.length) {
      tableau.forEach((pile, i) => {
        if (i !== source && canStack(cards[0], pile[pile.length - 1])) columns.push(i);
      });
      if (cards.length === 1) foundations.forEach((pile, i) => {
        if (canHome(cards[0], pile, i)) homes.push(i);
      });
    }
    // Empty ace slots in the app are interchangeable. Different columns are not.
    const automatic = columns.length + Number(homes.length > 0) === 1
      ? homes.length ? { home: homes[0] } : { column: columns[0] }
      : null;
    return { columns, homes, automatic };
  }
  if (typeof module !== 'undefined') module.exports = { targets };
  else window.SnackPackKlondike = { targets };
})();
