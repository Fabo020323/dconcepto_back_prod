'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services.package.search(ctx.query);
    } else {
      entities = await strapi.services.package.find(ctx.query);
    }

    const products = entities.flatMap((e) => [e.product, e.sourceProduct]).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entities);
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services.package.findOne({ id });

    if (!entity) {
      return ctx.notFound('package not found');
    }

    const products = [entity.product, entity.sourceProduct].filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entity);
  },
};
