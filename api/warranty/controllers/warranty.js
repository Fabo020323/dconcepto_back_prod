'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services.warranty.findOne({ id });

    if (!entity) {
      return ctx.notFound('warranty not found');
    }

    if (entity.product) {
      await applyCalculateProductsPrice([entity.product], ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    let warranties;
    if (ctx.query._q) {
      warranties = await strapi.services.warranty.search({ ...ctx.query }, []);
    } else {
      warranties = await strapi.services.warranty.find({ ...ctx.query }, []);
    }
    return ctx.send(warranties);
  },
};
