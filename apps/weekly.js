// Run before the directory filters and trailer player bind to the selected app.
(() => {
  const options = [...document.querySelectorAll('.weekly-option')];
  const week = Math.max(0, Math.floor((Date.now() - Date.UTC(2027,0,1)) / 604800000));
  const choice = week % (options.length + 1);
  if (choice) document.querySelector('.weekly').replaceWith(options[choice-1].content);
})();
