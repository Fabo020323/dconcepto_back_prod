'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services.brand.findOne({ id });

    if (!entity) {
      return ctx.notFound('brand not found');
    }

    if (entity.products?.length) {
      await applyCalculateProductsPrice(entity.products, ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    let brands;
    if (ctx.query._q) {
      brands = await strapi.services.brand.search({ ...ctx.query }, []);
    } else {
      brands = await strapi.services.brand.find({ ...ctx.query }, []);
    }
    return ctx.send(brands);
  },
};
