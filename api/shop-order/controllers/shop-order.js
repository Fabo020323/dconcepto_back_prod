'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

const extractProducts = (order) => {
  const products = [];
  if (order.product?.product) {
    products.push(order.product.product);
  }
  return products;
};

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services['shop-order'].search(ctx.query);
    } else {
      entities = await strapi.services['shop-order'].find(ctx.query);
    }

    const products = entities.flatMap(extractProducts).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entities);
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['shop-order'].findOne({ id });

    if (!entity) {
      return ctx.notFound('shop-order not found');
    }

    const products = extractProducts(entity).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entity);
  },
};
