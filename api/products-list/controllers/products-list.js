'use strict';

const { sanitizeEntity } = require('strapi-utils');
const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

const PRODUCTS_LIST_POPULATE = [
  'items',
  'items.product',
  'items.product.mainImage',
];

function applyPriceToItems(entities, ctx) {
  const products = [];
  for (const entity of entities) {
    if (entity.items) {
      for (const item of entity.items) {
        if (item.product) {
          products.push(item.product);
        }
      }
    }
  }
  if (products.length) {
    return applyCalculateProductsPrice(products, ctx);
  }
}

module.exports = {
  async find(ctx) {
    let entities;
    if (ctx.query._q) {
      entities = await strapi.services['products-list'].search(ctx.query);
    } else {
      entities = await strapi.services['products-list'].find(
        ctx.query,
        PRODUCTS_LIST_POPULATE,
      );
    }

    await applyPriceToItems(entities, ctx);

    return entities.map((entity) =>
      sanitizeEntity(entity, { model: strapi.models['products-list'] }),
    );
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const entity = await strapi.services['products-list'].findOne(
      { id },
      PRODUCTS_LIST_POPULATE,
    );

    await applyPriceToItems([entity], ctx);

    return sanitizeEntity(entity, { model: strapi.models['products-list'] });
  },
};
