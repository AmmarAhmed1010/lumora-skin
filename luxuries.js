(() => {
  const dialog = document.querySelector('.luxury-dialog');
  if (!dialog || typeof luxuryCollection === 'undefined') return;
  const grid = document.querySelector('.luxury-grid');
  let selectedIndex = null;
  function priceLabel(item) {
    const prices = item.priceSources.map(id => products.find(product => product.id === id)?.price).filter(Number.isFinite);
    if (!prices.length) return '';
    const price = window.LumoraCurrency.format(Math.min(...prices));
    return item.format === 'Collection' ? 'From ' + price : price;
  }
  function updatePrices() {
    grid.querySelectorAll('[data-luxury-index]').forEach(card => {
      const item = luxuryCollection[Number(card.dataset.luxuryIndex)];
      if (!item) return;
      let price = card.querySelector('.luxury-card-price');
      if (!price) {
        price = document.createElement('span');
        price.className = 'luxury-card-price';
        card.querySelector('.luxury-card-title').after(price);
      }
      price.textContent = priceLabel(item);
    });
    if (selectedIndex !== null) {
      dialog.querySelector('.luxury-dialog-price').textContent = priceLabel(luxuryCollection[selectedIndex]);
    }
  }
  grid.addEventListener('click', event => {
    const card = event.target.closest('[data-luxury-index]');
    if (!card) return;
    const index = Number(card.dataset.luxuryIndex);
    const item = luxuryCollection[index];
    if (!item) return;
    selectedIndex = index;
    const image = dialog.querySelector(':scope > img');
    image.src = item.image;
    image.alt = item.description;
    dialog.querySelector('h2').textContent = item.name;
    dialog.querySelector('.luxury-description').textContent = item.description;
    dialog.querySelector('.luxury-format').textContent = 'Format · ' + item.format;
    dialog.querySelector('.luxury-dialog-price').textContent = priceLabel(item);
    dialog.showModal();
  });
  dialog.querySelector('.luxury-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { selectedIndex = null; });
  document.addEventListener('lumora:currencychange', updatePrices);
  updatePrices();
})();
