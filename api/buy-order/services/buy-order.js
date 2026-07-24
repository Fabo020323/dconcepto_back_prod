'use strict';

module.exports = {
  createBuyOrderProducts: async (products) => {
    const buyOrderProducts = [];
    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      const buyOrderProduct = await strapi.services['buy-order-product'].create(
        {
          count: product.count,
          product: product.product.id,
        },
      );
      buyOrderProducts.push(buyOrderProduct);
    }
    return buyOrderProducts;
  },
};
