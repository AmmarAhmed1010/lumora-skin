const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleNewsletter } = require('./newsletter-server.cjs');
const payments = require('./payments-server.cjs');
const { createTrustService } = require('./trust-service.cjs');

const root = __dirname;
const trust = createTrustService({ root, catalog: payments.catalog, configured: payments.configured, stripeRequest: payments.stripeRequest, limited: payments.limited, json: payments.reply, readBody: payments.readBody, baseUrl: payments.baseUrl });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  let requested;
  try { requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end('Bad request'); return; }
  if (requested === '/api/newsletter') { handleNewsletter(req, res); return; }
  if (requested === '/favicon.ico') { res.writeHead(302, { Location: '/assets/lumora-monogram.png' }).end(); return; }
  if (requested === '/api/store-policy' && req.method === 'GET') {
    return payments.reply(res, 200, { shippingCountries: payments.shippingCountries, shippingCents: payments.shippingCents, freeShippingCents: payments.freeShippingCents, returnPolicy: (process.env.LUMORA_RETURN_POLICY || '').slice(0, 3000) });
  }
  if (['/api/track-order', '/api/reviews'].includes(requested)) {
    try {
      if (requested === '/api/track-order' && req.method === 'POST') return await trust.track(req, res);
      if (requested === '/api/reviews' && req.method === 'GET') return await trust.listReviews(res);
      if (requested === '/api/reviews' && req.method === 'POST') return await trust.submitReview(req, res);
      return payments.reply(res, 405, { error: 'Method not allowed.' });
    } catch (error) {
      console.error('Trust request failed:', error.message);
      if (!res.headersSent) payments.reply(res, 500, { error: 'Request could not be completed.' });
      else res.end();
      return;
    }
  }
  if (requested.startsWith('/api/')) {
    try { await payments.handlePayments(req, res, new URL(req.url, 'http://localhost')); }
    catch (error) {
      console.error('Payment request failed:', error.message);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Request could not be completed.' }));
      else res.end();
    }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end('Method not allowed'); return; }
  if (requested === '/') requested = '/index.html';
  const publicRootFile = /^\/(?:index|product|checkout|checkout-success)\.html$|^\/[a-z0-9-]+\.(?:css|js)$/i.test(requested);
  const publicAsset = /^\/assets\/[a-z0-9_./ -]+\.(?:png|jpe?g|webp|svg)$/i.test(requested) &&
    !requested.split('/').some(part => part.startsWith('.'));
  if (!publicRootFile && !publicAsset) { res.writeHead(404).end('Not found'); return; }
  const file = path.resolve(root, '.' + requested);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end('Forbidden'); return; }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Not found'); return; }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

const port = Number(process.env.PORT || 4173);
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('LUMORASKINCARE: http://localhost:' + port));
