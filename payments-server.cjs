const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = __dirname;
if (fs.existsSync(path.join(root, '.env')) && process.loadEnvFile) process.loadEnvFile(path.join(root, '.env'));
const catalog = {
  'dew-cleanser': { name: 'Dew Day Cleanser', cents: 2800 },
  'cloud-cream': { name: 'Cloud Soft Cream', cents: 3600 },
  'glow-serum': { name: 'Morning Dew Serum', cents: 4200 },
  'eye-cream': { name: 'Soft Focus Eye Cream', cents: 3800 }
};
const referenceRates = { USD: 1, AUD: 1.564214, CAD: 1.446493, EUR: 0.935267, GBP: 0.783388, SEK: 10.644033, PKR: 276.5 };
const currencies = Object.keys(referenceRates);
const key = process.env.STRIPE_SECRET_KEY || '';
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const configured = /^sk_(test|live)_/.test(key) &&
  (!key.startsWith('sk_live_') || Boolean(webhookSecret && process.env.PUBLIC_BASE_URL));
const shippingCountries = (process.env.LUMORA_SHIPPING_COUNTRIES || 'US,GB,CA,AU,SE,PK,DE,FR,NL')
  .split(',').map(x => x.trim().toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x));
const shippingCents = Number(process.env.LUMORA_SHIPPING_CENTS || 695);
const freeShippingCents = 6500;
if (!Number.isSafeInteger(shippingCents) || shippingCents < 0 || !shippingCountries.length) throw new Error('Invalid shipping configuration');
let snapshot, fetchedAt = 0, pending;

