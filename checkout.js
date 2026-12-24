(() => {
  const $ = selector => document.querySelector(selector);
  const currency = window.LumoraCurrency;
  const select = $('#checkout-currency');
  const button = $('#pay-button');
  const status = $('#checkout-status');
  const summary = $('.summary');
  const layout = $('.checkout-layout');
  const mobileSummary = $('.mobile-summary');
  const compact = matchMedia('(max-width: 760px)');
  function arrangeSummary() {
    mobileSummary.hidden = !compact.matches;
    if (compact.matches) $('#mobile-summary-slot').append(summary);
    else layout.append(summary);
  }
  compact.addEventListener('change', arrangeSummary);
  arrangeSummary();
  const images = {
    'dew-cleanser': 'assets/lumora-edit-cleanser.jpg',
    'cloud-cream': 'assets/lumora-edit-black-cream.jpg',
    'glow-serum': 'assets/lumora-edit-serum.jpg',
    'eye-cream': 'assets/lumora-edit-eye-cream.jpg'
  };
  let cart = {}, coupon = '', quote = null, rateId = '', generation = 0, requestId = '';
  try { cart = JSON.parse(localStorage.getItem('lumora-cart') || '{}'); } catch {}
  try { coupon = JSON.parse(localStorage.getItem('lumora-coupon') || '""'); } catch {}
  if (!['LUMORA10', 'LUXURIES10'].includes(coupon)) coupon = '';
  const items = Object.entries(cart || {}).filter(([, quantity]) => Number.isSafeInteger(quantity) && quantity > 0)
    .map(([id, quantity]) => ({ id, quantity }));
  $('#cancel-notice').hidden = !new URLSearchParams(location.search).has('cancelled');
  function showQuote(data) {
    const lines = $('#summary-lines');
    lines.replaceChildren();
    for (const item of data.lines) {
      const row = document.createElement('div');
      row.className = 'summary-line';
      const image = document.createElement('img');
      image.src = images[item.id] || '';
      image.alt = '';
      const details = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = item.name;
      const quantity = document.createElement('small');
      quantity.textContent = 'Qty ' + item.quantity;
      details.append(name, quantity);
      const price = document.createElement('span');
      price.className = 'line-total';
      price.textContent = currency.formatMinor(item.total);
      row.append(image, details, price);
      lines.append(row);
    }
    $('#summary-subtotal').textContent = currency.formatMinor(data.subtotal);
    $('#discount-row').hidden = !data.discount;
    $('#summary-discount').textContent = '−' + currency.formatMinor(data.discount);
    $('#summary-shipping').textContent = data.shipping ? currency.formatMinor(data.shipping) : 'Complimentary';
    $('#summary-total').textContent = currency.formatMinor(data.total);
    $('#mobile-total').textContent = currency.formatMinor(data.total);
  }
  async function refreshQuote() {
    const current = ++generation;
    quote = null;
    button.disabled = true;
    requestId = '';
    if (!items.length) {
      status.textContent = 'Your bag is empty. Continue shopping to add a product.';
      return;
    }
    status.textContent = 'Updating your order summary…';
    try {
      const response = await fetch('/api/quote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, currency: currency.code, coupon })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to calculate your order.');
      if (current !== generation) return;
      quote = data.quote;
      rateId = data.rates.id;
      showQuote(quote);
      const config = currency.config;
      const ratesUnavailable = data.rates.source !== 'Exchange Rate API' && !['USD', 'PKR'].includes(currency.code) && !config?.referenceRatesAllowed;
      status.textContent = !config?.checkoutConfigured ? 'Online payments are currently unavailable. Your bag is saved.'
        : ratesUnavailable ? 'Current exchange rates are unavailable. Choose USD or try again later.' : '';
      button.disabled = !config?.checkoutConfigured || ratesUnavailable;
    } catch (error) {
      if (current !== generation) return;
      status.textContent = error.message || 'Unable to load your order. Please try again.';
    }
  }
  async function init() {
    const config = await currency.ready;
    if (!config) {
      status.textContent = 'Checkout is unavailable. Please try again later.';
      return;
    }
    for (const code of config.currencies) {
      const option = document.createElement('option');
      option.value = code;
      option.textContent = code;
      select.append(option);
    }
    select.value = currency.code;
    $('#tax-note').textContent = config.taxEnabled
      ? 'Applicable taxes are calculated on the payment page.'
      : 'Taxes are not collected online.';
    select.addEventListener('change', () => currency.change(select.value));
    document.addEventListener('lumora:currencychange', refreshQuote);
    $('#email').addEventListener('input', () => { requestId = ''; });
    await refreshQuote();
  }
  $('#checkout-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!quote || button.disabled || !event.target.reportValidity()) return;
    button.disabled = true;
    status.textContent = 'Opening secure payment…';
    requestId ||= crypto.randomUUID();
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, currency: currency.code, coupon, rateId, requestId, email: $('#email').value.trim() })
      });
      const data = await response.json();
      if (response.status === 409) {
        await refreshQuote();
        status.textContent = data.error;
        return;
      }
      if (!response.ok) throw new Error(data.error || 'Unable to start payment.');
      const destination = new URL(data.url);
      if (destination.protocol !== 'https:' || destination.hostname !== 'checkout.stripe.com') throw new Error('Invalid payment destination.');
      try { sessionStorage.setItem('lumora-pending-checkout', JSON.stringify({ id: data.sessionId, items, coupon })); } catch {}
      location.assign(destination.href);
    } catch (error) {
      status.textContent = error.message || 'Unable to start payment. Please try again.';
      button.disabled = !quote;
    }
  });
  init();
})();
