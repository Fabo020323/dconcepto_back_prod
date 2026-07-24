
module.exports = { calculateRequestPrice, enrichRequestWithPrices };

function calculateRequestPrice(products) {
  const subtotal = products.reduce(toProductTotalPrice, 0);
  const assembleTaxe = calculateAssembleTaxe(products);
  const finalPrice = subtotal + assembleTaxe;
  return {
    subtotal,
    taxes: {
      assembleTaxe,
    },
    finalPrice,
  };
}

function enrichRequestWithPrices(request) {
  if (!request) return;
  if (
    Array.isArray(request.products) &&
    request.products.length > 0 &&
    typeof request.products[0]?.product === "object"
  ) {
    const { subtotal, finalPrice } = calculateRequestPrice(request.products);
    request.subtotal = subtotal;
    request.finalPrice = finalPrice;
  }
}

function toProductTotalPrice(accumulator, shopCartProduct) {
  const basePrice = getDeliveryPrice(shopCartProduct);

  return (
    accumulator +
    calculateOfferPrice(
      shopCartProduct.withAssemble
        ? basePrice + toSafeNumber(shopCartProduct.product.assembleTaxe)
        : basePrice,
      shopCartProduct.product.offers,
    ) *
      toSafeNumber(shopCartProduct.count)
  );
}

function calculateOfferPrice(price, offers) {
  if (offers?.length > 0) {
    return price - (price * offers[0].percent) / 100;
  }

  return price;
}

function calculateAssembleTaxe(products) {
  let total = 0;
  for (const product of products) {
    if (product.withAssemble) {
      total += product.product.assembleTaxe ?? 0;
    }
  }
  return total;
}

function getDeliveryPrice(shopCartProduct) {
  const shipPrice = toSafeNumber(shopCartProduct.product.price);
  const airplanePrice = toSafeNumber(shopCartProduct.product.priceAirplane);

  if (shopCartProduct.deliveryType === "airplane") {
    return airplanePrice || shipPrice;
  }

  return shipPrice;
}

function toSafeNumber(value) {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}
