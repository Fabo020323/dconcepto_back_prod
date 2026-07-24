'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services['other-product-dimension'].search(ctx.query);
    } else {
      entities = await strapi.services['other-product-dimension'].find(ctx.query);
    }

    const products = entities.map((e) => e.product).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entities);
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['other-product-dimension'].findOne({ id });

    if (!entity) {
      return ctx.notFound('other-product-dimension not found');
    }

    if (entity.product) {
      await applyCalculateProductsPrice([entity.product], ctx);
    }

    return ctx.send(entity);
  },
};
