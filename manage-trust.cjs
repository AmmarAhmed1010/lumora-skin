// Run locally as the store operator. These files are never served publicly.
const fs = require('node:fs/promises');
const path = require('node:path');
const { validateManualOrder, manualOrderPath, reviewPath, dataDir, readJson, writeJson, safeUrl, fulfillmentStatuses } = require('./trust-service.cjs');
const root = __dirname;
if (require('node:fs').existsSync(path.join(root, '.env')) && process.loadEnvFile) process.loadEnvFile(path.join(root, '.env'));
const catalog = Object.fromEntries(['dew-cleanser', 'cloud-cream', 'glow-serum', 'eye-cream'].map(id => [id, {}]));

async function main() {
  const [command, argument] = process.argv.slice(2);
  if (command === 'order' && argument) {
    const order = validateManualOrder(await readJson(path.resolve(argument)), catalog);
    await writeJson(manualOrderPath(root, order.reference), order);
    console.log('Order saved.');
    return;
  }
  if (command === 'reviews') {
    const dir = path.join(dataDir(root), 'reviews');
    const files = await fs.readdir(dir).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
    for (const file of files.filter(name => /^[a-f0-9]{64}\.json$/.test(name))) {
      console.log(JSON.stringify(await readJson(path.join(dir, file)), null, 2));
    }
    return;
  }
  if (command === 'fulfill') {
    const [, , , reference, status, trackingUrl = ''] = process.argv;
    if (!/^cs_(test_|live_)?[A-Za-z0-9]{15,200}$/.test(reference || '') || !fulfillmentStatuses.includes(status) || (trackingUrl && !safeUrl(trackingUrl))) {
      throw new Error('Provide a Stripe checkout reference, valid status and optional HTTPS tracking URL.');
    }
    const file = path.join(dataDir(root), 'payments', reference + '.json');
    const record = await readJson(file);
    record.fulfillment = { status, trackingUrl: safeUrl(trackingUrl) };
    await writeJson(file, record);
    console.log('Fulfillment updated.');
    return;
  }
  if (['approve', 'reject'].includes(command) && /^[a-f0-9]{64}$/.test(argument || '')) {
    const file = reviewPath(root, argument);
    const review = await readJson(file);
    if (command === 'approve' && !review.verified) throw new Error('Only verified reviews can be approved.');
    review.approved = command === 'approve';
    await writeJson(file, review);
    console.log(command === 'approve' ? 'Review approved.' : 'Review unpublished.');
    return;
  }
  throw new Error('Usage: node manage-trust.cjs order <order.json> | reviews | approve <id> | reject <id> | fulfill <stripe-reference> <status> [https-url]');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
