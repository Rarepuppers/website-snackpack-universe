(function () {
  "use strict";

  const activity = document.querySelector("[data-first-sounds]");
  if (!activity) return;

  const words = (activity.dataset.words || "tap pat sit").split(" ");
  const letters = [...activity.querySelectorAll("[data-sound-letter]")];
  const status = activity.querySelector("[data-sound-status]");
  const next = activity.querySelector("[data-sound-next]");
  let round = 0;
  let position = 0;

  function showWord() {
    position = 0;
    letters.forEach((button, index) => {
      button.textContent = words[round][index];
      button.setAttribute("aria-pressed", "false");
      button.classList.remove("btn-primary");
    });
    status.textContent = "Word " + (round + 1) + " of " + words.length + ". Start on the left.";
    next.disabled = true;
    next.textContent = round === words.length - 1 ? "Start again" : "Next word";
  }

  letters.forEach((button, index) => button.addEventListener("click", () => {
    if (index < position) return;
    if (index > position) {
      status.textContent = "Say the sounds in order from left to right.";
      return;
    }
    button.setAttribute("aria-pressed", "true");
    button.classList.add("btn-primary");
    position++;
    if (position === letters.length) {
      status.textContent = "Blend the sounds. Read: " + words[round] + ".";
      next.disabled = false;
    } else {
      status.textContent = "Say that sound, then tap the next letter.";
    }
  }));

  next.addEventListener("click", () => {
    round = (round + 1) % words.length;
    showWord();
    letters[0].focus();
  });

  showWord();
  activity.hidden = false;
})();
