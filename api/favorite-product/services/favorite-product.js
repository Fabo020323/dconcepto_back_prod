"use strict";

const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price");

const sortFavoriteProducts = ({ product: { price: price1 } }, { product: { price: price2 } }) => {
  if (price1 > price2) {
    return 1;
  }
  if (price1 < price2) {
    return -1;
  }
  return 0;
};

module.exports = {
  getUserFavoriteProducts: async (userId, ctx) => {
    const favoriteProducts = await strapi.services["favorite-product"].find(
      {
        user: userId,
      },
      ["product", "product.mainImage"],
    );

    const products = favoriteProducts.map((fp) => fp.product).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return favoriteProducts.sort(sortFavoriteProducts);
  },
};
