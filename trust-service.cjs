const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validReference = value => typeof value === 'string' && /^[A-Za-z0-9_-]{3,220}$/.test(value);
const stripeReference = value => /^cs_(test_|live_)?[A-Za-z0-9]{15,200}$/.test(value);
const safeUrl = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; }
  catch { return ''; }
};
const fulfillmentStatuses = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];

async function readJson(file) { return JSON.parse(await fs.readFile(file, 'utf8')); }
async function writeJson(file, value, exclusive = false) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fs.writeFile(file, JSON.stringify(value, null, 2), { flag: exclusive ? 'wx' : 'w', mode: 0o600 });
}
function dataDir(root) { return path.resolve(process.env.LUMORA_DATA_DIR || path.join(root, '.lumora-data')); }
function manualOrderPath(root, reference) { return path.join(dataDir(root), 'manual-orders', hash(reference) + '.json'); }
function reviewPath(root, id) { return path.join(dataDir(root), 'reviews', id + '.json'); }

function validateManualOrder(order, catalog) {
  const reference = String(order.reference || '').trim();
  const email = normalizeEmail(order.email);
  if (!validReference(reference) || !validEmail(email) || typeof order.paid !== 'boolean' ||
      !Array.isArray(order.items) || !order.items.length || order.items.some(id => !Object.hasOwn(catalog, id)) ||
      !fulfillmentStatuses.includes(order.status) || (order.trackingUrl && !safeUrl(order.trackingUrl))) {
    throw new Error('Provide a valid reference, email, paid boolean, catalog item IDs and fulfillment status. Tracking URLs must use HTTPS.');
  }
  return { reference, email, paid: order.paid, items: [...new Set(order.items)], status: order.status, trackingUrl: safeUrl(order.trackingUrl || '') };
}

function createTrustService({ root, catalog, configured, stripeRequest, limited, json, readBody, baseUrl }) {
  async function verifyOrder(reference, email) {
    if (!validReference(reference) || !validEmail(email)) return null;
    let order;
    try { order = await readJson(manualOrderPath(root, reference)); } catch {}
    if (!order && configured && stripeReference(reference)) {
      try {
        const session = await stripeRequest('checkout/sessions/' + encodeURIComponent(reference));
        const actualEmail = normalizeEmail(session.customer_details?.email || session.customer_email);
        if (!actualEmail || !crypto.timingSafeEqual(Buffer.from(hash(actualEmail), 'hex'), Buffer.from(hash(email), 'hex'))) return null;
        let items = [];
        try { items = JSON.parse(session.metadata?.items || '[]').map(item => item.id).filter(id => Object.hasOwn(catalog, id)); } catch {}
        let fulfillment = null;
        try { fulfillment = (await readJson(path.join(dataDir(root), 'payments', reference + '.json'))).fulfillment; } catch {}
        order = { email: actualEmail, paid: session.payment_status === 'paid', items, status: fulfillment?.status || 'Processing', trackingUrl: fulfillment?.trackingUrl };
      } catch { return null; }
    }
    if (!order || !crypto.timingSafeEqual(Buffer.from(hash(normalizeEmail(order.email)), 'hex'), Buffer.from(hash(email), 'hex'))) return null;
    return order;
  }
  async function readPost(req, res) {
    if (req.headers.origin !== baseUrl(req)) { json(res, 403, { error: 'Invalid request origin.' }); return null; }
    if (limited(req)) { json(res, 429, { error: 'Too many attempts. Please try again later.' }); return null; }
    try {
      const body = JSON.parse((await readBody(req, 8192)).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
      return body;
    } catch { json(res, 400, { error: 'Invalid request.' }); return null; }
  }
  async function track(req, res) {
    const body = await readPost(req, res);
    if (!body) return;
    const order = await verifyOrder(String(body.reference || '').trim(), normalizeEmail(body.email));
    if (!order) return json(res, 404, { error: 'No matching order found. Check your reference and email or contact support.' });
    return json(res, 200, { paid: order.paid, fulfillment: { status: order.status, trackingUrl: safeUrl(order.trackingUrl) } });
  }
  async function listReviews(res) {
    const dir = path.join(dataDir(root), 'reviews');
    let files = [];
    try { files = await fs.readdir(dir); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const reviews = [];
    for (const file of files.filter(name => /^[a-f0-9]{64}\.json$/.test(name))) {
      try {
        const review = await readJson(path.join(dir, file));
        if (review.approved === true && review.verified === true && Object.hasOwn(catalog, review.productId)) {
          const { name, rating, quote, productId, createdAt } = review;
          reviews.push({ name, rating, quote, productId, product: catalog[productId].name, createdAt });
        }
      } catch { /* Skip incomplete records. */ }
    }
    reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json(res, 200, { reviews });
  }
  async function submitReview(req, res) {
    const body = await readPost(req, res);
    if (!body) return;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const quote = typeof body.quote === 'string' ? body.quote.trim() : '';
    const reference = String(body.reference || '').trim();
    const productId = body.productId;
    if (!name || name.length > 60 || !quote || quote.length > 1000 || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || !Object.hasOwn(catalog, productId || '')) {
      return json(res, 400, { error: 'Enter a name, product, rating and review of up to 1,000 characters.' });
    }
    const order = await verifyOrder(reference, normalizeEmail(body.email));
    if (!order || !order.paid || !order.items?.includes(productId)) return json(res, 404, { error: 'We could not verify a paid order for this product with those details.' });
    const id = hash(reference + ':' + productId);
    try {
      await writeJson(reviewPath(root, id), { id, name, quote, rating: body.rating, productId, verified: true, approved: false, createdAt: new Date().toISOString() }, true);
    } catch (error) {
      if (error.code === 'EEXIST') return json(res, 409, { error: 'A review has already been submitted for this product and order.' });
      throw error;
    }
    return json(res, 201, { received: true });
  }
  return { track, listReviews, submitReview };
}

module.exports = { createTrustService, validateManualOrder, manualOrderPath, reviewPath, dataDir, readJson, writeJson, safeUrl, fulfillmentStatuses };
