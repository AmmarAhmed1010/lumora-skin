(() => {
  const priceFor = (product, ml) => product.price * ml / product.volumeMl;
  function unitLabel(product, includeLiter = false) {
    if (!product.volumeMl) return '';
    const format = window.LumoraCurrency.format;
    const per100 = format(priceFor(product, 100)) + ' / 100 ml';
    return per100 + (includeLiter ? ' · ' + format(priceFor(product, 1000)) + ' / L' : '');
  }
  window.LumoraVolume = { priceFor, unitLabel };
})();
