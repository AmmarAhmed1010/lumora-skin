const fs = require('node:fs/promises');
const path = require('node:path');

const dataDirectory = path.resolve(process.env.LUMORA_DATA_DIR || path.join(__dirname, '.lumora-data'));
const subscribersFile = path.join(dataDirectory, 'subscribers.json');
const attempts = new Map();
let writes = Promise.resolve();

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function saveSubscriber(email) {
  const operation = writes.then(async () => {
    await fs.mkdir(dataDirectory, { recursive: true, mode: 0o700 });
    let subscribers = [];
    try { subscribers = JSON.parse(await fs.readFile(subscribersFile, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!Array.isArray(subscribers)) throw new Error('Invalid subscriber store');
    if (subscribers.some(entry => entry.email === email)) return;
    subscribers.push({ email, consentAt: new Date().toISOString(), source: 'storefront' });
    const temporaryFile = subscribersFile + '.tmp';
    await fs.writeFile(temporaryFile, JSON.stringify(subscribers, null, 2) + '\n', { mode: 0o600 });
    await fs.rename(temporaryFile, subscribersFile);
  });
  writes = operation.catch(() => {});
  return operation;
}

async function handleNewsletter(req, res) {
  if (req.method !== 'POST') { reply(res, 405, { error: 'Method not allowed' }); return; }
  if (!(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
    reply(res, 415, { error: 'JSON required' }); return;
  }
  if (req.headers.origin) {
    try {
      if (new URL(req.headers.origin).host !== req.headers.host) { reply(res, 403, { error: 'Invalid origin' }); return; }
    } catch { reply(res, 403, { error: 'Invalid origin' }); return; }
  }
  const address = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  for (const [key, entry] of attempts) if (now - entry.since > 600000) attempts.delete(key);
  const entry = attempts.get(address) || { since: now, count: 0 };
  entry.count += 1;
  attempts.set(address, entry);
  if (entry.count > 20) { reply(res, 429, { error: 'Please try again later' }); return; }
  if (Number(req.headers['content-length'] || 0) > 1024) { reply(res, 413, { error: 'Request too large' }); return; }
  try {
    let body = '';
    for await (const chunk of req) {
      body += chunk.toString('utf8');
      if (Buffer.byteLength(body) > 1024) { reply(res, 413, { error: 'Request too large' }); return; }
    }
    let data;
    try { data = JSON.parse(body); } catch { reply(res, 400, { error: 'Invalid request' }); return; }
    if (!data || typeof data !== 'object' || data.consent !== true) {
      reply(res, 400, { error: 'Valid email and consent required' }); return;
    }
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      reply(res, 400, { error: 'Valid email and consent required' }); return;
    }
    await saveSubscriber(email);
    reply(res, 200, { ok: true });
  } catch {
    reply(res, 500, { error: 'Unable to save subscription' });
  }
}

module.exports = { handleNewsletter };
