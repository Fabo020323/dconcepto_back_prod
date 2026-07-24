'use strict';

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services['shop-cart'].search(ctx.query);
    } else {
      entities = await strapi.services['shop-cart'].find(ctx.query);
    }

    const products = entities.flatMap((cart) =>
      (cart.products || []).map((p) => p.product).filter(Boolean),
    );
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entities);
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['shop-cart'].findOne({ id });

    if (!entity) {
      return ctx.notFound('shop-cart not found');
    }

    const products = (entity.products || []).map((p) => p.product).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send(entity);
  },
  async shopCart(ctx) {
    return ctx.send(
      await strapi.services['shop-cart'].getShopCartFromUser(ctx.state.user),
    );
  },
  async clean(ctx) {
    return ctx.send(
      await strapi.services['shop-cart'].cleanShopCart(ctx.state.user),
    );
  },
  async addBags(ctx) {
    const { numberOfBags } = ctx.request.body;

    const shopCart = await strapi.services['shop-cart'].getShopCartFromUser(
      ctx.state.user,
    );

    await strapi.services['shop-cart'].update(
      { id: shopCart.id },
      { ...shopCart, bagsAccepted: true, numberOfBags },
    );

    await strapi.services['shop-cart'].addBagsToShopCart(
      shopCart,
      numberOfBags,
    );

    return ctx.send(
      await strapi.services['shop-cart'].getShopCartFromUser(ctx.state.user),
    );
  },
  async toggleAssemble(ctx) {
    const { cartProductId } = ctx.params
    const cart = await strapi.services["shop-cart-product"].findOne({ id: cartProductId })
    await strapi.services["shop-cart-product"].update({ id: cartProductId }, {
      withAssemble: !cart.withAssemble
    })
    ctx.send({})
  }
};
