(() => {
  const byId = id => document.getElementById(id);
  const format = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  function amount(id, value) {
    byId(id).textContent = format.format(value).replace(/\.00$/, '');
  }

  function estimate(hours) {
    const overhead = 3 * (600 / hours);
    const cost = 18 + 3 * 30 + overhead;
    const target = cost / 0.8;
    const gross = (target + 0.15) / (1 - 0.026);
    amount('overhead', overhead);
    amount('cost', cost);
    amount('target', target);
    amount('gross', gross);
    amount('price', Math.ceil(gross));
    byId('hour-note').textContent = hours === 100
      ? 'Try a quieter month. The same bills have to be covered by fewer jobs.'
      : 'At ' + hours + ' hours, each hour carries ' + format.format(600 / hours) +
        ' of bills. Check whether this month is typical before changing your price.';
  }

  function bakery(sold) {
    byId('unsold').textContent = 500 - sold;
    amount('waste', (500 - sold) * 1.2);
    amount('per-loaf', 600 / sold);
  }

  const book = byId('practice');
  function range(id, update) {
    const input = byId(id);
    const render = () => {
      byId(id + '-shown').value = input.value;
      update(input.valueAsNumber);
    };
    input.addEventListener('input', render);
    book.querySelectorAll('[data-' + id + ']').forEach(button => {
      button.addEventListener('click', () => {
        input.value = button.dataset[id];
        render();
      });
    });
    render();
  }
  range('hours', estimate);
  range('sold', bakery);

  const choices = book.querySelectorAll('[data-invoice]');
  choices.forEach(button => button.addEventListener('click', () => {
    choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    book.querySelectorAll('[data-outcome]').forEach(result => {
      result.hidden = result.dataset.outcome !== button.dataset.invoice;
    });
  }));

  function openCase() {
    const target = byId(location.hash.slice(1));
    if (target && target.tagName === 'DETAILS' && book.contains(target)) {
      target.open = true;
      target.scrollIntoView({block:'start'});
    }
  }
  window.addEventListener('hashchange', openCase);
  openCase();
})();
