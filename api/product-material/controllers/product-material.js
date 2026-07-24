'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['product-material'].findOne({ id });

    if (!entity) {
      return ctx.notFound('product-material not found');
    }

    if (entity.products?.length) {
      await applyCalculateProductsPrice(entity.products, ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    let productMaterials;
    if (ctx.query._q) {
      productMaterials = await strapi.services['product-material'].search({ ...ctx.query }, []);
    } else {
      productMaterials = await strapi.services['product-material'].find({ ...ctx.query }, []);
    }
    return ctx.send(productMaterials);
  },
};
