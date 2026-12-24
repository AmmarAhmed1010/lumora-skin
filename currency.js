(() => {
  const currencies = [
    {code:'AUD', flag:'au', symbol:'A$'}, {code:'CAD', flag:'ca', symbol:'C$'},
    {code:'EUR', flag:'eu', symbol:'€'}, {code:'GBP', flag:'gb', symbol:'£'},
    {code:'SEK', flag:'se', symbol:'kr'}, {code:'USD', flag:'us', symbol:'$'},
    {code:'PKR', flag:'pk', symbol:'Rs.'}
  ];
  const picker = document.querySelector('.currency-picker');
  if (!picker) return;
  const toggle = picker.querySelector('.currency-toggle');
  const panel = picker.querySelector('.currency-panel');
  const list = picker.querySelector('.currency-list');
  const status = picker.querySelector('.currency-status');
  list.innerHTML = currencies.map(item => '<button type="button" class="currency-option" data-currency="' + item.code + '" aria-pressed="false"><img src="assets/flags/' + item.flag + '.svg" alt=""><span>' + item.code + ' (' + item.symbol + ')</span></button>').join('');
  const options = [...list.querySelectorAll('button')];
  function update() {
    const code = window.LumoraCurrency.code;
    const item = currencies.find(entry => entry.code === code);
    toggle.querySelector('img').src = 'assets/flags/' + item.flag + '.svg';
    toggle.querySelector('.currency-code').textContent = code;
    toggle.setAttribute('aria-label', 'Choose currency, current currency ' + code);
    options.forEach(option => option.setAttribute('aria-pressed', String(option.dataset.currency === code)));
    const rates = window.LumoraCurrency.config?.rates;
    const date = new Date(rates?.updated);
    status.textContent = code === 'PKR' ? 'Fixed rate · $1 = Rs. 276.50' : rates?.source === 'Exchange Rate API' && !Number.isNaN(date.getTime())
      ? 'Rates · ' + date.toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
      : 'Reference rates';
    document.querySelectorAll('[data-usd-amount]').forEach(el => el.textContent = window.LumoraCurrency.format(Number(el.dataset.usdAmount)));
  }
  function close(returnFocus = false) {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => {
    if (!panel.hidden) { close(); return; }
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    const selected = options.find(option => option.dataset.currency === window.LumoraCurrency.code);
    selected.focus({preventScroll:true});
    panel.scrollTop = Math.max(0, selected.offsetTop - panel.clientHeight + selected.offsetHeight + 8);
  });
  list.addEventListener('click', event => {
    const option = event.target.closest('[data-currency]');
    if (!option) return;
    window.LumoraCurrency.change(option.dataset.currency);
    close(true);
  });
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) { event.stopPropagation(); close(true); return; }
    if (panel.hidden || !['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const index = options.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : Math.max(0,Math.min(options.length - 1,index + (event.key === 'ArrowDown' ? 1 : -1)));
    options[next].focus();
  });
  document.addEventListener('click', event => { if (!picker.contains(event.target)) close(); });
  document.addEventListener('lumora:currencychange', update);
  update();
})();
