let verifiedReviews = [];

(() => {
  const email = 'lumoraskincare@gmail.com';
  const section = document.createElement('section');
  section.id = 'reviews';
  section.className = 'trust-reviews';
  section.setAttribute('aria-label', 'Customer reviews');
  section.innerHTML = `<div class="trust-review-panel"><div class="trust-review-copy"><div class="review-content" aria-live="polite"></div><a class="trust-review-action" href="#write-review">Share your experience →</a></div><img class="trust-review-photo" src="assets/lumora-serum-lifestyle.png" alt="LUMORA golden serum in warm botanical light" loading="lazy"></div>`;
  document.querySelector('.testimonial').replaceWith(section);
  const content = section.querySelector('.review-content');
  const photo = section.querySelector('img');
  const productFilter = new URLSearchParams(location.search).get('reviewProduct');
  if (productFilter) {
    const all = document.createElement('a');
    all.href = 'index.html#reviews';
    all.className = 'trust-review-action';
    all.textContent = 'All reviews';
    section.querySelector('.trust-review-copy').append(all);
  }
  let index = 0;
  function renderReview() {
    content.replaceChildren();
    const tag = document.createElement('span');
    tag.className = 'trust-review-tag';
    const title = document.createElement('h2');
    title.textContent = 'Reviews';
    content.append(tag, title);
    if (!verifiedReviews.length) {
      tag.textContent = 'CUSTOMER STORIES';
      const p = document.createElement('p');
      p.textContent = productFilter ? 'No verified reviews have been published for this product yet.' : 'Your experience matters. Customer reviews will appear here once they have been verified against an order.';
      content.append(p);
      return;
    }
    const review = verifiedReviews[index];
    const average = (verifiedReviews.reduce((sum, item) => sum + item.rating, 0) / verifiedReviews.length).toFixed(1);
    tag.textContent = `★ ${average}/5 · ${verifiedReviews.length} verified reviews`;
    const quote = document.createElement('blockquote');
    quote.className = 'trust-review-quote';
    quote.textContent = `“${review.quote}”`;
    const stars = document.createElement('p');
    stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
    const attribution = document.createElement('p');
    attribution.textContent = [review.name, 'Verified customer', review.product, review.skinType].filter(Boolean).join(' · ');
    content.append(stars, quote, attribution);
    photo.src = review.photo || 'assets/lumora-serum-lifestyle.png';
    photo.alt = review.photo ? 'Photo accompanying the customer review' : 'LUMORA golden serum';
    if (verifiedReviews.length > 1) {
      const controls = document.createElement('div');
      controls.className = 'trust-review-controls';
      for (const [label, step, symbol] of [['Previous review', -1, '←'], ['Next review', 1, '→']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = symbol;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', () => { index = (index + step + verifiedReviews.length) % verifiedReviews.length; renderReview(); content.querySelector(`[aria-label="${label}"]`).focus(); });
        controls.append(button);
      }
      content.append(controls);
    }
  }
  renderReview();
  fetch('/api/reviews').then(response => response.ok ? response.json() : null).then(data => {
    if (Array.isArray(data?.reviews)) {
      verifiedReviews = productFilter ? data.reviews.filter(review => review.productId === productFilter) : data.reviews;
      renderReview();
    }
  }).catch(() => {});

  const dialog = document.createElement('dialog');
  dialog.className = 'help-dialog';
  dialog.setAttribute('aria-labelledby', 'help-title');
  document.body.append(dialog);
  const pages = {
    'shipping-returns': { title: 'Shipping & returns', body: `<div class="policy-details"><h3>Shipping</h3><p class="shipping-details">Contact us for delivery availability, rates and estimated dispatch times.</p><h3>Returns</h3><p class="return-details">To request a return, email us with your order reference and the reason for your request. Our team will confirm eligibility and instructions.</p><a href="mailto:lumoraskincare@gmail.com?subject=Return%20request">Email a return request</a></div>` },
    'faqs': { title: 'Frequently asked questions', body: `<details><summary>How do I place an order?</summary><p>Add products to your bag and follow the order request instructions. Our team can confirm availability, shipping and payment details.</p></details><details><summary>How can I track my order?</summary><p>Use your order reference and the email used for your order to check its status.</p><a href="#track-order">Track order</a></details><details><summary>How do I choose a routine?</summary><p>Start with a gentle cleanser, follow with a treatment if desired, and finish with moisturizer. Contact us for help choosing products.</p></details><details><summary>How do I request a return?</summary><p>Email your order reference and return request to our team.</p><a href="#shipping-returns">Shipping & returns</a></details>` },
    'track-order': { title: 'Track your order', body: `<p>Enter the reference from your order confirmation and the email used for your order.</p><form class="tracking-form"><label for="tracking-reference">Order reference</label><input id="tracking-reference" name="reference" required maxlength="220" placeholder="Your order reference"><label for="tracking-email">Order email</label><input id="tracking-email" name="email" type="email" required placeholder="you@example.com"><button type="submit">Check order status →</button><p class="tracking-status" role="status"></p></form>` },
    'write-review': { title: 'Share your experience', body: `<p>Reviews are published after order verification and moderation.</p><form class="review-form"><label for="review-name">Display name</label><input id="review-name" name="name" required maxlength="60" placeholder="Your public name"><label for="review-reference">Order reference</label><input id="review-reference" name="reference" required maxlength="220"><label for="review-email">Order email</label><input id="review-email" name="email" type="email" required><label for="review-product">Product</label><select id="review-product" name="productId" required><option value="">Choose a product</option><option value="dew-cleanser">Dew Day Cleanser</option><option value="cloud-cream">Cloud Soft Cream</option><option value="glow-serum">Morning Dew Serum</option><option value="eye-cream">Soft Focus Eye Cream</option></select><label for="review-rating">Rating</label><select id="review-rating" name="rating" required><option value="">Choose a rating</option><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select><label for="review-quote">Your review</label><textarea id="review-quote" name="quote" required maxlength="1000" rows="4"></textarea><button type="submit">Submit review →</button><p class="review-status" role="status"></p></form>` }
  };
  let previousFocus;
  function showPage() {
    const key = location.hash.slice(1);
    if (!pages[key]) { if (dialog.open) dialog.close(); return; }
    const page = pages[key];
    if (!dialog.open) previousFocus = document.activeElement;
    dialog.innerHTML = `<button class="help-close" type="button" aria-label="Close help">×</button><p class="eyebrow">LUMORA SUPPORT</p><h2 id="help-title">${page.title}</h2>${page.body}<div class="help-links"><a href="#contact">Contact us</a><a href="#faqs">FAQs</a><a href="#shipping-returns">Shipping & returns</a><a href="#track-order">Track order</a></div>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.help-close').focus();
    dialog.querySelector('.help-close').onclick = () => dialog.close();
    if (key === 'shipping-returns') {
      const body = dialog.querySelector('.policy-details');
      if (body) fetch('/api/store-policy').then(response => response.ok ? response.json() : null).then(policy => {
        if (!policy || !body.isConnected) return;
        const format = cents => window.LumoraCurrency?.format(cents / 100) || '$' + (cents / 100).toFixed(2);
        const regions = new Intl.DisplayNames(['en'], { type: 'region' });
        body.querySelector('.shipping-details').textContent = `Standard shipping is ${format(policy.shippingCents)}. Complimentary shipping applies from ${format(policy.freeShippingCents)}. Available destinations: ${policy.shippingCountries.map(code => regions.of(code)).join(', ')}.`;
        if (policy.returnPolicy) body.querySelector('.return-details').textContent = policy.returnPolicy;
      }).catch(() => {});
    }
    const reviewForm = dialog.querySelector('.review-form');
    if (reviewForm) reviewForm.addEventListener('submit', async event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(reviewForm));
      values.rating = Number(values.rating);
      const status = reviewForm.querySelector('.review-status');
      const button = reviewForm.querySelector('button');
      button.disabled = true;
      status.textContent = 'Verifying your order…';
      try {
        const response = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to submit your review.');
        status.textContent = 'Thank you. Your verified review is awaiting moderation.';
        reviewForm.reset();
      } catch (error) { status.textContent = error.message || 'Unable to submit your review.'; }
      finally { button.disabled = false; }
    });
    const form = dialog.querySelector('.tracking-form');
    if (form) form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const status = form.querySelector('.tracking-status');
      const button = form.querySelector('button');
      button.disabled = true;
      status.textContent = 'Checking your order…';
      try {
        const response = await fetch('/api/track-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(fields)) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to check your order.');
        status.textContent = data.paid ? (data.fulfillment?.status || 'Payment confirmed. Shipping updates will appear when available.') : 'Payment is not yet confirmed.';
        if (data.fulfillment?.trackingUrl) {
          const url = new URL(data.fulfillment.trackingUrl);
          if (url.protocol === 'https:') { const link = document.createElement('a'); link.href = url.href; link.textContent = ' View carrier tracking ↗'; link.target = '_blank'; link.rel = 'noopener noreferrer'; status.append(link); }
        }
      } catch (error) { status.textContent = error.message || 'Tracking is unavailable. Please contact support.'; }
      finally { button.disabled = false; }
    });
  }
  dialog.addEventListener('close', () => {
    if (pages[location.hash.slice(1)]) history.replaceState(null, '', `${location.pathname}${location.search}#reviews`);
    previousFocus?.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener('hashchange', showPage);
  showPage();

  const help = document.querySelector('.footer-column:nth-child(3)');
  if (help) help.innerHTML = `<h3>HERE TO HELP</h3><a href="#contact">Get in touch</a><a href="#shipping-returns">Shipping & returns</a><a href="#faqs">FAQs</a><a href="#track-order">Track order</a><a href="#reviews">Customer reviews</a>`;
})();