function makeSnapshot(rates, updated, source) {
  // Merchant pricing rate: USD 1 = PKR 276.50.
  rates = { ...rates, PKR: 276.5 };
  const id = crypto.createHash('sha256').update(JSON.stringify(rates)).digest('hex').slice(0, 20);
  return { id, rates, updated, source, fixedCurrencies: ['PKR'] };
}
async function getRates() {
  if (snapshot && Date.now() - fetchedAt < 12 * 60 * 60 * 1000) return snapshot;
  if (!pending) {
    pending = (async () => {
      try {
        const response = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(4000) });
        const data = await response.json();
        if (!response.ok || data.result !== 'success' || !currencies.every(c => Number.isFinite(data.rates[c]) && data.rates[c] > 0) ||
            !Number.isFinite(data.time_last_update_unix) || Date.now() - data.time_last_update_unix * 1000 > 48 * 60 * 60 * 1000) throw new Error('Rates unavailable');
        snapshot = makeSnapshot(Object.fromEntries(currencies.map(c => [c, data.rates[c]])), data.time_last_update_utc, 'Exchange Rate API');
      } catch {
        snapshot = snapshot ? makeSnapshot(snapshot.rates, snapshot.updated, 'Cached rates') : makeSnapshot(referenceRates, null, 'Reference rates');
        fetchedAt = Date.now() - 11 * 60 * 60 * 1000;
      }
      fetchedAt = Date.now();
      return snapshot;
    })().finally(() => { pending = null; });
  }
  return pending;
}
function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
}
function readBody(req, limit = 32768) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => { size += chunk.length; if (size <= limit) chunks.push(chunk); });
    req.on('end', () => size > limit ? reject(new Error('Request too large')) : resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function baseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    const url = new URL(process.env.PUBLIC_BASE_URL);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) throw new Error('PUBLIC_BASE_URL must use HTTPS');
    return url.origin;
  }
  const host = req.headers.host || '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) throw new Error('Set PUBLIC_BASE_URL for public hosting');
  return 'http://' + host;
}
const attempts = new Map();
function limited(req) {
  const address = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  if (attempts.size > 10000) attempts.clear();
  let entry = attempts.get(address);
  if (!entry || now - entry.start > 600000) { entry = { start: now, count: 0 }; attempts.set(address, entry); }
  return ++entry.count > 40;
}
function validateOrder(body) {
  if (!body || !Array.isArray(body.items) || !body.items.length || body.items.length > Object.keys(catalog).length || !currencies.includes(body.currency)) return null;
  const coupon = body.coupon || '';
  if (!['', 'LUMORA10', 'LUXURIES10'].includes(coupon)) return null;
  const seen = new Set();
  for (const item of body.items) {
    if (!item || !Object.hasOwn(catalog, item.id) || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return null;
    seen.add(item.id);
  }
  return { items: body.items.map(({ id, quantity }) => ({ id, quantity })), currency: body.currency, coupon };
}
function calculateQuote(order, rates) {
  const rate = rates.rates[order.currency];
  const discountRate = ['LUMORA10', 'LUXURIES10'].includes(order.coupon) ? 0.1 : 0;
  const lines = order.items.map(item => {
    const product = catalog[item.id];
    const original = Math.round(product.cents * rate);
    const unit = original - Math.round(original * discountRate);
    return { ...item, name: product.name, original, unit, total: unit * item.quantity };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.original * line.quantity, 0);
  const discounted = lines.reduce((sum, line) => sum + line.total, 0);
  const usdAfterDiscount = order.items.reduce((sum, item) => sum + Math.round(catalog[item.id].cents * (1 - discountRate)) * item.quantity, 0);
  const shipping = Math.round((usdAfterDiscount >= freeShippingCents ? 0 : shippingCents) * rate);
  return { currency: order.currency, lines, subtotal, discount: subtotal - discounted, shipping, total: discounted + shipping };
}
async function stripeRequest(endpoint, options = {}) {
  const response = await fetch('https://api.stripe.com/v1/' + endpoint, {
    ...options, headers: { Authorization: 'Bearer ' + key, ...options.headers }, signal: AbortSignal.timeout(15000)
  });
  const data = await response.json();
  if (!response.ok) {
    console.error('Stripe request failed:', response.status, data.error?.code || data.error?.type || 'unknown');
    throw new Error('Payment provider unavailable');
  }
  return data;
}
async function orderRequest(req, res, create) {
  const origin = baseUrl(req);
  if (req.headers.origin !== origin) return reply(res, 403, { error: 'Invalid request origin.' });
  if (create && limited(req)) return reply(res, 429, { error: 'Too many checkout attempts. Please try again later.' });
  let body;
  try { body = JSON.parse((await readBody(req)).toString('utf8')); } catch { return reply(res, 400, { error: 'Invalid order.' }); }
  const order = validateOrder(body);
  if (!order) return reply(res, 400, { error: 'Invalid products, quantities, currency or coupon.' });
  const rates = await getRates();
  const quote = calculateQuote(order, rates);
  if (!create) return reply(res, 200, { quote, rates });
  if (!configured) return reply(res, 503, { error: 'Online payments are not configured yet.' });
  if (key.startsWith('sk_live_') && rates.source !== 'Exchange Rate API' && !['USD', 'PKR'].includes(order.currency) && process.env.LUMORA_ALLOW_REFERENCE_RATES !== '1') {
    return reply(res, 503, { error: 'Current exchange rates are unavailable. Choose USD or try again later.' });
  }
  if (body.rateId !== rates.id) return reply(res, 409, { error: 'Exchange rates changed. Review your updated total and try again.', rates });
  if (body.email && (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))) return reply(res, 400, { error: 'Enter a valid email address.' });
  const currency = order.currency.toLowerCase();
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: origin + '/checkout-success.html?session_id={CHECKOUT_SESSION_ID}',
    cancel_url: origin + '/checkout.html?cancelled=1',
    billing_address_collection: 'required',
    'payment_method_types[0]': 'card',
    'adaptive_pricing[enabled]': 'false',
    'shipping_options[0][shipping_rate_data][type]': 'fixed_amount',
    'shipping_options[0][shipping_rate_data][display_name]': quote.shipping ? 'Standard shipping' : 'Complimentary shipping',
    'shipping_options[0][shipping_rate_data][fixed_amount][amount]': String(quote.shipping),
    'shipping_options[0][shipping_rate_data][fixed_amount][currency]': currency
  });
  shippingCountries.forEach((country, i) => form.set('shipping_address_collection[allowed_countries][' + i + ']', country));
  quote.lines.forEach((line, i) => {
    const prefix = 'line_items[' + i + ']';
    form.set(prefix + '[price_data][currency]', currency);
    form.set(prefix + '[price_data][unit_amount]', String(line.unit));
    form.set(prefix + '[price_data][product_data][name]', line.name + (order.coupon ? ' (' + order.coupon + ')' : ''));
    form.set(prefix + '[quantity]', String(line.quantity));
  });
  form.set('metadata[items]', JSON.stringify(order.items));
  if (order.coupon) form.set('metadata[coupon]', order.coupon);
  if (body.email) form.set('customer_email', body.email);
  if (process.env.LUMORA_STRIPE_TAX === '1') form.set('automatic_tax[enabled]', 'true');
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (typeof body.requestId === 'string' && /^[a-f0-9-]{36}$/i.test(body.requestId)) headers['Idempotency-Key'] = body.requestId;
  try {
    const session = await stripeRequest('checkout/sessions', { method: 'POST', body: form, headers });
    if (!session.url || !session.id) throw new Error('Missing checkout URL');
    return reply(res, 200, { url: session.url, sessionId: session.id });
  } catch { return reply(res, 502, { error: 'Could not start secure payment. Please try again.' }); }
}
function validSession(id) { return /^cs_(test_|live_)?[A-Za-z0-9]{15,200}$/.test(id || ''); }
async function statusRequest(res, id) {
  if (!validSession(id)) return reply(res, 400, { error: 'Invalid checkout reference.' });
  if (!configured) return reply(res, 503, { error: 'Payment verification is unavailable.' });
  try {
    const session = await stripeRequest('checkout/sessions/' + encodeURIComponent(id));
    return reply(res, 200, { paid: session.payment_status === 'paid', liveMode: session.livemode, status: session.status, amount: session.amount_total, currency: session.currency, reference: session.id });
  } catch { return reply(res, 502, { error: 'Could not verify payment yet.' }); }
}
function validSignature(raw, header) {
  const parts = (header || '').split(',').map(part => part.split('='));
  const timestamp = parts.find(([name]) => name === 't')?.[1];
  if (!/^\d+$/.test(timestamp || '') || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(timestamp + '.').update(raw).digest();
  return parts.filter(([name]) => name === 'v1').some(([, value]) =>
    /^[a-f0-9]{64}$/i.test(value || '') && crypto.timingSafeEqual(expected, Buffer.from(value, 'hex')));
}
async function webhook(req, res) {
  if (!webhookSecret) return reply(res, 503, { error: 'Webhook is not configured.' });
  let event;
  try {
    const raw = await readBody(req, 1024 * 1024);
    if (!validSignature(raw, req.headers['stripe-signature'])) return reply(res, 400, { error: 'Invalid signature.' });
    event = JSON.parse(raw.toString('utf8'));
  } catch { return reply(res, 400, { error: 'Invalid event.' }); }
  const session = event.data?.object;
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type) && session?.payment_status === 'paid' && validSession(session.id)) {
    const dir = path.resolve(process.env.LUMORA_DATA_DIR || path.join(root, '.lumora-data'), 'payments');
    try {
      await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
      await fs.promises.writeFile(path.join(dir, session.id + '.json'), JSON.stringify({
        sessionId: session.id, paymentIntent: session.payment_intent, amount: session.amount_total,
        currency: session.currency, items: session.metadata?.items, coupon: session.metadata?.coupon || '', receivedAt: new Date().toISOString()
      }, null, 2), { flag: 'wx', mode: 0o600 });
    } catch (error) { if (error.code !== 'EEXIST') return reply(res, 500, { error: 'Could not record payment.' }); }
  }
  return reply(res, 200, { received: true });
}
async function handlePayments(req, res, url) {
  if (url.pathname === '/api/commerce' && req.method === 'GET') {
    return reply(res, 200, { rates: await getRates(), catalog, currencies, shippingCents, freeShippingCents, checkoutConfigured: configured,
      taxEnabled: process.env.LUMORA_STRIPE_TAX === '1',
      referenceRatesAllowed: !key.startsWith('sk_live_') || process.env.LUMORA_ALLOW_REFERENCE_RATES === '1' });
  }
  if (url.pathname === '/api/quote' && req.method === 'POST') return orderRequest(req, res, false);
  if (url.pathname === '/api/checkout' && req.method === 'POST') return orderRequest(req, res, true);
  if (url.pathname === '/api/checkout-status' && req.method === 'GET') return statusRequest(res, url.searchParams.get('session_id'));
  if (url.pathname === '/api/stripe-webhook' && req.method === 'POST') return webhook(req, res);
  return reply(res, 404, { error: 'Not found.' });
}
module.exports = { handlePayments, catalog, configured, stripeRequest, limited, reply, readBody, baseUrl, shippingCountries, shippingCents, freeShippingCents };
