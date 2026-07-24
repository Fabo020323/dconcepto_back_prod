'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['favorite-product'].findOne({ id });

    if (!entity) {
      return ctx.notFound('favorite-product not found');
    }

    if (entity.product) {
      await applyCalculateProductsPrice([entity.product], ctx);
    }

    return ctx.send(entity);
  },
  find: async (ctx) => {
    return ctx.send(
      await strapi.services['favorite-product'].getUserFavoriteProducts(
        ctx.query.user,
        ctx,
      ),
    );
  },
  create: async (ctx) => {
    const { user, product, count, lists } = ctx.request.body;
    const { id: userId } = ctx.state.user;

    if (lists && lists.length > 0) {
      const created = await strapi.services['favorite-product'].create({
        user: userId,
        product,
        count: count || 1,
        lists,
      });
      return ctx.send(created);
    }

    const favoriteProduct = await strapi.services['favorite-product'].findOne({
      user: userId,
      product,
    });

    if (favoriteProduct) {
      await strapi.services['favorite-product'].update(
        { id: favoriteProduct.id },
        {
          ...favoriteProduct,
          count: Number(favoriteProduct.count) + Number(count),
        },
      );
    } else {
      await strapi.services['favorite-product'].create({
        user,
        product,
        count,
      });
    }

    return ctx.send(
      await strapi.services['favorite-product'].getUserFavoriteProducts(userId, ctx),
    );
  },
  update: async (ctx) => {
    const { id } = ctx.params;
    const { user, product, count, lists } = ctx.request.body;
    const { id: userId } = ctx.state.user;

    const updateData = {};
    if (user !== undefined) updateData.user = user;
    if (product !== undefined) updateData.product = product;
    if (count !== undefined) updateData.count = count;
    if (lists !== undefined) updateData.lists = lists;

    await strapi.services['favorite-product'].update(
      { id, user: userId },
      updateData,
    );

    return ctx.send(
      await strapi.services['favorite-product'].getUserFavoriteProducts(userId, ctx),
    );
  },
  delete: async (ctx) => {
    const { id } = ctx.params;
    const { id: userId } = ctx.state.user;

    await strapi.services['favorite-product'].delete({ id, user: userId });

    return ctx.send(
      await strapi.services['favorite-product'].getUserFavoriteProducts(userId, ctx),
    );
  },
};
