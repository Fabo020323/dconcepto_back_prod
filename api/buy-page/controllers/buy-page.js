'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async find(ctx) {
    const entity = await strapi.services['buy-page'].find();

    if (entity?.bagProduct) {
      await applyCalculateProductsPrice([entity.bagProduct], ctx);
    }

    return ctx.send(entity);
  },
  async update(ctx) {
    const entity = await strapi.services['buy-page'].update(ctx.request.body);

    if (entity?.bagProduct) {
      await applyCalculateProductsPrice([entity.bagProduct], ctx);
    }

    return ctx.send(entity);
  },
};
