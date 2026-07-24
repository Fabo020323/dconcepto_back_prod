'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services.offer.findOne({ id });

    if (!entity) {
      return ctx.notFound('offer not found');
    }

    if (entity.products?.length) {
      await applyCalculateProductsPrice(entity.products, ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    let offers;
    if (ctx.query._q) {
      offers = await strapi.services.offer.search({ ...ctx.query }, []);
    } else {
      offers = await strapi.services.offer.find({ ...ctx.query }, []);
    }
    return ctx.send(offers);
  },
};
