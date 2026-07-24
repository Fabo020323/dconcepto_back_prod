'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services.notification.search(ctx.query);
    } else {
      entities = await strapi.services.notification.find(ctx.query);
    }

    const products = entities.map((e) => e.product).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entities);
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services.notification.findOne({ id });

    if (!entity) {
      return ctx.notFound('notification not found');
    }

    if (entity.product) {
      await applyCalculateProductsPrice([entity.product], ctx);
    }

    return ctx.send(entity);
  },
  delete: async (ctx) => {
    const { id } = ctx.params;
    const user = ctx.state.user;

    await strapi.services.notification.delete({ id });

    return ctx.send(
      await strapi.plugins['users-permissions'].services.user.getUser(user.id),
    );
  },
};
