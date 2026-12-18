(() => {
  const $ = selector => document.querySelector(selector);
  const id = new URLSearchParams(location.search).get('session_id');
  const retry = $('#retry-payment');
  let attempts = 0;
  function clearPurchasedItems(reference) {
    try {
      const pending = JSON.parse(sessionStorage.getItem('lumora-pending-checkout') || 'null');
      if (!pending || pending.id !== reference) return;
      const cart = JSON.parse(localStorage.getItem('lumora-cart') || '{}');
      for (const item of pending.items) {
        if (!Number.isSafeInteger(cart[item.id])) continue;
        cart[item.id] -= item.quantity;
        if (cart[item.id] <= 0) delete cart[item.id];
      }
      localStorage.setItem('lumora-cart', JSON.stringify(cart));
      if (pending.coupon && JSON.parse(localStorage.getItem('lumora-coupon') || '""') === pending.coupon) localStorage.removeItem('lumora-coupon');
      sessionStorage.removeItem('lumora-pending-checkout');
    } catch {}
  }
  async function verify() {
    retry.hidden = true;
    $('#confirmation-title').textContent = 'Verifying payment';
    $('#confirmation-message').textContent = 'Please wait while we confirm your payment with Stripe.';
    if (!id) {
      $('#confirmation-title').textContent = 'No payment reference';
      $('#confirmation-message').textContent = 'We could not find a checkout reference for this page.';
      return;
    }
    try {
      const response = await fetch('/api/checkout-status?session_id=' + encodeURIComponent(id), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Payment could not be verified.');
      if (data.paid) {
        $('#confirmation-mark').hidden = false;
        $('#confirmation-title').textContent = data.liveMode ? 'Payment confirmed' : 'Test payment confirmed';
        $('#confirmation-message').textContent = data.liveMode
          ? 'Thank you for your order. Stripe has confirmed your payment.'
          : 'Stripe confirmed this test payment. No live charge was made.';
        $('#confirmation-reference').textContent = data.reference;
        $('#confirmation-amount').textContent = new Intl.NumberFormat('en-US', {
          style: 'currency', currency: data.currency.toUpperCase()
        }).format(data.amount / 100);
        $('#confirmation-details').hidden = false;
        clearPurchasedItems(data.reference);
        return;
      }
      if (data.status === 'complete' && attempts++ < 4) {
        setTimeout(verify, 2000);
        return;
      }
      $('#confirmation-title').textContent = 'Payment not confirmed';
      $('#confirmation-message').textContent = 'Your payment has not been confirmed yet. Your bag has been kept.';
    } catch (error) {
      $('#confirmation-title').textContent = 'Unable to verify payment';
      $('#confirmation-message').textContent = error.message || 'Please try again.';
    }
    retry.hidden = false;
  }
  retry.addEventListener('click', () => { attempts = 0; verify(); });
  verify();
})();
