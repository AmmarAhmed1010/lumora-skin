// Shared display and checkout pricing. The server owns rates and product prices.
(() => {
  const symbols = { USD: '$', AUD: 'A$', CAD: 'C$', EUR: '€', GBP: '£', SEK: 'kr ', PKR: 'Rs. ' };
  const fallback = { USD: 1, AUD: 1.564214, CAD: 1.446493, EUR: 0.935267, GBP: 0.783388, SEK: 10.644033, PKR: 276.5 };
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  let code = read('lumora-currency') || 'PKR';
  if (!Object.hasOwn(symbols, code)) code = 'PKR';
  let config = null;
  function convertedCents(usd) {
    return Math.round(usd * 100 * (config?.rates.rates[code] || fallback[code]));
  }
  function formatMinor(cents) {
    return symbols[code] + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: code === 'PKR' ? 0 : 2, maximumFractionDigits: 2 });
  }
  function format(usd) { return formatMinor(convertedCents(usd)); }
  function change(next) {
    if (!Object.hasOwn(symbols, next) || next === code) return;
    code = next;
    try { localStorage.setItem('lumora-currency', code); } catch {}
    document.dispatchEvent(new CustomEvent('lumora:currencychange'));
  }
  async function load() {
    try {
      const response = await fetch('/api/commerce', { cache: 'no-store' });
      if (!response.ok) throw new Error('Pricing unavailable');
      config = await response.json();
      if (!config.rates?.id || !config.rates?.rates) throw new Error('Invalid pricing');
      document.dispatchEvent(new CustomEvent('lumora:currencychange'));
      return config;
    } catch {
      config = null;
      return null;
    }
  }
  window.LumoraCurrency = { format, formatMinor, convertedCents, change, get code() { return code; }, get config() { return config; }, reload: load };
  window.LumoraCurrency.ready = load();
})();
