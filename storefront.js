/* Storefront interactions. Prices are stored in USD and displayed by LumoraCurrency. */
window.LumoraFeatures = (() => {
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  };
  let saved = read('lumora-wishlist', []);
  let viewed = read('lumora-recent', []);
  let coupon = read('lumora-coupon', '');
  if (!Array.isArray(saved)) saved = [];
  if (!Array.isArray(viewed)) viewed = [];
  const coupons = { LUXURIES10: 0.10, LUMORA10: 0.10 };
  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 4.5-8.8 10.2-8.8 10.2S3.2 13.3 3.2 8.8a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7Z"/></svg>';
  const find = id => products.find(p => p.id === id);
  const savedButton = id => {
    const active = saved.includes(id);
    return '<button type="button" class="save-product" data-wishlist="' + id + '" aria-pressed="' + active + '" aria-label="' + (active ? 'Remove from wishlist' : 'Save to wishlist') + '">' + heart + '</button>';
  };
  function productCard(p, i = 0) {
    return '<article class="product-card" style="animation-delay:' + Math.min(i * 45, 180) + 'ms">' +
      '<div class="product-visual"><img class="product-photo" src="' + p.gallery + '" alt="' + p.name + '" loading="lazy" decoding="async">' +
      '<span class="product-badge">' + p.badge + '</span><a class="product-open" href="product.html?id=' + encodeURIComponent(p.id) + '" aria-label="View details for ' + p.name + '"></a>' +
      savedButton(p.id) + '<button class="add-button" data-add="' + p.id + '" aria-label="Add ' + p.name + ' to bag">+</button></div>' +
      '<div class="product-meta"><div><a class="product-name" href="product.html?id=' + encodeURIComponent(p.id) + '">' + p.name + '</a><div class="product-subtitle">' + p.subtitle +
      '</div><div class="unit-price">' + LumoraVolume.unitLabel(p) + '</div></div><span class="product-price">' + money(p.price) + '</span></div><a class="rating" href="index.html?reviewProduct=' + p.id + '#reviews">Customer reviews →</a></article>';
  }
  function renderRecent() {
    const section = document.querySelector('#recently-viewed');
    if (!section) return;
    const items = viewed.map(find).filter(Boolean).slice(0, 4);
    section.hidden = !items.length;
    section.querySelector('.recent-grid').innerHTML = items.map(productCard).join('');
  }
  function renderWishlist() {
    const count = document.querySelector('.wishlist-count');
    if (count) count.textContent = saved.filter(find).length;
    document.querySelectorAll('[data-wishlist]').forEach(button => {
      const active = saved.includes(button.dataset.wishlist);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? 'Remove from wishlist' : 'Save to wishlist');
    });
    const dialog = document.querySelector('.wishlist-dialog');
    if (!dialog) return;
    const items = saved.map(find).filter(Boolean);
    dialog.querySelector('.wishlist-grid').innerHTML = items.length ? items.map(productCard).join('') :
      '<p class="empty-feature">Your wishlist is empty. Save a favorite with the heart on any product.</p>';
  }
  function toggleWishlist(id) {
    if (!find(id)) return;
    const active = saved.includes(id);
    const dialog = document.querySelector('.wishlist-dialog');
    const restoreFocus = dialog?.open && dialog.contains(document.activeElement);
    saved = active ? saved.filter(item => item !== id) : [id, ...saved];
    write('lumora-wishlist', saved);
    renderWishlist();
    if (restoreFocus) (dialog.querySelector('[data-wishlist]') || dialog.querySelector('.wishlist-close')).focus();
    toast(active ? 'Removed from your wishlist' : 'Saved to your wishlist');
  }
  function openProduct(id) {
    if (find(id)) location.href = 'product.html?id=' + encodeURIComponent(id);
  }
  function renderRelated() {
    const grid = document.querySelector('.related-page-grid');
    const current = document.querySelector('.product-page') && find(new URLSearchParams(location.search).get('id'));
    if (!grid || !current) return;
    const matches = products.filter(p => p.id !== current.id)
      .sort((a, b) => Number(b.category === current.category) - Number(a.category === current.category));
    grid.innerHTML = matches.slice(0, 3).map(productCard).join('');
  }
  function totals() {
    const currency = window.LumoraCurrency;
    const rate = Object.hasOwn(coupons, coupon) ? coupons[coupon] : 0;
    let subtotal = 0, total = 0, usdAfterDiscount = 0;
    for (const [id, qty] of Object.entries(cart)) {
      const p = find(id);
      if (!p || !Number.isSafeInteger(qty) || qty < 1) continue;
      const original = currency.convertedCents(p.price);
      subtotal += original * qty;
      total += (original - Math.round(original * rate)) * qty;
      usdAfterDiscount += Math.round(p.price * 100 * (1 - rate)) * qty / 100;
    }
    return { subtotal, discount: subtotal - total, total, usdAfterDiscount };
  }
  function renderCart() {
    const currency = window.LumoraCurrency;
    const format = currency.formatMinor;
    const lines = [];
    let count = 0;
    for (const [id, qty] of Object.entries(cart)) {
      const p = find(id);
      if (!p || !Number.isSafeInteger(qty) || qty < 1) continue;
      count += qty;
      lines.push('<article class="cart-line"><img src="' + p.gallery + '" alt=""><div><h3>' + p.name +
        '</h3><p>' + p.subtitle + '</p><div class="quantity-control"><button data-qty="' + id +
        '" data-delta="-1" aria-label="Decrease quantity">−</button><span>' + qty + '</span><button data-qty="' + id +
        '" data-delta="1" aria-label="Increase quantity">+</button></div><button class="remove-line" data-remove="' +
        id + '">Remove</button></div><span class="line-price">' + format(currency.convertedCents(p.price) * qty) + '</span></article>');
    }
    const amounts = totals();
    document.querySelector('.cart-count').textContent = count;
    document.querySelector('.cart-trigger').setAttribute('aria-label', 'Shopping bag, ' + count + ' items');
    document.querySelector('.drawer-count').textContent = '(' + count + ')';
    document.querySelector('.cart-items').innerHTML = lines.join('');
    document.querySelector('.subtotal strong').textContent = format(amounts.total);
    document.querySelector('.cart-empty').style.display = count ? 'none' : 'block';
    document.querySelector('.cart-summary').style.display = count ? 'block' : 'none';
    const shipping = document.querySelector('.shipping-note');
    shipping.textContent = amounts.usdAfterDiscount >= 65 ? 'Your order qualifies for complimentary shipping.' :
      'You are ' + money(65 - amounts.usdAfterDiscount) + ' away from complimentary shipping.';
    const applied = document.querySelector('.coupon-applied');
    applied.hidden = !amounts.discount;
    applied.querySelector('span').textContent = amounts.discount ? coupon + ' − ' + format(amounts.discount) : '';
    document.querySelector('.cart-subtotal').textContent = format(amounts.subtotal);
    if (!count && coupon) { coupon = ''; write('lumora-coupon', coupon); }
  }
  function initSearch() {
    const input = document.querySelector('.shop-search input');
    if (!input) return;
    const list = document.querySelector('#search-suggestions');
    if (!input || !list) return;
    let matches = [], active = -1;
    function hide() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    }
    function select(index) {
      active = index;
      [...list.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
      if (active >= 0) input.setAttribute('aria-activedescendant', list.children[active].id);
    }
    function update() {
      const term = input.value.trim().toLowerCase();
      matches = term ? products.filter(p => [p.name, p.subtitle, p.category].join(' ').toLowerCase().includes(term)).slice(0, 5) : [];
      list.innerHTML = matches.map((p, i) => '<button type="button" role="option" aria-selected="false" tabindex="-1" id="suggestion-' +
        i + '" data-suggest-id="' + p.id + '"><img src="' + p.gallery + '" alt=""><span>' + p.name +
        '<small>' + p.category + '</small></span></button>').join('');
      active = -1;
      input.removeAttribute('aria-activedescendant');
      list.hidden = !matches.length;
      input.setAttribute('aria-expanded', String(!!matches.length));
    }
    input.addEventListener('input', update);
    input.addEventListener('focus', update);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') { hide(); event.stopPropagation(); return; }
      if (list.hidden) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        select(active < 0 ? (event.key === 'ArrowDown' ? 0 : matches.length - 1) :
          (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
      } else if (event.key === 'Enter' && active >= 0) {
        event.preventDefault(); const id = matches[active].id; hide(); openProduct(id);
      }
    });
    list.addEventListener('mousedown', event => event.preventDefault());
    list.addEventListener('click', event => {
      const option = event.target.closest('[data-suggest-id]');
      if (option) { hide(); openProduct(option.dataset.suggestId); }
    });
    document.addEventListener('click', event => { if (!event.target.closest('.shop-search-wrap')) hide(); });
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) hide(); }, 100));
  }
  function initNewsletter() {
    const form = document.querySelector('.newsletter-form');
    if (!form) return;
    if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const button = form.querySelector('button');
      const message = form.querySelector('.newsletter-message');
      button.disabled = true;
      message.textContent = 'Subscribing…';
      try {
        const response = await fetch('/api/newsletter', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.querySelector('input[type=email]').value, consent: true })
        });
        if (!response.ok) throw new Error('Subscription unavailable');
        form.reset();
        message.textContent = 'Thank you. Your subscription has been saved.';
      } catch {
        message.textContent = 'Signup is unavailable right now. Please try again later.';
      } finally { button.disabled = false; }
    });
  }
  function init() {
    const dialog = document.querySelector('.wishlist-dialog');
    const current = document.querySelector('.product-page') &&
      find(new URLSearchParams(location.search).get('id'));
    if (current) {
      viewed = [current.id, ...viewed.filter(id => id !== current.id)].slice(0, 8);
      write('lumora-recent', viewed);
      document.querySelector('.purchase-actions')?.insertAdjacentHTML('beforeend', savedButton(current.id));
      renderRelated();
    }
    document.addEventListener('click', event => {
      const save = event.target.closest('[data-wishlist]');
      if (save) { event.stopImmediatePropagation(); toggleWishlist(save.dataset.wishlist); return; }
      if (event.target.closest('.wishlist-open')) { renderWishlist(); dialog.showModal(); return; }
      if (event.target.closest('.wishlist-close') || event.target === dialog) dialog.close();
      if (event.target.closest('.remove-coupon')) {
        coupon = ''; write('lumora-coupon', coupon); renderCart();
      }
    });
    document.querySelector('.coupon-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = document.querySelector('#coupon-code');
      const status = document.querySelector('.coupon-status');
      const code = input.value.trim().toUpperCase();
      if (!Object.hasOwn(coupons, code)) { status.textContent = 'That coupon code is not valid.'; return; }
      coupon = code; write('lumora-coupon', coupon); input.value = ''; status.textContent = 'Coupon applied.';
      renderCart();
    });
    if (document.querySelector('.shop-search input') && document.querySelector('#search-suggestions')) initSearch();
    if (document.querySelector('.newsletter-form')) initNewsletter();
    renderWishlist();
    renderRecent();
    renderCart();
    document.addEventListener('lumora:currencychange', () => {
      renderRecent(); renderRelated(); renderWishlist(); renderCart();
    });
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if ('IntersectionObserver' in window && !motion.matches) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) { entry.target.classList.remove('reveal-pending'); observer.unobserve(entry.target); }
        });
      }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
      document.querySelectorAll('main > section:not(.hero)').forEach(section => {
        section.classList.add('reveal-pending'); observer.observe(section);
      });
    }
    matchMedia('(min-width: 861px)').addEventListener('change', event => { if (event.matches) closeMenu(); });
  }
  document.addEventListener('DOMContentLoaded', init);
  return { productCard, openProduct, renderCart, renderRecent };
})();
