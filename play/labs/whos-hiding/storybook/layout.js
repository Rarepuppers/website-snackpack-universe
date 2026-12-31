export const layout = `<main>
  <header>
    <a class="button exit" href="../" aria-label="Back to Who’s Hiding">Back</a>
    <h1><small id="mission">Storybook</small> <span class="place">Bakery Hills Harvest Fair</span></h1>
    <button class="button chapter-menu" id="places" type="button">Places</button>
    <button class="status" id="count" type="button" disabled>0 / 10</button>
    <button class="icon-button star" id="gold" type="button" aria-label="Golden snack clue">☆</button>
  </header>
  <section id="scene" tabindex="0" aria-label="Illustrated fair. Drag or use arrow keys to pan, use plus and minus to zoom, press Enter to search the centre, or hold a spot to magnify it." aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight + - Enter">
    <div id="world">
      <img id="art" alt="" draggable="false">
      <div id="region" hidden></div>
      <div id="reactions" aria-hidden="true"></div>
      <div id="markers" aria-hidden="true"></div>
    </div>
    <div id="lens" aria-hidden="true" hidden></div>
    <div class="crosshair" aria-hidden="true">+</div>
    <button id="area" class="button" hidden>Show area</button>
    <button id="edge" hidden>Orchard →</button>
    <output id="notice" role="status" aria-live="polite"></output>
  </section>
  <footer>
    <div class="tools">
      <button id="hint" class="button" type="button">Hint</button>
      <button id="loupe" class="button" type="button" aria-pressed="false" aria-label="Toggle centre magnifier">Loupe</button>
      <button id="zoom-out" class="icon-button" type="button" aria-label="Zoom out">−</button>
      <button id="fit-page" class="button" type="button" hidden>Fit page</button>
      <button id="zoom-in" class="icon-button" type="button" aria-label="Zoom in">+</button>
    </div>
    <ul id="tray" aria-label="Who to find"></ul>
  </footer>
</main>
<dialog id="result" aria-labelledby="result-title">
  <h2 id="result-title">Hunt complete</h2>
  <div id="souvenir" hidden></div><p id="summary"></p>
  <div class="actions">
    <button class="button primary" id="explore" type="button">Keep exploring</button>
    <button class="button" id="replay" type="button">Play again</button>
    <a class="button" id="next-chapter" href="?place=honey-harbour">Next place</a>
  </div>
</dialog>
<dialog id="preview" aria-labelledby="preview-title">
  <h2 id="preview-title">There’s more to find</h2>
  <p id="preview-copy"></p>
  <div class="actions">
    <button class="button primary" id="preview-more" type="button">See Full Game and price</button>
    <button class="button" id="preview-back" type="button">Back</button>
  </div>
</dialog>
<dialog id="chapters" aria-labelledby="chapters-title">
  <h2 id="chapters-title">Storybook places</h2>
  <nav id="chapter-list" aria-label="Storybook places"></nav>
  <form method="dialog"><button class="button" type="submit" autofocus>Keep playing</button></form>
</dialog>
`;
