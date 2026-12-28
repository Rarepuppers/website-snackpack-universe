for (const sample of document.querySelectorAll('.trio-sample')) {
  const choices = sample.querySelector('.trio-answers');
  const reply = sample.querySelector('.trio-result');
  choices.hidden = false;
  choices.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    for (const choice of choices.children) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    reply.textContent = button.dataset.reply;
  });
}
