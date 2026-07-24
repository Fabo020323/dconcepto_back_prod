const { getConstants } = require("./constants");

function calculateProductVolume(width, deep, height) {
  const w = Number(width);
  const d = Number(deep);
  const h = Number(height);
  if (w > 0 && d > 0 && h > 0) return w * d * h;
  return null;
}

function ensureProductsVolume(products) {
  for (const product of products) {
    if (!product) continue;
    const volume = calculateProductVolume(
      product.width,
      product.deep || product.long,
      product.height,
    );
    if (volume !== null) product.volume = volume;
  }
  return products;
}

function newCalculateProductPrice({ product, constants, deliveryTypePercent }) {
  const { weight, externalPrice } = product;
  const { percentPrice, percentExtra } = constants;
  const price = (externalPrice * percentPrice + weight * 2.2 * deliveryTypePercent) / percentExtra;

  return Math.ceil(price);
}

async function applyCalculateProductsPrice(products, ctx) {
  ensureProductsVolume(products);
  const { ship, airplane, ...constants } = await getConstants(ctx);
  products.forEach((product) => {
    product.price = newCalculateProductPrice({
      product,
      constants,
      deliveryTypePercent: ship,
    });
    product.priceAirplane = newCalculateProductPrice({
      product,
      constants,
      deliveryTypePercent: airplane,
    });
  });
}

module.exports = {
  calculateProductVolume,
  ensureProductsVolume,
  newCalculateProductPrice,
  applyCalculateProductsPrice,
};
