'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['last-chance-product'].findOne({ id });

    if (!entity) {
      return ctx.notFound('last-chance-product not found');
    }

    if (entity.product) {
      await applyCalculateProductsPrice([entity.product], ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    let lastChanceProducts;
    if (ctx.query._q) {
      lastChanceProducts = await strapi.services['last-chance-product'].search({ ...ctx.query }, []);
    } else {
      lastChanceProducts = await strapi.services['last-chance-product'].find({ ...ctx.query }, []);
    }

    const products = lastChanceProducts.map((lcp) => lcp.product).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(lastChanceProducts);
  },
};
